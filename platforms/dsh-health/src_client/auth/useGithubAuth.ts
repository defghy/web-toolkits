import { useSyncExternalStore } from 'react'
import type { AuthorizationRequest, GitHubUser } from '../../src_host/github-authorization'
import { reqGithubAuth } from '../api'

let gitUser: GitHubUser | null | undefined
let userRevision = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getGitUser() {
  return gitUser
}

async function syncAuthorization(payload: AuthorizationRequest) {
  const revision = userRevision
  const result = await reqGithubAuth(payload)
  if (result.ok === false || (payload.action === 'status' && revision !== userRevision)) return result

  userRevision += 1
  const user = result.user ? Object.freeze(result.user) : null
  if (gitUser !== user) {
    gitUser = user
    listeners.forEach(listener => listener())
  }
  return result
}

function refreshGitUser() {
  return syncAuthorization({ action: 'status' })
}

function authorize(pat: string) {
  return syncAuthorization({ action: 'authorize', pat })
}

function disconnect() {
  return syncAuthorization({ action: 'disconnect' })
}

export function useGithubAuth() {
  return {
    gitUser: useSyncExternalStore(subscribe, getGitUser),
    refreshGitUser,
    authorize,
    disconnect,
  } as const
}
