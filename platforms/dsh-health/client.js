window.__ModuleLoader__.load({
  id: '@local/dsh-health',
  factory(require) {
    const { createElement: h } = require('react');
    const panelId = 'dsh-health';
    const locale = 'health';

    function HealthPanel({ t }) {
      return h('div', { style: { padding: 'var(--dsh-frame-top-clearance, 24px) 24px 24px' } },
        h('button', {
          type: 'button',
          style: {
            padding: '6px 14px',
            border: '1px solid var(--dsw-alias-border-l3)',
            borderRadius: 8,
            background: 'var(--dsw-alias-button-primary-fill)',
            color: 'var(--dsw-alias-label-primary-foreground)',
            cursor: 'pointer',
            font: 'inherit',
          },
          onClick: () => window.alert(t('message')),
        }, t('button')),
      );
    }

    function HealthIcon({ size = 16 }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.75,
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, h('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z' }));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, {
          zh: { panel: 'Health', button: '测试弹窗', message: 'DSH 插件运行成功！' },
          en: { panel: 'Health', button: 'Test alert', message: 'The DSH plugin is working!' },
        }), 'health: dictionaries');
        const t = ctx.locale.bind(locale);

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: panelId,
          locale,
        }, HealthPanel));

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: panelId,
          label: () => t('panel'),
          locale,
        }, HealthIcon));
      },
    };
  },
});
