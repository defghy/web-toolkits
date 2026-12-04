import { initialize, update, verifyPat } from '../../api-github'
import type { AuthorizationResult } from '../../github-authorization'

let authorizationPending = false

export async function handleAuthorization(request: Request) {
  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return new Response(null, { status: 415 })
  }
  const payload: { action?: unknown; pat?: unknown } | null = await request.json().catch(() => null)
  const action = payload?.action
  if (action === 'status') {
    return Response.json(await initialize())
  }
  if (action !== 'disconnect' && action !== 'authorize') return new Response(null, { status: 400 })
  if (authorizationPending) {
    return Response.json({ ok: false, error: 'verificationPending' } satisfies AuthorizationResult)
  }

  authorizationPending = true
  try {
    if (action === 'disconnect') {
      await update({ pat: null })
      return Response.json({ ok: true, login: null } satisfies AuthorizationResult)
    }

    const pat = typeof payload?.pat === 'string' ? payload.pat.trim() : ''
    const result = await verifyPat(pat)
    if (result.ok) await update({ pat })
    return Response.json(result)
  } catch {
    return Response.json({ ok: false, error: 'storageUnavailable' } satisfies AuthorizationResult)
  } finally {
    authorizationPending = false
  }
}
