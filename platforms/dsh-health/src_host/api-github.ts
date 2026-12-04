import type { CredentialKey, CredentialRecord } from '@deepseek-ai/dsh-credentials'
import type { AuthorizationError, AuthorizationResult } from './github-authorization'
import { getCtx } from './global'

interface GitHubSettings {
  repositoryUrl: string | null
  localProjectPath: string | null
  pat: string | null
}

type GitHubFailure = { ok: false; error: AuthorizationError }

const credentialKey = 'dsh-health/github' as CredentialKey
const patPattern = /^[A-Za-z0-9_]+$/
let githubSettings = readSettings(undefined)

function failure(error: AuthorizationError): GitHubFailure {
  return { ok: false, error }
}

function readSettings(record: CredentialRecord | undefined): GitHubSettings {
  const payload = record?.kind === 'grant' ? record.payload : undefined
  if (!payload || typeof payload !== 'object') return { repositoryUrl: null, localProjectPath: null, pat: null }

  const { repositoryUrl, localProjectPath, pat } = payload as Record<string, unknown>
  return {
    repositoryUrl: typeof repositoryUrl === 'string' ? repositoryUrl : null,
    localProjectPath: typeof localProjectPath === 'string' ? localProjectPath : null,
    pat: typeof pat === 'string' ? pat : null,
  }
}

export async function verifyPat(pat: string): Promise<{ ok: true; login: string } | GitHubFailure> {
  if (!patPattern.test(pat)) return failure('invalidPat')

  try {
    const response = await fetch('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${pat}`,
        'X-GitHub-Api-Version': '2026-03-10',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })

    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 401) return failure('invalidPat')
      if (response.status === 403 || response.status === 429) return failure('githubDenied')
      return failure('githubUnavailable')
    }

    const { login }: { login?: unknown } = await response.json()
    return typeof login === 'string' && login ? { ok: true, login } : failure('githubUnavailable')
  } catch {
    return failure('githubUnavailable')
  }
}

export async function initialize(): Promise<AuthorizationResult> {
  const previousSettings = githubSettings
  try {
    const settings = readSettings(await getCtx().credentials.readRecord(credentialKey))
    if (githubSettings === previousSettings) githubSettings = settings
  } catch {
    return failure('storageUnavailable')
  }

  return getCurrentUser()
}

export async function getCurrentUser(): Promise<AuthorizationResult> {
  const { pat } = githubSettings
  if (!pat) return { ok: true, login: null }
  const result = await verifyPat(pat)
  if (result.ok === false && result.error === 'invalidPat') return { ok: true, login: null }
  return result
}

export async function update(changes: Partial<GitHubSettings>): Promise<void> {
  const saved = await getCtx().credentials.modifyRecord(credentialKey, async record => {
    const current = readSettings(record)
    const {
      repositoryUrl = current.repositoryUrl,
      localProjectPath = current.localProjectPath,
      pat = current.pat,
    } = changes
    return { kind: 'grant', payload: { repositoryUrl, localProjectPath, pat } }
  })
  githubSettings = readSettings(saved)
}

export function resetGitHub() {
  githubSettings = readSettings(undefined)
}
