import type { SourceFile } from './types'

const directories = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'vendor', '.next', 'coverage', '__pycache__', '.venv'])
const lockfiles = new Set(['package-lock.json', 'pnpm-lock.yaml'])
export const MAX_FILE_BYTES = 1_000_000
export const BINARY_SAMPLE_BYTES = 8_000

export function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^(\.\/)+/, '')
}

export function isExcluded(path: string, sizeBytes: number, head: Uint8Array): boolean {
  const parts = normalizePath(path).split('/')
  const name = parts.pop() ?? ''
  return parts.some((part) => directories.has(part))
    || lockfiles.has(name)
    || /(?:\.lock|\.min\.(?:js|css)|\.map)$/i.test(name)
    || sizeBytes > MAX_FILE_BYTES
    || head.subarray(0, BINARY_SAMPLE_BYTES).includes(0)
}

export function applyExclusions(files: SourceFile[]): SourceFile[] {
  const encoder = new TextEncoder()
  return files.filter(({ path, content }) => {
    if (isExcluded(path, content.length, new Uint8Array(0))) return false
    const bytes = encoder.encode(content)
    return !isExcluded(path, bytes.length, bytes)
  })
}
