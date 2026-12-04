export type AuthorizationRequest =
  | { action: 'status' | 'disconnect' }
  | { action: 'authorize'; pat: string }

export type AuthorizationError =
  | 'invalidPat'
  | 'githubDenied'
  | 'githubUnavailable'
  | 'storageUnavailable'

export interface GitHubUser {
  readonly login: string
  readonly id: number | null
  readonly name: string | null
  readonly avatarUrl: string | null
}

export type AuthorizationResult =
  | { ok: true; login: string | null; user: GitHubUser | null }
  | { ok: false; error: AuthorizationError }

export interface GitHubRepository {
  fullName: string
  localProjectPath: string
}

export type RepositoryRequest =
  | { action: 'status' | 'list' | 'create' }
  | { action: 'download'; fullName: string }

export type RepositoryError =
  | 'invalidPat'
  | 'storageUnavailable'
  | 'repoBusy'
  | 'repoListFailed'
  | 'repoCreateFailed'
  | 'repoDownloadFailed'
  | 'repoAccessDenied'
  | 'repoInvalid'
  | 'repoLocalError'

export type RepositoryResult =
  | { ok: true; action: 'status'; repository: GitHubRepository | null }
  | { ok: true; action: 'list'; repositories: string[] }
  | { ok: true; action: 'create' | 'download'; repository: GitHubRepository }
  | { ok: false; error: RepositoryError; createdFullName?: string }
