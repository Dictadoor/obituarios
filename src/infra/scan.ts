import { extractArtifacts } from '../core/extract'
import { scanFiles } from '../core/scan'
import type { Report, SourceFile } from '../core/types'
import type { createEolClient } from './eol'

export async function scanWithClient(
  files: SourceFile[],
  repo: Report['repo'],
  today: string,
  client: ReturnType<typeof createEolClient>,
  onProgress?: (completed: number, total: number) => void,
): Promise<Report> {
  const products = extractArtifacts(files).map((artifact) => artifact.product)
  const data = await client.getAll(products, onProgress)
  return scanFiles(files, { ...data, repo, today })
}
