import React from 'react'
import { GithubAuth } from './auth/GithubAuth'

export function HealthPanel({ t }: { t: (key: string) => string }) {
  return (
    <section style={{ padding: 'var(--dsh-frame-top-clearance, 24px) 24px 24px' }}>
      <GithubAuth t={t} />
    </section>
  )
}
