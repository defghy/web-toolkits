import type { AuthorizationRequest, AuthorizationResult } from '../src_host/github-authorization'

export type { AuthorizationError, AuthorizationRequest } from '../src_host/github-authorization'

async function postJson<TResult>(path: string, payload: unknown): Promise<TResult> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`POST ${path} failed (${response.status})`)
  return response.json()
}

export function requestAuthorization(payload: AuthorizationRequest): Promise<AuthorizationResult> {
  return postJson<AuthorizationResult>('api/dsh-health/github', payload)
}
