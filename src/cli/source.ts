import { basename, resolve } from 'node:path'
import type { Report, SourceFile } from '../core/types'
import { downloadZipball, normalizeGithubUrl, unzipToFiles } from '../infra/github'
import { readLocalFiles } from './localFiles'

export async function loadSource(source: string, token?: string): Promise<{ files: SourceFile[]; repo: Report['repo'] }> {
  const github = normalizeGithubUrl(source)
  if (github) {
    const buffer = await downloadZipball({ ...github, token, signal: AbortSignal.timeout(30_000) })
    return {
      files: unzipToFiles(buffer, true, github.subdir),
      repo: { owner: github.owner, name: github.repo, ref: github.ref, subdir: github.subdir, label: github.owner + '/' + github.repo },
    }
  }
  if (/^https?:\/\//i.test(source)) throw new Error('Enter a GitHub repository URL.')
  return { files: await readLocalFiles(source), repo: { label: basename(resolve(source)) } }
}
