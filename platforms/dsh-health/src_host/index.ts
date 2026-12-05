import type { Context } from '@deepseek-ai/cordis'
import { resetGitHubSettings } from './store/github'
import { initCtx } from './global'
import './routes'

export const inject = ['connection', 'credentials']

export function apply(ctx: Context) {
  ctx.effect(() => initCtx(ctx), 'health: Host context')
  ctx.effect(() => resetGitHubSettings, 'health: GitHub settings')
}
