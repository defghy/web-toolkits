import { onIonViewWillEnter, onIonViewWillLeave } from '@ionic/vue'
import { onUnmounted, readonly, shallowRef } from 'vue'
import { localStorage } from '@/utils'

const bindingKey = 'githubBinding'

interface GitHubBinding {
  token: string
  login: string
  name: string | null
}

const githubAuth = shallowRef<Partial<GitHubBinding> | null>(localStorage.getItem(bindingKey) || null)
function saveBinding(binding: Partial<GitHubBinding> | undefined) {
  try {
    if (binding) {
      localStorage.setItem(bindingKey, binding)
    } else {
      localStorage.removeItem(bindingKey)
    }
  } catch {
    throw new Error('无法保存绑定，请检查浏览器存储权限。')
  }
  githubAuth.value = binding || null
}

async function freshBinding(): Promise<GitHubBinding | undefined> {
  const token = githubAuth.value?.token
  const response = await fetch('https://api.github.com/user', {
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (response.status === 401) return
  if (!response.ok) throw new Error(`GitHub 验证失败（HTTP ${response.status}），请稍后重试。`)

  const { login, name } = (await response.json()) as Partial<GitHubBinding>
  if (typeof login !== 'string' || !login) throw new Error('GitHub 未返回有效的账号信息，请稍后重试。')

  saveBinding({ token, login, name })
}

async function bindToken(token: string) {
  saveBinding({ token })
  await freshBinding()
}

export function useGithubBind() {
  let refreshRequest: AbortController | undefined

  function cancelRefresh() {
    refreshRequest?.abort()
    refreshRequest = undefined
  }

  async function refresh() {
    cancelRefresh()
    const token = githubAuth.value?.token
    if (!token) return

    try {
      await freshBinding()
      if (githubAuth.value?.token !== token) return
    } catch {
      // Keep the cached account if GitHub or local storage is temporarily unavailable.
    }
  }

  onIonViewWillEnter(refresh)

  return { githubAuth: readonly(githubAuth), bindToken }
}
