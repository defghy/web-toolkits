import { computed, shallowRef } from 'vue'
import type { FsClient, HttpClient } from 'isomorphic-git'
import { localStorage } from '@/utils'
import { fetchRepositories } from './api'
import { githubAuth } from './githubAuth'

interface GitWorkingTree {
  fs: FsClient
  http: HttpClient
  dir: string
}

const repositoryKey = 'githubRepository'
const fullNamePattern = /^[a-z\d-]+\/[a-z\d._-]+$/i
const savedRepository = shallowRef<string | null>(localStorage.getItem(repositoryKey))
const repository = computed(() => {
  const { login, token } = githubAuth.value ?? {}
  const fullName = savedRepository.value
  return login && token && fullName && isOwnedRepository(fullName, login) ? fullName : null
})

function isOwnedRepository(fullName: string, login: string) {
  return fullNamePattern.test(fullName) && fullName.split('/')[0].toLowerCase() === login.toLowerCase()
}

async function listRepositories(signal: AbortSignal) {
  const { login, token } = githubAuth.value ?? {}
  if (!login || !token) throw new Error('请先绑定 GitHub 账户。')

  const repositories = await fetchRepositories(signal)
  if (githubAuth.value?.login !== login || githubAuth.value?.token !== token) {
    throw new Error('GitHub 账户已更改，请重新加载项目。')
  }
  return repositories.filter(fullName => isOwnedRepository(fullName, login))
}

function selectRepository(fullName: string) {
  const { login, token } = githubAuth.value ?? {}
  if (!login || !token || !isOwnedRepository(fullName, login)) {
    throw new Error('请选择当前 GitHub 账户下的项目。')
  }

  try {
    localStorage.setItem(repositoryKey, fullName)
  } catch {
    throw new Error('无法保存 GitHub 项目，请检查浏览器存储权限。')
  }
  savedRepository.value = fullName
}

let syncing = false

async function sync(operation: 'clone' | 'pull', { fs, http, dir }: GitWorkingTree) {
  const account = githubAuth.value
  const fullName = repository.value
  if (!account?.login || !account.token || !fullName) throw new Error('请先在设置中选择 GitHub 项目。')
  if (syncing) throw new Error('正在同步 GitHub 项目，请稍后重试。')

  const url = `https://github.com/${fullName}.git`
  const { login, token } = account
  const onAuth = () => ({ username: login, password: token })

  syncing = true
  try {
    const { default: git } = await import('isomorphic-git')
    if (operation === 'clone') {
      const root = await git.findRoot({ fs, filepath: dir }).catch(error => {
        if (!(error instanceof git.Errors.NotFoundError)) throw error
      })
      if (root === dir) throw new Error('该目录已有 Git 仓库，请选择其他目录。')
      return await git.clone({ fs, http, dir, url, onAuth })
    }

    const origin = await git.getConfig({ fs, dir, path: 'remote.origin.url' })
    const originWithoutSuffix = origin?.replace(/\/$/, '').replace(/\.git$/i, '').toLowerCase()
    if (originWithoutSuffix !== `https://github.com/${fullName.toLowerCase()}`) {
      throw new Error('本地目录与当前 GitHub 项目不匹配，请使用该项目的克隆目录。')
    }

    return await git.pull({
      fs,
      http,
      dir,
      url,
      remote: 'origin',
      onAuth,
      corsProxy: '',
      fastForwardOnly: true,
      // isomorphic-git requires an author even for a fast-forward pull.
      author: { name: account.name || login, email: `${login}@users.noreply.github.com` },
    })
  } finally {
    syncing = false
  }
}

export function useGitHub() {
  return {
    repository,
    listRepositories,
    selectRepository,
    clone: (tree: GitWorkingTree) => sync('clone', tree),
    pull: (tree: GitWorkingTree) => sync('pull', tree),
  }
}
