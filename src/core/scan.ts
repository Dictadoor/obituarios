import { evaluateArtifacts } from './evaluate'
import { extractArtifacts, extractFromFile } from './extract'
import { buildReport } from './report'
import type { LifecycleData, ReportMeta, SourceFile } from './types'

interface EvaluationOptions { data: LifecycleData; today: string }
type ScanOptions = Omit<ReportMeta, 'generatedAt'> & {
  data: LifecycleData
  generatedAt?: string
  offlineProducts?: ReadonlySet<string>
}

export function scanFiles(files: SourceFile[], options: ScanOptions) {
  const { data, offlineProducts, generatedAt, ...meta } = options
  const obituaries = evaluateArtifacts(extractArtifacts(files), data, meta.today).map((item) =>
    item.reason === 'no-data' && offlineProducts?.has(item.product) ? { ...item, reason: 'offline' as const } : item,
  )
  return buildReport(obituaries, { ...meta, generatedAt: generatedAt ?? meta.today + 'T00:00:00.000Z' })
}

export function checkText(text: string, filename: string, { data, today }: EvaluationOptions) {
  const artifacts = extractFromFile({ path: filename, content: text })
  return { artifacts, obituaries: evaluateArtifacts(artifacts, data, today) }
}
