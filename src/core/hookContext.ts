import { normalizePath } from './exclude'

export function isHookPath(value: unknown): value is string {
  if (typeof value !== 'string' || /[\r\n\0]/.test(value)) return false
  const path = normalizePath(value)
  return /(?:^|\/)(?:Dockerfile(?:\.[^/]+)?|Gemfile|Pipfile|go\.mod|\.nvmrc|\.node-version|\.python-version|\.tool-versions)$|(?:^|\/)[^/]*\.(?:dockerfile|js|tsx?|py|rb|go|json|ya?ml|env|toml|tf)$/i.test(path)
}

export function extractHookPath(ctx: unknown): string | null {
  if (!ctx || typeof ctx !== 'object') return null
  const seen = new Set<object>()
  const pending: object[] = [ctx]
  for (const node of pending) {
    if (seen.has(node)) continue
    seen.add(node)
    const record = node as Record<string, unknown>
    for (const key of ['file_path', 'filePath', 'path', 'file']) {
      const value = record[key]
      if (isHookPath(value)) return value
    }
    for (const value of Object.values(record)) {
      if (isHookPath(value)) return value
      if (value && typeof value === 'object' && !seen.has(value)) pending.push(value)
    }
  }
  return null
}
