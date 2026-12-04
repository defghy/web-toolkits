import type { AuthorizationError, AuthorizationResult } from './github-authorization'

type CredentialRecord = { kind: 'grant'; payload: unknown } | { kind: 'api-key' }

export interface GitHubCredentialStore {
  readRecord(key: string): Promise<CredentialRecord | undefined>
  modifyRecord(
    key: string,
    mutate: (current: CredentialRecord | undefined) => Promise<CredentialRecord>
  ): Promise<CredentialRecord | undefined>
}

interface GitHubSettings {
  repositoryUrl: string | null
  localProjectPath: string | null
  pat: string | null
}

type GitHubFailure = { ok: false; error: AuthorizationError }

const credentialKey = 'dsh-health/github'
const patPattern = /^[A-Za-z0-9_]+$/
let githubSettings = readSettings(undefined)
let patUpdatePending = false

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

async function fetchUser(pat: string): Promise<{ ok: true; login: string } | GitHubFailure> {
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

export async function initialize(credentials: GitHubCredentialStore): Promise<AuthorizationResult> {
  const previousSettings = githubSettings
  try {
    const settings = readSettings(await credentials.readRecord(credentialKey))
    if (githubSettings === previousSettings) githubSettings = settings
  } catch {
    return failure('storageUnavailable')
  }

  return getCurrentUser()
}

export async function getCurrentUser(): Promise<AuthorizationResult> {
  const { pat } = githubSettings
  if (!pat || !patPattern.test(pat)) return { ok: true, login: null }
  const result = await fetchUser(pat)
  if (!result.ok && result.error === 'invalidPat') return { ok: true, login: null }
  return result
}

export async function update(
  credentials: GitHubCredentialStore,
  changes: Partial<GitHubSettings>
): Promise<{ ok: true; login?: string } | GitHubFailure> {
  const pat = changes.pat?.trim() ?? changes.pat
  if (typeof pat === 'string' && !patPattern.test(pat)) return failure('invalidPat')

  const changesPat = pat !== undefined
  if (changesPat) {
    if (patUpdatePending) return failure('verificationPending')
    patUpdatePending = true
  }

  try {
    let login: string | undefined
    if (typeof pat === 'string') {
      const result = await fetchUser(pat)
      if (!result.ok) return result
      login = result.login
    }

    const saved = await credentials.modifyRecord(credentialKey, async record => {
      const current = readSettings(record)
      const { repositoryUrl = current.repositoryUrl, localProjectPath = current.localProjectPath } = changes
      return {
        kind: 'grant',
        payload: {
          repositoryUrl,
          localProjectPath,
          pat: pat === undefined ? current.pat : pat,
        },
      }
    })
    githubSettings = readSettings(saved)
    return { ok: true, login }
  } catch {
    return failure('storageUnavailable')
  } finally {
    if (changesPat) patUpdatePending = false
  }
}

export function resetGitHub() {
  githubSettings = readSettings(undefined)
}
