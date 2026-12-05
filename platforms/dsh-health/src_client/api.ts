import type { AuthorizationRequest, AuthorizationResult, RepositoryRequest, RepositoryResult } from '../src_host/types'

export type { AuthorizationError, AuthorizationRequest } from '../src_host/types'

async function postJson<TResult>(path: string, payload: unknown): Promise<TResult> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`POST ${path} failed (${response.status})`)
  return response.json()
}

export function reqGithubAuth(payload: AuthorizationRequest): Promise<AuthorizationResult> {
  return postJson<AuthorizationResult>('api/dsh-health/github/auth', payload)
}

export function reqGithubRepository(payload: RepositoryRequest): Promise<RepositoryResult> {
  return postJson<RepositoryResult>('api/dsh-health/github/repo', payload)
}
