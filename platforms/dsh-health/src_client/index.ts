import { createElement as h } from 'react'
import { HealthPanel } from './HealthPanel'

interface ClientContext {
  effect(setup: () => () => void, label: string): () => void
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void
    bind(namespace: string): (key: string) => string
  }
  slots: {
    inject(name: 'main' | 'sidebar.panellist', setup: () => () => void): void
    register(options: { name: 'main'; key: string; locale: string }, component: typeof HealthPanel): () => void
    register(
      options: { name: 'sidebar.panellist'; id: string; label: () => string; locale: string },
      component: typeof HealthIcon
    ): () => void
  }
}

const panelId = 'dsh-health'
const locale = 'health'

function HealthIcon({ size = 16 }: { size?: number }) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.75,
      strokeLinejoin: 'round',
      'aria-hidden': true,
    },
    h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z' })
  )
}

export const inject = ['slots', 'locale']

export function apply(ctx: ClientContext) {
  ctx.effect(
    () =>
      ctx.locale.register(locale, {
        zh: {
          panel: 'Health',
          githubAuthorization: 'GitHub 授权',
          pat: 'GitHub 个人访问令牌（PAT）',
          authorize: '授权',
          authorizing: '正在验证 PAT…',
          loading: '正在读取 GitHub 授权状态…',
          authorized: '已授权',
          disconnect: '断开连接',
          disconnecting: '正在断开…',
          retry: '重试',
          createFineGrainedPat: '创建细粒度 PAT',
          createClassicPat: '创建经典 PAT',
          patPermissions: '验证账号无需给 PAT 添加权限。授权成功后，PAT 会保存在本机。',
          invalidPat: 'PAT 无效或已过期，请检查后重新输入。',
          githubDenied: 'GitHub 拒绝了请求或触发限流，请检查令牌设置或稍后重试。',
          githubUnavailable: '无法验证 GitHub 账号，请检查网络后重试。',
          verificationPending: '另一个 GitHub 授权操作正在处理，请稍后重试。',
          storageUnavailable: '无法读取或保存本地 GitHub 凭据，请重试。',
          connectionError: '无法连接到 DSH Host，请重试。',
        },
        en: {
          panel: 'Health',
          githubAuthorization: 'GitHub authorization',
          pat: 'GitHub personal access token (PAT)',
          authorize: 'Authorize',
          authorizing: 'Verifying PAT…',
          loading: 'Checking GitHub authorization…',
          authorized: 'Authorized',
          disconnect: 'Disconnect',
          disconnecting: 'Disconnecting…',
          retry: 'Retry',
          createFineGrainedPat: 'Create a fine-grained PAT',
          createClassicPat: 'Create a classic PAT',
          patPermissions:
            'Account verification requires no additional token permissions. Your PAT is saved locally after authorization.',
          invalidPat: 'The PAT is invalid or expired. Check it and try again.',
          githubDenied: 'GitHub denied or rate-limited the request. Check the token settings or try again later.',
          githubUnavailable: 'Could not verify the GitHub account. Check your connection and try again.',
          verificationPending: 'Another GitHub authorization change is in progress. Try again shortly.',
          storageUnavailable: 'Could not read or save local GitHub credentials. Try again.',
          connectionError: 'Could not connect to the DSH Host. Try again.',
        },
      }),
    'health: dictionaries'
  )
  const t = ctx.locale.bind(locale)

  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: panelId,
        locale,
      },
      HealthPanel
    )
  )

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: panelId,
        label: () => t('panel'),
        locale,
      },
      HealthIcon
    )
  )
}
