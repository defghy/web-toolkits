import { readonly, shallowRef } from 'vue'
import { localStorage } from '@/utils'

const bindingKey = 'githubBinding'

export interface GitHubBinding {
  token: string
  login: string
  name: string | null
}

const binding = shallowRef<Partial<GitHubBinding> | null>(localStorage.getItem(bindingKey) || null)
export const githubAuth = readonly(binding)

export function saveBinding(account: GitHubBinding | null) {
  try {
    if (account) {
      localStorage.setItem(bindingKey, account)
    } else {
      localStorage.removeItem(bindingKey)
    }
  } catch {
    throw new Error('无法保存绑定，请检查浏览器存储权限。')
  }
  binding.value = account
}
