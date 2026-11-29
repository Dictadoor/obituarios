import { isExcluded, normalizePath } from '../core/exclude'
import type { SourceFile } from '../core/types'
import { decodeFile, GithubError, MAX_ARCHIVE_BYTES, MAX_ARCHIVE_FILES, unzipToFiles } from './github'

export async function readZipFile(file: File): Promise<SourceFile[]> {
  if (file.size > MAX_ARCHIVE_BYTES) throw new GithubError('too-large')
  const data = await file.arrayBuffer()
  const rootFiles = unzipToFiles(data, false)
  const root = rootFiles[0]?.path.split('/')[0]
  if (root && rootFiles.every(({ path }) => path.startsWith(root + '/'))) {
    return rootFiles.map((entry) => ({ ...entry, path: entry.path.slice(root.length + 1) }))
  }
  return rootFiles
}

export async function readFolder(files: FileList): Promise<SourceFile[]> {
  const candidates = Array.from(files).flatMap((file) => {
    const raw = normalizePath(file.webkitRelativePath || file.name)
    const path = raw.slice(raw.indexOf('/') + 1)
    return isExcluded(path, file.size, new Uint8Array(0)) ? [] : [{ file, path }]
  })
  if (candidates.length > MAX_ARCHIVE_FILES || candidates.reduce((total, { file }) => total + file.size, 0) > 120_000_000) {
    throw new GithubError('too-large')
  }
  const output: SourceFile[] = []
  for (const { file, path } of candidates) output.push(...decodeFile(path, new Uint8Array(await file.arrayBuffer())))
  return output
}
