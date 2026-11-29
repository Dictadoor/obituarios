import { lstat, readdir, readFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { isExcluded, normalizePath } from '../core/exclude'
import type { SourceFile } from '../core/types'
import { decodeFile, MAX_ARCHIVE_FILES } from '../infra/github'

export async function readLocalFiles(input: string): Promise<SourceFile[]> {
  const root = resolve(input)
  const files: SourceFile[] = []
  const empty = new Uint8Array(0)
  async function walk(full: string, path: string): Promise<void> {
    const stats = await lstat(full)
    if (stats.isSymbolicLink() || isExcluded(stats.isDirectory() ? path + '/_' : path, stats.isFile() ? stats.size : 0, empty)) return
    if (stats.isDirectory()) {
      for (const name of await readdir(full)) await walk(join(full, name), path ? path + '/' + name : name)
    } else if (stats.isFile()) {
      files.push(...decodeFile(normalizePath(path), await readFile(full)))
      if (files.length > MAX_ARCHIVE_FILES) throw new Error('Repository contains more than 20,000 eligible files.')
    }
  }
  const rootInfo = await lstat(root)
  if (!rootInfo.isFile() && !rootInfo.isDirectory()) throw new Error('Choose a regular file or directory.')
  await walk(root, rootInfo.isDirectory() ? '' : basename(root))
  return files
}
