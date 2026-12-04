import type { AuthorizationError, AuthorizationResult } from './github-authorization'

interface HostContext {
  effect(setup: () => () => void, label: string): () => void
  connection: {
    fetch: {
      register(route: {
        path: string
        methods: readonly string[]
        requestBody: 'buffered'
        fetch: (request: Request) => Promise<Response>
      }): () => void
    }
  }
}

export const inject = ['connection']

function success(login: string | null) {
  return Response.json({ ok: true, login } satisfies AuthorizationResult)
}

function failure(error: AuthorizationError) {
  return Response.json({ ok: false, error } satisfies AuthorizationResult)
}

export function apply(ctx: HostContext) {
  let credentials: { login: string; pat: string } | undefined
  let verification: AbortController | undefined

  function clearAuthorization() {
    credentials = undefined
    verification?.abort()
    verification = undefined
  }

  ctx.effect(() => clearAuthorization, 'health: GitHub credentials')

  ctx.connection.fetch.register({
    path: '/api/dsh-health/github',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleAuthorization,
  })

  async function handleAuthorization(request: Request) {
    if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return new Response(null, { status: 415 })
    }
    const payload: { action?: unknown; pat?: unknown } | null = await request.json().catch(() => null)
    const action = payload?.action
    if (action === 'disconnect') clearAuthorization()
    if (action === 'status' || action === 'disconnect') {
      return success(credentials?.login ?? null)
    }
    if (action !== 'authorize') return new Response(null, { status: 400 })
    if (credentials) return success(credentials.login)
    if (verification) return failure('verificationPending')

    const pat = typeof payload?.pat === 'string' ? payload.pat.trim() : ''
    if (!/^[A-Za-z0-9_]+$/.test(pat)) return failure('invalidPat')

    const attempt = new AbortController()
    verification = attempt
    const requestSignal = AbortSignal.any([request.signal, attempt.signal, AbortSignal.timeout(15_000)])

    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${pat}`,
          'X-GitHub-Api-Version': '2026-03-10',
        },
        redirect: 'error',
        signal: requestSignal,
      })

      if (!response.ok) {
        await response.body?.cancel()
        if (response.status === 401) return failure('invalidPat')
        if (response.status === 403 || response.status === 429) {
          return failure('githubDenied')
        }
        return failure('githubUnavailable')
      }

      const { login }: { login?: unknown } = await response.json()
      if (typeof login !== 'string' || !login) {
        return failure('githubUnavailable')
      }

      requestSignal.throwIfAborted()
      credentials = { login, pat }
      return success(login)
    } catch {
      return failure('githubUnavailable')
    } finally {
      if (verification === attempt) verification = undefined
    }
  }
}
