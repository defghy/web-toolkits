import React from 'react';

export function HealthPanel({ t }) {
  return (
    <div style={{ padding: 'var(--dsh-frame-top-clearance, 24px) 24px 24px' }}>
      <button
        type="button"
        style={{
          padding: '6px 14px',
          border: '1px solid var(--dsw-alias-border-l3)',
          borderRadius: 8,
          background: 'var(--dsw-alias-button-primary-fill)',
          color: 'var(--dsw-alias-label-primary-foreground)',
          cursor: 'pointer',
          font: 'inherit',
        }}
        onClick={() => window.alert(t('message'))}
      >
        {t('button')}
      </button>
    </div>
  );
}
