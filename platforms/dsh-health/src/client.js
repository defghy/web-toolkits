import { createElement as h } from 'react'
import { HealthPanel } from './HealthPanel.jsx'

const panelId = 'dsh-health'
const locale = 'health'

function HealthIcon({ size = 16 }) {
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

export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.locale.register(locale, {
        zh: { panel: 'Health', button: '测试弹窗', message: 'DSH 插件运行成功！' },
        en: { panel: 'Health', button: 'Test alert', message: 'The DSH plugin is working!' },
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
