import React, { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthorizationError, AuthorizationResult } from '../../src_host/types'
import githubAuthCss from './GithubAuth.css'
import { GithubRepo } from './GithubRepo'
import { useGithubAuth } from './useGithubAuth'

const githubErrors: readonly AuthorizationError[] = [
  'invalidPat',
  'githubDenied',
  'githubUnavailable',
  'storageUnavailable',
]

export function GithubAuth({ t }: { t: (key: string) => string }) {
  const patId = useId()
  const { gitUser, refreshGitUser, authorize, disconnect } = useGithubAuth()
  const [statusLoaded, setStatusLoaded] = useState(false)
  const [statusAttempt, setStatusAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [repoBusy, setRepoBusy] = useState(false)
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
    <div className="auth-panel">
      <style>{githubAuthCss}</style>
      <h2>{t('githubAuthorization')}</h2>
      {login === undefined && !error && <p role="status">{t('loading')}</p>}
      {login === null && (
        <form onSubmit={handleAuthorize} autoComplete="off">
          <label htmlFor={patId}>{t('pat')}</label>
          <div className="auth-actions">
            <input
              id={patId}
              name="pat"
              type="password"
              required
              disabled={busy}
              aria-describedby={`${patId}-help`}
              className="auth-control auth-input"
            />
            <button
              type="submit"
              className="auth-control auth-primary"
              disabled={busy}
            >
              {t(busy ? 'authorizing' : 'authorize')}
            </button>
          </div>
          <p id={`${patId}-help`} className="auth-help">
            {t('patPermissions')}
          </p>
          <div className="auth-links">
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noreferrer"
              className="auth-link"
            >
              {t('createFineGrainedPat')}
            </a>
            <a
              href="https://github.com/settings/tokens/new?description=DSH%20Health"
              target="_blank"
              rel="noreferrer"
              className="auth-link"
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
          <button
            type="button"
            className="auth-control"
            disabled={busy || repoBusy}
            onClick={() => updateAuthorization(disconnect)}
          >
            {t(busy ? 'disconnecting' : 'disconnect')}
          </button>
          <GithubRepo key={login} login={login} t={t} authorizationBusy={busy} onBusyChange={setRepoBusy} />
        </div>
      )}
      {error && (
        <p role="alert" className="auth-error">
          {t(error)}
        </p>
      )}
      {login === undefined && error && (
        <button
          type="button"
          className="auth-control"
          onClick={() => {
            setError('')
            setStatusAttempt(attempt => attempt + 1)
          }}
        >
          {t('retry')}
        </button>
      )}
    </div>
  )
}
