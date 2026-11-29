import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

export function workspaceCache() {
  const directory = fileURLToPath(new URL('../../.obituarios-cache.local/', import.meta.url))
  function location(key: string) {
    if (!/^obituarios\.eol\.[a-z-]+$/.test(key)) throw new Error('Unexpected cache key')
    return join(directory, key + '.json')
  }
  return {
    getItem(key: string): string | null {
      try { return readFileSync(location(key), 'utf8') } catch { return null }
    },
    setItem(key: string, value: string): void {
      mkdirSync(directory, { recursive: true })
      const destination = location(key)
      const staging = destination + '.' + process.pid
      writeFileSync(staging, value)
      renameSync(staging, destination)
    },
  }
}
