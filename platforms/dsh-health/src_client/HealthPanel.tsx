import React, { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthorizationError, AuthorizationRequest, AuthorizationResult } from '../src_host/github-authorization'

const githubErrors: readonly AuthorizationError[] = ['invalidPat', 'githubDenied', 'githubUnavailable', 'verificationPending']

const controlStyle = {
  padding: '6px 14px',
  border: '1px solid var(--dsw-alias-border-l3)',
  borderRadius: 8,
  background: 'var(--dsw-alias-bg-layer-1)',
  color: 'var(--dsw-alias-label-primary)',
  font: 'inherit',
}

const primaryButtonStyle = {
  ...controlStyle,
  background: 'var(--dsw-alias-button-primary-fill)',
  color: 'var(--dsw-alias-label-primary-foreground)',
}

const linkStyle = { color: 'var(--dsw-alias-brand-primary)', textDecoration: 'underline' }

async function requestAuthorization(payload: AuthorizationRequest, signal?: AbortSignal): Promise<AuthorizationResult> {
  const response = await fetch('api/dsh-health/github', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
  if (!response.ok) throw new Error('Health authorization request failed')
  return response.json()
}

export function HealthPanel({ t }: { t: (key: string) => string }) {
  const patId = useId()
  const [login, setLogin] = useState<string | null>()
  const [statusAttempt, setStatusAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthorizationError | 'connectionError' | ''>('')

  useEffect(() => {
    const controller = new AbortController()
    requestAuthorization({ action: 'status' }, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        if (result.ok) setLogin(result.login)
        else setError('connectionError')
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('connectionError')
      })
    return () => controller.abort()
  }, [statusAttempt])

  async function updateAuthorization(payload: AuthorizationRequest) {
    setBusy(true)
    setError('')
    try {
      const result = await requestAuthorization(payload)
      if (result.ok) setLogin(result.login)
      else setError(githubErrors.includes(result.error) ? result.error : 'connectionError')
    } catch {
      setError('connectionError')
    } finally {
      setBusy(false)
    }
  }

  async function authorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('pat')
    if (!(input instanceof HTMLInputElement)) return
    await updateAuthorization({ action: 'authorize', pat: input.value })
    input.value = ''
  }

  return (
    <section style={{ padding: 'var(--dsh-frame-top-clearance, 24px) 24px 24px' }}>
      <h2>{t('githubAuthorization')}</h2>
      {login === undefined && !error && <p role="status">{t('loading')}</p>}
      {login === null && (
        <form onSubmit={authorize} autoComplete="off">
          <label htmlFor={patId}>{t('pat')}</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <input
              id={patId}
              name="pat"
              type="password"
              required
              disabled={busy}
              aria-describedby={`${patId}-help`}
              style={{ ...controlStyle, boxSizing: 'border-box', width: 320, maxWidth: '100%' }}
            />
            <button type="submit" style={primaryButtonStyle} disabled={busy}>
              {t(busy ? 'authorizing' : 'authorize')}
            </button>
          </div>
          <p id={`${patId}-help`} style={{ color: 'var(--dsw-alias-label-secondary)' }}>
            {t('patPermissions')}
          </p>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noreferrer"
              style={linkStyle}
            >
              {t('createFineGrainedPat')}
            </a>
            <a
              href="https://github.com/settings/tokens/new?description=DSH%20Health"
              target="_blank"
              rel="noreferrer"
              style={linkStyle}
            >
              {t('createClassicPat')}
            </a>
          </div>
        </form>
      )}
      {login && (
        <div>
          <p>
            {t('authorized')} · <strong>@{login}</strong>
          </p>
          <button type="button" style={controlStyle} disabled={busy} onClick={() => updateAuthorization({ action: 'disconnect' })}>
            {t(busy ? 'disconnecting' : 'disconnect')}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" style={{ color: 'var(--dsw-alias-state-error-primary)' }}>
          {t(error)}
        </p>
      )}
      {login === undefined && error && (
        <button
          type="button"
          style={controlStyle}
          onClick={() => {
            setError('')
            setStatusAttempt(attempt => attempt + 1)
          }}
        >
          {t('retry')}
        </button>
      )}
    </section>
  )
}
