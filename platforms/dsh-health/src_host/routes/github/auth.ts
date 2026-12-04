import { initialize, update, verifyPat } from '../../api-github'
import type { AuthorizationResult } from '../../github-authorization'
import { parseReqQuery } from '../utils'

type AuthorizationPayload = { action: string; pat?: unknown }

const actionHandlers: Record<string, (payload: AuthorizationPayload) => Promise<AuthorizationResult>> = {
  status: initialize,
  disconnect,
  authorize,
}

export async function handleAuthorization(request: Request) {
  const payload = await parseReqQuery<AuthorizationPayload>(request)
  const action = payload?.action

  const pendingResult = actionHandlers[action](payload)
  try {
    return Response.json(await pendingResult)
  } catch {
    return Response.json({ ok: false, error: 'storageUnavailable' } satisfies AuthorizationResult)
  }
}

async function disconnect(): Promise<AuthorizationResult> {
  await update({ pat: null })
  return { ok: true, login: null, user: null }
}

async function authorize(payload: AuthorizationPayload): Promise<AuthorizationResult> {
  const pat = typeof payload.pat === 'string' ? payload.pat.trim() : ''
  const result = await verifyPat(pat)
  if (result.ok) await update({ pat })
  return result
}
