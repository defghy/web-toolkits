import { fetchBinding } from './api'
import { githubAuth, saveBinding } from './githubAuth'

async function bindToken(token: string) {
  const binding = await fetchBinding(token)
  if (!binding) throw new Error('GitHub 令牌无效或已过期。')
  saveBinding(binding)
}

async function refresh() {
  const account = githubAuth.value
  if (!account?.token) return

  try {
    const binding = await fetchBinding()
    if (githubAuth.value === account) saveBinding(binding)
  } catch {
    // Keep the cached account if GitHub or local storage is temporarily unavailable.
  }
}

export function useGithubBind() {
  return { githubAuth, bindToken, refresh }
}
