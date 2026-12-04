import type { Context } from '@deepseek-ai/cordis'
import { resetGitHub } from './api-github'
import { initCtx } from './global'
import './routes'

export const inject = ['connection', 'credentials']

export function apply(ctx: Context) {
  ctx.effect(() => initCtx(ctx), 'health: Host context')
  ctx.effect(() => resetGitHub, 'health: GitHub API')
}
