import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-credentials'

export let ctx: Context | undefined
export function initCtx(newCtx: Context) {
  ctx = newCtx

  return () => {
    ctx = undefined
  }
}

export function getCtx(): Context {
  if (!ctx) throw new Error('DSH Health Host context has not been initialized')
  return ctx
}
