export const inject = ['connection']

function failure(error) {
  return Response.json({ ok: false, error })
}

export function apply(ctx) {
  let credentials
  let verification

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

  async function handleAuthorization(request) {
    if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return new Response(null, { status: 415 })
    }
    const payload = await request.json().catch(() => null)
    const action = payload?.action
    if (action === 'disconnect') clearAuthorization()
    if (action === 'status' || action === 'disconnect') {
      return Response.json({ ok: true, login: credentials?.login ?? null })
    }
    if (action !== 'authorize') return new Response(null, { status: 400 })
    if (credentials) return Response.json({ ok: true, login: credentials.login })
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

      const { login } = await response.json()
      if (typeof login !== 'string' || !login) {
        return failure('githubUnavailable')
      }

      requestSignal.throwIfAborted()
      credentials = { login, pat }
      return Response.json({ ok: true, login })
    } catch {
      return failure('githubUnavailable')
    } finally {
      if (verification === attempt) verification = undefined
    }
  }
}
