import React, { useEffect, useId, useRef, useState } from 'react'
import type { GitHubRepository, RepositoryError } from '../../src_host/types'
import { reqGithubRepository } from '../api'

type RequestError = RepositoryError | 'connectionError'

export function GithubRepo({ login, t, authorizationBusy, onBusyChange }: {
  login: string
  t: (key: string) => string
  authorizationBusy: boolean
  onBusyChange: (busy: boolean) => void
}) {
  const repoId = useId()
  const confirmation = useRef<HTMLParagraphElement>(null)
  const [repository, setRepository] = useState<GitHubRepository | null>()
  const [statusError, setStatusError] = useState<RequestError>()
  const [statusAttempt, setStatusAttempt] = useState(0)
  const [reconfiguring, setReconfiguring] = useState(false)
  const selecting = repository === null || reconfiguring
  const [repositories, setRepositories] = useState<string[]>()
  const [listError, setListError] = useState<RequestError>()
  const [listAttempt, setListAttempt] = useState(0)
  const [selected, setSelected] = useState('')
  const [createStep, setCreateStep] = useState<0 | 1 | 2>(0)
  const [operation, setOperation] = useState<'repoCreating' | 'repoDownloading'>()
  const [operationError, setOperationError] = useState<RequestError | 'repoCreateAccessDenied'>()
  const loadingList = !repositories && !listError
  const busy = authorizationBusy || !!operation

  useEffect(() => {
    let active = true
    reqGithubRepository({ action: 'status' }).then(result => {
      if (!active) return
      if (result.ok === false) setStatusError(result.error)
      else if (result.action === 'status') setRepository(result.repository)
      else setStatusError('connectionError')
    }).catch(() => {
      if (active) setStatusError('connectionError')
    })
    return () => { active = false }
  }, [statusAttempt])

  useEffect(() => {
    if (!selecting) return
    let active = true
    reqGithubRepository({ action: 'list' }).then(result => {
      if (!active) return
      if (result.ok === false) setListError(result.error)
      else if (result.action === 'list') setRepositories(result.repositories)
      else setListError('connectionError')
    }).catch(() => {
      if (active) setListError('connectionError')
    })
    return () => { active = false }
  }, [selecting, listAttempt])

  useEffect(() => {
    if (createStep) confirmation.current?.focus()
  }, [createStep])

  async function saveRepository(action: 'create' | 'download') {
    setOperationError(undefined)
    setCreateStep(0)
    setOperation(action === 'create' ? 'repoCreating' : 'repoDownloading')
    onBusyChange(true)
    try {
      const result = await reqGithubRepository(action === 'create' ? { action } : { action, fullName: selected })
      if (result.ok === false) {
        const { createdFullName } = result
        if (createdFullName) {
          setRepositories(items => [...new Set([createdFullName, ...(items ?? [])])])
          setSelected(createdFullName)
          setListError(undefined)
        }
        setOperationError(action === 'create' && result.error === 'repoAccessDenied' ? 'repoCreateAccessDenied' : result.error)
        return
      }
      if (result.action !== 'create' && result.action !== 'download') throw new Error('Unexpected GitHub response')
      setRepository(result.repository)
      setReconfiguring(false)
      setSelected('')
    } catch {
      setOperationError('connectionError')
    } finally {
      setOperation(undefined)
      onBusyChange(false)
    }
  }

  function refreshList() {
    setRepositories(undefined)
    setListError(undefined)
    setListAttempt(attempt => attempt + 1)
  }

  function renderOperationError() {
    if (!operationError) return null
    if (operationError !== 'repoCreateAccessDenied') {
      return <p className="auth-error" role="alert">{t(operationError)}</p>
    }

    return (
      <div role="alert">
        <p className="auth-error">{t(operationError)}</p>
        <div className="auth-links">
          <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noreferrer" className="auth-link">
            {t('manageFineGrainedPat')}
          </a>
          <a href="https://github.com/settings/tokens" target="_blank" rel="noreferrer" className="auth-link">
            {t('manageClassicPat')}
          </a>
        </div>
      </div>
    )
  }

  function renderSelectionControls() {
    if (createStep !== 0) {
      return (
        <>
          <p ref={confirmation} tabIndex={-1}><strong>{login}/health</strong> · {t(createStep === 1 ? 'repoConfirmPrivate' : 'repoConfirmDownload')}</p>
          <div className="auth-actions">
            <button key={createStep} type="button" className="auth-control auth-primary" disabled={busy} onClick={() => {
              if (createStep === 1) setCreateStep(2)
              else void saveRepository('create')
            }}>{t(createStep === 1 ? 'repoContinue' : 'repoCreateAndDownload')}</button>
            <button type="button" className="auth-control" onClick={() => setCreateStep(0)}>{t('repoCancel')}</button>
          </div>
        </>
      )
    }

    return (
      <>
        {loadingList && <p role="status">{t('repoListLoading')}</p>}
        {listError && (
          <div className="auth-actions">
            <span className="auth-error" role="alert">{t(listError)}</span>
            <button type="button" className="auth-control" disabled={busy} onClick={refreshList}>{t('retry')}</button>
          </div>
        )}
        {repositories?.length === 0 && <p>{t('repoListEmpty')}</p>}
        {!!repositories?.length && <label htmlFor={repoId}>{t('repoSelect')}</label>}
        <div className="auth-actions">
          {!!repositories?.length && (
            <>
              <select id={repoId} className="auth-control auth-input" value={selected} disabled={busy} onChange={event => {
                setSelected(event.target.value)
                setOperationError(undefined)
              }}>
                <option value="" disabled>{t('repoSelectPlaceholder')}</option>
                {repositories.map(fullName => <option key={fullName} value={fullName}>{fullName}</option>)}
              </select>
              <button type="button" className="auth-control auth-primary" disabled={!selected || busy} onClick={() => saveRepository('download')}>
                {t('repoDownload')}
              </button>
            </>
          )}
          <button type="button" className="auth-control" disabled={loadingList || busy} onClick={() => {
            setOperationError(undefined)
            setCreateStep(1)
          }}>{t('repoCreate')}</button>
          {reconfiguring && (
            <button type="button" className="auth-control" disabled={busy} onClick={() => {
              setReconfiguring(false)
              setSelected('')
              setOperationError(undefined)
            }}>{t('repoCancel')}</button>
          )}
        </div>
      </>
    )
  }

  return (
    <section className="repo-panel">
      <h3>{t('githubRepository')}</h3>
      {repository === undefined && (
        statusError ? (
          <>
            <p className="auth-error" role="alert">{t(statusError)}</p>
            <button type="button" className="auth-control" disabled={busy} onClick={() => {
              setStatusError(undefined)
              setStatusAttempt(attempt => attempt + 1)
            }}>{t('retry')}</button>
          </>
        ) : <p role="status">{t('repoStatusLoading')}</p>
      )}
      {repository && (
        <>
          <dl className="repo-details">
            <div><dt>{t('repoName')}</dt><dd><strong>{repository.fullName}</strong></dd></div>
            <div><dt>{t('repoLocalPath')}</dt><dd><code>{repository.localProjectPath}</code></dd></div>
          </dl>
          {!selecting && (
            <button type="button" className="auth-control" onClick={() => {
              setRepositories(undefined)
              setListError(undefined)
              setReconfiguring(true)
            }}>{t('repoReconfigure')}</button>
          )}
        </>
      )}
      {selecting && (
        <>
          <p className="auth-help">{t('repoReplaceNotice')}</p>
          {renderSelectionControls()}
          {operation && (
            <div className="repo-progress" role="status">
              <span>{t(operation)}</span>
              <progress aria-label={t(operation)} />
            </div>
          )}
          {renderOperationError()}
        </>
      )}
    </section>
  )
}
