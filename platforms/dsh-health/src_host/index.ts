import { initialize, resetGitHub, update } from './api-github'
import type { GitHubCredentialStore } from './api-github'
import type { AuthorizationResult } from './github-authorization'

interface HostContext {
  effect(setup: () => () => void, label: string): () => void
  credentials: GitHubCredentialStore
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

export const inject = ['connection', 'credentials']

export function apply(ctx: HostContext) {
  ctx.effect(() => resetGitHub, 'health: GitHub API')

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
    if (action === 'status') {
      return Response.json(await initialize(ctx.credentials))
    }
    if (action === 'disconnect' || action === 'authorize') {
      const pat = typeof payload?.pat === 'string' ? payload.pat : ''
      const result = await update(ctx.credentials, { pat: action === 'disconnect' ? null : pat })
      const response: AuthorizationResult = result.ok ? { ok: true, login: result.login ?? null } : result
      return Response.json(response)
    }
    return new Response(null, { status: 400 })
  }
}
