import { githubAuth, type GitHubBinding } from './githubAuth'

function request(path: string, token: string, signal?: AbortSignal) {
  return fetch(`https://api.github.com${path}`, {
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
    },
    signal,
  })
}

export async function fetchBinding(token = githubAuth.value!.token!): Promise<GitHubBinding | null> {
  const response = await request('/user', token)
  if (response.status === 401) return null
  if (!response.ok) throw new Error(`GitHub 验证失败（HTTP ${response.status}），请稍后重试。`)

  const { login, name } = (await response.json()) as Partial<GitHubBinding>
  if (typeof login !== 'string' || !login) throw new Error('GitHub 未返回有效的账号信息，请稍后重试。')

  return { token, login, name: name ?? null }
}

export async function fetchRepositories(signal: AbortSignal): Promise<string[]> {
  const token = githubAuth.value!.token!
  const repositories: string[] = []
  for (let page = 1; ; page++) {
    const response = await request(
      `/user/repos?affiliation=owner&sort=full_name&per_page=100&page=${page}`,
      token,
      signal
    )
    if (response.status === 401) throw new Error('GitHub 令牌无效或已过期。')
    if (!response.ok) throw new Error(`无法获取 GitHub 项目（HTTP ${response.status}）。`)

    const items: { full_name: string }[] = await response.json()
    for (const { full_name } of items) repositories.push(full_name)

    if (!/<[^>]+>;\s*rel="next"/.test(response.headers.get('Link') ?? '')) break
  }
  return repositories
}
