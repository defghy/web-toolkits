import type { CredentialKey, CredentialRecord } from '@deepseek-ai/dsh-credentials'
import { getCtx } from '../global'

interface GitHubSettings {
  repositoryUrl: string | null
  localProjectPath: string | null
  pat: string | null
}

const credentialKey = 'dsh-health/github' as CredentialKey
let githubSettings = readSettings(undefined)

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

export function getGitHubSettings(): Readonly<GitHubSettings> {
  return githubSettings
}

export async function loadGitHubSettings() {
  const previousSettings = githubSettings
  const record = await getCtx().credentials.readRecord(credentialKey)
  if (githubSettings === previousSettings) githubSettings = readSettings(record)
}

export async function saveGitHubSettings(changes: Partial<GitHubSettings>, expectedPat?: string): Promise<void> {
  const saved = await getCtx().credentials.modifyRecord(credentialKey, async record => {
    const current = readSettings(record)
    if (expectedPat !== undefined && current.pat !== expectedPat) {
      throw new Error('GitHub authorization changed')
    }
    const {
      repositoryUrl = current.repositoryUrl,
      localProjectPath = current.localProjectPath,
      pat = current.pat,
    } = changes
    return { kind: 'grant', payload: { repositoryUrl, localProjectPath, pat } }
  })
  githubSettings = readSettings(saved)
}

export function resetGitHubSettings() {
  githubSettings = readSettings(undefined)
}
