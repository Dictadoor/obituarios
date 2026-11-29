import { unzipSync } from 'fflate'
import { isExcluded, normalizePath } from '../core/exclude'
import { isHookPath } from '../core/hookContext'
import type { SourceFile } from '../core/types'

export interface GithubSource { owner: string; repo: string; ref?: string; subdir?: string }

export function normalizeGithubUrl(input: string): GithubSource | null {
  try {
    const trimmed = input.trim()
    const url = new URL(/^github\.com\//i.test(trimmed) ? 'https://' + trimmed : trimmed)
    if (url.hostname !== 'github.com' || !['https:', 'http:'].includes(url.protocol)
      || url.username || url.password || url.port) return null
    const [owner, repo, view, ...tail] = url.pathname.replace(/^\/|\/+$/g, '').split('/').map(decodeURIComponent)
    if (!owner || !repo || !/^[\w-]+$/.test(owner) || !/^[\w.-]+$/.test(repo) || /^\.+$/.test(repo)) return null
    if (!view) return { owner, repo }
    if ((view !== 'tree' && view !== 'blob') || !tail[0]) return null
    // GitHub web URLs can place a feature branch under the feature/ prefix.
    if (view === 'tree' && tail[0] === 'feature' && tail[1]) tail.shift()
    const [ref, ...parts] = tail
    if (parts.some((part) => !part || part === '.' || part === '..' || /[/\\\x00]/.test(part))) return null
    if (view === 'blob') return { owner, repo, ref, subdir: parts.slice(0, -1).join('/') }
    return { owner, repo, ref, ...(parts.length && { subdir: parts.join('/') }) }
  } catch {
    return null
  }
}

export type GithubErrorKind = 'not-found' | 'rate-limited' | 'unauthorized' | 'network' | 'too-large'
export class GithubError extends Error {
  constructor(public kind: GithubErrorKind, public resetAt?: string) {
    super(kind)
    this.name = 'GithubError'
  }
}

export const MAX_ARCHIVE_BYTES = 60_000_000
export const MAX_ARCHIVE_FILES = 20_000
const MAX_EXPANDED_BYTES = 120_000_000
const githubApi = 'https://api.github.com'
type Options = GithubSource & { token?: string; signal?: AbortSignal; fetch?: typeof fetch }

function base({ owner, repo }: GithubSource): string {
  return githubApi + '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo)
}

async function githubRequest(url: string, options: Options): Promise<Response> {
  if (new URL(url).origin !== githubApi) throw new GithubError('network')
  const headers = new Headers({ Accept: 'application/vnd.github+json' })
  if (options.token) headers.set('Authorization', 'Bearer ' + options.token)
  let response: Response
  try {
    response = await (options.fetch ?? fetch)(url, {
      signal: options.signal, headers, credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer',
    })
  } catch {
    throw new GithubError('network')
  }
  if (response.status === 401) throw new GithubError('unauthorized')
  if (response.status === 404) throw new GithubError('not-found')
  if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
    const reset = Number(response.headers.get('x-ratelimit-reset'))
    throw new GithubError('rate-limited', reset > 0 && reset < 8.64e12 ? new Date(reset * 1000).toISOString() : undefined)
  }
  if (response.status === 403 && options.token) throw new GithubError('unauthorized')
  if (!response.ok) throw new GithubError('network')
  return response
}

export async function downloadZipball(options: Options): Promise<ArrayBuffer> {
  const response = await githubRequest(base(options) + '/zipball' + (options.ref ? '/' + encodeURIComponent(options.ref) : ''), options)
  if (Number(response.headers.get('content-length')) > MAX_ARCHIVE_BYTES) {
    await response.body?.cancel()
    throw new GithubError('too-large')
  }
  const reader = response.body?.getReader()
  if (!reader) throw new GithubError('network')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      if (size > MAX_ARCHIVE_BYTES) {
        await reader.cancel()
        throw new GithubError('too-large')
      }
      chunks.push(value)
    }
  } catch (error) {
    throw error instanceof GithubError ? error : new GithubError('network')
  } finally {
    reader.releaseLock()
  }
  const data = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  return data.buffer
}

