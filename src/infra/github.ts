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
