import { verifyPat } from '../../api-github'
import { getGitHubSettings, loadGitHubSettings, saveGitHubSettings } from '../../store/github'
import type { AuthorizationResult } from '../../types'
import { parseReqQuery } from '../utils'

type AuthorizationPayload = { action: string; pat?: unknown }

const actionHandlers: Record<string, (payload: AuthorizationPayload) => Promise<AuthorizationResult>> = {
  status: initialize,
  disconnect,
  authorize: payload => authorize(payload.pat),
}

export async function handleAuthorization(request: Request) {
  const payload = await parseReqQuery<AuthorizationPayload>(request)
  const action = payload?.action

  try {
    return Response.json(await actionHandlers[action](payload))
  } catch {
    return Response.json({ ok: false, error: 'storageUnavailable' } satisfies AuthorizationResult)
  }
}

async function initialize(): Promise<AuthorizationResult> {
  await loadGitHubSettings()
  const { pat } = getGitHubSettings()
  if (!pat) return { ok: true, login: null, user: null }
  const result = await verifyPat(pat)
  if (result.ok === false && result.error === 'invalidPat') return { ok: true, login: null, user: null }
  return result
}

async function disconnect(): Promise<AuthorizationResult> {
  await saveGitHubSettings({ pat: null })
  return { ok: true, login: null, user: null }
}

async function authorize(input: unknown): Promise<AuthorizationResult> {
  const pat = typeof input === 'string' ? input.trim() : ''
  const result = await verifyPat(pat)
  if (result.ok) await saveGitHubSettings({ pat })
  return result
}
