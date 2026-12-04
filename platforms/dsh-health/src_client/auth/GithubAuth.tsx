import React, { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthorizationError, AuthorizationResult } from '../../src_host/github-authorization'
import { useGithubAuth } from './useGithubAuth'

const githubErrors: readonly AuthorizationError[] = [
  'invalidPat',
  'githubDenied',
  'githubUnavailable',
  'storageUnavailable',
]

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

export function GithubAuth({ t }: { t: (key: string) => string }) {
  const patId = useId()
  const { gitUser, refreshGitUser, authorize, disconnect } = useGithubAuth()
  const [statusLoaded, setStatusLoaded] = useState(false)
  const [statusAttempt, setStatusAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthorizationError | 'connectionError' | ''>('')
  const login = statusLoaded ? gitUser?.login ?? null : undefined

  useEffect(() => {
    let active = true
    refreshGitUser()
      .then(result => {
        if (!active) return
        if (result.ok === true) {
          setStatusLoaded(true)
        } else {
          setError(githubErrors.includes(result.error) ? result.error : 'connectionError')
        }
      })
      .catch(() => {
        if (active) setError('connectionError')
      })
    return () => {
      active = false
    }
  }, [refreshGitUser, statusAttempt])

  async function updateAuthorization(request: () => Promise<AuthorizationResult>) {
    setBusy(true)
    setError('')
    try {
      const result = await request()
      if (result.ok === false) setError(githubErrors.includes(result.error) ? result.error : 'connectionError')
    } catch {
      setError('connectionError')
    } finally {
      setBusy(false)
    }
  }

  async function handleAuthorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('pat')
    if (!(input instanceof HTMLInputElement)) return
    await updateAuthorization(() => authorize(input.value))
    input.value = ''
  }

  return (
    <>
      <h2>{t('githubAuthorization')}</h2>
      {login === undefined && !error && <p role="status">{t('loading')}</p>}
      {login === null && (
        <form onSubmit={handleAuthorize} autoComplete="off">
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
          <button type="button" style={controlStyle} disabled={busy} onClick={() => updateAuthorization(disconnect)}>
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
    </>
  )
}
