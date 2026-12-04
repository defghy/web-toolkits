export type AuthorizationRequest =
  | { action: 'status' | 'disconnect' }
  | { action: 'authorize'; pat: string }

export type AuthorizationError =
  | 'invalidPat'
  | 'githubDenied'
  | 'githubUnavailable'
  | 'verificationPending'
  | 'storageUnavailable'

export type AuthorizationResult =
  | { ok: true; login: string | null }
  | { ok: false; error: AuthorizationError }
