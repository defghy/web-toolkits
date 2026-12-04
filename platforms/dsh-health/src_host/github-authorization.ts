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
