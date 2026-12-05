import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  cloneRepository, createRepository, getRepository, githubUrl,
  isFullName, listRepositories, RepositoryFailure,
} from '../../api-github'
import { getGitHubSettings, saveGitHubSettings } from '../../store/github'
import type { GitHubRepository, RepositoryRequest, RepositoryResult } from '../../types'
import { parseReqQuery } from '../utils'

type RepositoryAction = RepositoryRequest['action']
type RepositoryPayload = { action: RepositoryAction; fullName?: unknown }
type RepositoryActionHandler = (pat: string, payload: RepositoryPayload) => RepositoryResult | Promise<RepositoryResult>

const actionHandlers: Record<RepositoryAction, RepositoryActionHandler> = {
  status: getStatus,
  list,
  create,
  download,
}

let changingRepository = false

/** 校验仓库接口的请求参数，并将处理结果转为 JSON 响应。 */
export async function handleRepository(request: Request) {
  const payload = await parseReqQuery<RepositoryPayload>(request)
  if (typeof payload?.action !== 'string' || !Object.hasOwn(actionHandlers, payload.action)) {
    return Response.json({ ok: false, error: 'repoInvalid' }, { status: 400 })
  }

  const { pat } = getGitHubSettings()
  if (!pat) return Response.json({ ok: false, error: 'invalidPat' })

  const { action } = payload
  const changesRepository = action === 'create' || action === 'download'
  if (changesRepository) {
    if (changingRepository) return Response.json({ ok: false, error: 'repoBusy' })
    changingRepository = true
  }

  try {
    return Response.json(await actionHandlers[action](pat, payload))
  } catch (error) {
    return Response.json(repositoryFailure(error))
  } finally {
    if (changesRepository) changingRepository = false
  }
}

/** 返回当前已配置的仓库名称和本地路径。 */
function getStatus(): RepositoryResult {
  const { repositoryUrl, localProjectPath } = getGitHubSettings()
  const fullName = repositoryUrl?.startsWith(githubUrl)
    ? repositoryUrl.slice(githubUrl.length).replace(/\.git$/, '')
    : null
  const repository = isFullName(fullName) && localProjectPath ? { fullName, localProjectPath } : null
  return { ok: true, action: 'status', repository }
}

/** 列出当前 PAT 可访问的仓库。 */
async function list(pat: string): Promise<RepositoryResult> {
  return { ok: true, action: 'list', repositories: await listRepositories(pat) }
}

/** 创建私有 health 仓库并下载，下载失败时返回已创建的仓库名。 */
async function create(pat: string): Promise<RepositoryResult> {
  const fullName = await createRepository(pat, { name: 'health', private: true })
  try {
    const repository = await replaceLocalRepository(fullName, pat)
    return { ok: true, action: 'create', repository }
  } catch (error) {
    return repositoryFailure(error, fullName)
  }
}

/** 确认可访问所选仓库后，将它下载到本地。 */
async function download(pat: string, payload: RepositoryPayload): Promise<RepositoryResult> {
  if (typeof payload.fullName !== 'string') return { ok: false, error: 'repoInvalid' }
  const fullName = await getRepository(pat, payload.fullName)
  const repository = await replaceLocalRepository(fullName, pat)
  return { ok: true, action: 'download', repository }
}

/** 将仓库操作异常转换为接口响应，并保留已创建的仓库名。 */
function repositoryFailure(error: unknown, createdFullName?: string): RepositoryResult {
  return {
    ok: false,
    error: error instanceof RepositoryFailure ? error.error : 'repoLocalError',
    createdFullName,
  }
}

/** 解析 DSH 数据目录的绝对路径，默认使用 `~/.dsh`。 */
function getDataDirectory() {
  const home = process.env.DSH_HOME
  if (!home?.trim()) return join(homedir(), '.dsh')
  if (home === '~') return homedir()
  if (home.startsWith('~/') || home.startsWith('~\\')) return join(homedir(), home.slice(2))
  return resolve(home)
}

/** 克隆仓库并保存新配置，克隆或保存失败时回滚本地目录。 */
async function replaceLocalRepository(fullName: string, pat: string): Promise<GitHubRepository> {
  const name = fullName.split('/')[1]
  if (process.platform === 'win32' && /(?:\.$|^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$))/i.test(name)) {
    throw new RepositoryFailure('repoInvalid')
  }
  const dataDirectory = getDataDirectory()
  const destination = join(dataDirectory, 'health_repo')
  const localProjectPath = join(destination, name)
  await mkdir(dataDirectory, { recursive: true })
  const backupDirectory = await mkdtemp(join(dataDirectory, '.health-repo-'))
  const backup = join(backupDirectory, 'previous')
  let hasBackup = false
  let hasDestination = false
  let committed = false
  try {
    try {
      await rename(destination, backup)
      hasBackup = true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    await mkdir(destination)
    hasDestination = true
    await cloneRepository(fullName, localProjectPath, pat)
    try {
      await saveGitHubSettings({ repositoryUrl: `${githubUrl}${fullName}`, localProjectPath }, pat)
    } catch {
      throw new RepositoryFailure('storageUnavailable')
    }
    committed = true
  } catch (error) {
    if (hasDestination) await rm(destination, { recursive: true, force: true, maxRetries: 3 })
    if (hasBackup) {
      await rename(backup, destination)
      hasBackup = false
    }
    throw error
  } finally {
    // A failed restoration leaves the backup directory available for recovery.
    if (!hasBackup || committed) {
      await rm(backupDirectory, { maxRetries: 3, recursive: true, force: true }).catch(() => {})
    }
  }
  return { fullName, localProjectPath }
}
