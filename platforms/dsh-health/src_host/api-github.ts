import fs from 'node:fs'
import { clone as gitClone } from 'isomorphic-git'
import gitHttp from 'isomorphic-git/http/node'
import type { AuthorizationError, GitHubUser, RepositoryError } from './types'

type GitHubFailure = { ok: false; error: AuthorizationError }
type GitHubRequestOptions = { method: 'GET' } | { method: 'POST'; body: object }

const patPattern = /^[A-Za-z0-9_]+$/
const githubApiOrigin = 'https://api.github.com'
export const githubUrl = 'https://github.com/'
const fullNamePattern = /^[a-z\d-]+\/(?!\.{1,2}$)[a-z\d_.-]{1,100}$/i

function failure(error: AuthorizationError): GitHubFailure {
  return { ok: false, error }
}

function requestGitHub(path: string, pat: string, options: GitHubRequestOptions = { method: 'GET' }) {
  const url = new URL(path, githubApiOrigin)
  if (url.origin !== githubApiOrigin) throw new Error('Unexpected GitHub API origin')
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${pat}`,
    'X-GitHub-Api-Version': '2026-03-10',
  }
  return fetch(url, {
    method: options.method,
    headers: options.method === 'POST' ? { ...headers, 'Content-Type': 'application/json' } : headers,
    body: options.method === 'POST' ? JSON.stringify(options.body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
}

export async function verifyPat(pat: string): Promise<{ ok: true; login: string; user: GitHubUser } | GitHubFailure> {
  if (!patPattern.test(pat)) return failure('invalidPat')

  try {
    const response = await requestGitHub('/user', pat)

    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 401) return failure('invalidPat')
      if (response.status === 403 || response.status === 429) return failure('githubDenied')
      return failure('githubUnavailable')
    }

    const { login, id, name, avatar_url: avatarUrl }: Record<string, unknown> = await response.json()
    if (typeof login !== 'string' || !login) return failure('githubUnavailable')

    return {
      ok: true,
      login,
      user: {
        login,
        id: typeof id === 'number' ? id : null,
        name: typeof name === 'string' ? name : null,
        avatarUrl: typeof avatarUrl === 'string' ? avatarUrl : null,
      },
    }
  } catch {
    return failure('githubUnavailable')
  }
}

export class RepositoryFailure extends Error {
  constructor(readonly error: RepositoryError) {
    super(error)
  }
}

export function isFullName(fullName: unknown): fullName is string {
  return typeof fullName === 'string' && fullNamePattern.test(fullName)
}

async function requestRepository(path: string, pat: string, failure: RepositoryError, options?: GitHubRequestOptions) {
  let response: Response
  try {
    response = await requestGitHub(path, pat, options)
  } catch {
    throw new RepositoryFailure(failure)
  }
  if (response.ok) return response

  await response.body?.cancel()
  if (response.status === 401) throw new RepositoryFailure('invalidPat')
  if ([403, 404, 429].includes(response.status)) throw new RepositoryFailure('repoAccessDenied')
  throw new RepositoryFailure(failure)
}

export async function listRepositories(pat: string) {
  const repositories: string[] = []
  let path: string | undefined = '/user/repos?per_page=100&sort=full_name'
  while (path) {
    const response = await requestRepository(path, pat, 'repoListFailed')
    const items: { full_name: unknown }[] = await response.json()
      .catch(() => { throw new RepositoryFailure('repoListFailed') })
    if (!Array.isArray(items)) throw new RepositoryFailure('repoListFailed')
    for (const item of items) {
      if (isFullName(item?.full_name)) repositories.push(item.full_name)
    }
    path = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get('link') ?? '')?.[1]
  }
  return repositories
}

async function parseRepositoryName(response: Response, failure: RepositoryError) {
  const data = await response.json().catch(() => null)
  if (!isFullName(data?.full_name)) throw new RepositoryFailure(failure)
  return data.full_name
}

export async function createRepository(pat: string, options: { name: string; private: boolean }) {
  const response = await requestRepository('/user/repos', pat, 'repoCreateFailed', {
    method: 'POST',
    body: options,
  })
  return parseRepositoryName(response, 'repoCreateFailed')
}

export async function getRepository(pat: string, fullName: string) {
  if (!isFullName(fullName)) throw new RepositoryFailure('repoInvalid')
  const response = await requestRepository(`/repos/${fullName}`, pat, 'repoDownloadFailed')
  return parseRepositoryName(response, 'repoDownloadFailed')
}

export async function cloneRepository(fullName: string, localProjectPath: string, pat: string) {
  try {
    const signal = AbortSignal.timeout(10 * 60_000)
    await gitClone({
      fs,
      http: {
        request: request => gitHttp.request({
          ...request,
          signal,
          fetchOptions: { ...request.fetchOptions, followRedirects: false },
        }),
      },
      dir: localProjectPath,
      url: `${githubUrl}${fullName}.git`,
      depth: 1,
      singleBranch: true,
      noTags: true,
      onAuth: () => ({ username: 'x-access-token', password: pat }),
    })
  } catch {
    throw new RepositoryFailure('repoDownloadFailed')
  }
}