export function decodeFile(path: string, bytes: Uint8Array): SourceFile[] {
  return isExcluded(path, bytes.length, bytes) ? [] : [{ path, content: new TextDecoder().decode(bytes) }]
}

export function unzipToFiles(buffer: ArrayBuffer, stripRoot = true, subdir?: string): SourceFile[] {
  if (buffer.byteLength > MAX_ARCHIVE_BYTES) throw new GithubError('too-large')
  const filenames = new Map<string, string>()
  let expanded = 0
  const selected = unzipSync(new Uint8Array(buffer), {
    filter: ({ name, originalSize }) => {
      const fullPath = normalizePath(name)
      const path = stripRoot ? fullPath.slice(fullPath.indexOf('/') + 1) : fullPath
      if (!path || path.endsWith('/') || path.split('/').some((part) => !part || part === '.' || part === '..')
        || (subdir && !path.startsWith(subdir + '/')) || isExcluded(path, originalSize, new Uint8Array(0))) return false
      expanded += originalSize
      if (filenames.size >= MAX_ARCHIVE_FILES || expanded > MAX_EXPANDED_BYTES) throw new GithubError('too-large')
      if (name === '__proto__') return false
      filenames.set(name, path)
      return true
    },
  })
  return Object.entries(selected).flatMap(([name, bytes]) => decodeFile(filenames.get(name)!, bytes))
}

interface TreeEntry { path: string; type: string; size?: number; sha: string }
export async function downloadTreeFiles(options: Options): Promise<{ files: SourceFile[]; ref: string }> {
  const { default_branch: defaultBranch } = options.ref
    ? { default_branch: options.ref }
    : await (await githubRequest(base(options), options)).json() as { default_branch: string }
  const manifest = await (await githubRequest(base(options) + '/git/trees/' + encodeURIComponent(defaultBranch) + '?recursive=1', options)).json() as {
    tree: TreeEntry[]; sha: string; truncated: boolean }
  if (manifest.truncated) throw new GithubError('too-large')
  const candidates = manifest.tree.filter(({ path, type, size }) => type === 'blob'
    && (!options.subdir || path.startsWith(options.subdir + '/')) && !isExcluded(path, size ?? 0, new Uint8Array(0)))
  if (candidates.length > MAX_ARCHIVE_FILES) throw new GithubError('too-large')
  const selected = candidates.filter(({ path }) => isHookPath(path))
  if (selected.reduce((n, entry) => n + (entry.size ?? 0), 0) > MAX_EXPANDED_BYTES) throw new GithubError('too-large')
  const files: SourceFile[] = []
  for (let offset = 0; offset < selected.length; offset += 8) {
    const batch = await Promise.all(selected.slice(offset, offset + 8).map(async ({ path, sha }) => {
      if (options.token) {
        const result = await (await githubRequest(base(options) + '/git/blobs/' + encodeURIComponent(sha), options)).json() as { content: string; encoding: string }
        if (result.encoding !== 'base64') throw new GithubError('network')
        return decodeFile(path, Uint8Array.from(atob(result.content), (char) => char.charCodeAt(0)))
      }
      const url = 'https://raw.githubusercontent.com/' + [options.owner, options.repo, defaultBranch, ...path.split('/')].map(encodeURIComponent).join('/')
      const raw = await (options.fetch ?? fetch)(url, { signal: options.signal, credentials: 'omit' })
      if (!raw.ok) throw new GithubError('network')
      return decodeFile(path, new Uint8Array(await raw.arrayBuffer()))
    }))
    for (const entry of batch) files.push(...entry)
  }
  return { files, ref: defaultBranch }
}
