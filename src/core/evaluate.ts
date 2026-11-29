import { findModel } from './models'
import { eolUrl, normalizeCycle, productLabel } from './products'
import type { Artifact, Cycle, LifecycleData, Obituary, Status } from './types'

export const severity: Record<Status, number> = { dead: 0, critical: 1, endangered: 2, unknown: 3, alive: 4 }
const compareCycle = new Intl.Collator('en', { numeric: true })
const family = (cycle: string) => /^[a-z]+/i.exec(cycle)?.[0]?.toLowerCase()
export const daysBetween = (end: string, start: string) =>
  Math.floor((Date.parse(end) - Date.parse(start)) / 86_400_000)

function target(artifact: Artifact, cycles: Cycle[], today: string): string | null {
  return cycles.filter((row) => row.releaseDate && row.releaseDate <= today
    && (row.eol === false || (typeof row.eol === 'string' && row.eol > today))
    && (artifact.product !== 'aws-lambda' || family(artifact.cycle) === family(row.cycle)))
    .sort((a, b) => b.releaseDate!.localeCompare(a.releaseDate!) || compareCycle.compare(b.cycle, a.cycle))[0]?.cycle ?? null
}

function statusFor(eol: Cycle['eol'] | undefined, days: number | null): Status {
  if (eol === true) return 'dead'
  if (eol === false) return 'alive'
  if (days === null || !Number.isFinite(days)) return 'unknown'
  if (days < 0) return 'dead'
  if (days <= 90) return 'critical'
  if (days <= 365) return 'endangered'
  return 'alive'
}

export function evaluateArtifacts(artifacts: Artifact[], data: LifecycleData, today: string): Obituary[] {
  return artifacts.map((artifact): Obituary => {
    const { product, cycle, kind, raw, usages } = artifact
    const model = product === 'ai-model' ? findModel(cycle) : undefined
    const rows = product === 'ai-model' ? [] : data[product] ?? []
    const row = rows.find((entry) => entry.cycle === cycle)
      ?? rows.find((entry) => normalizeCycle(entry.cycle) === normalizeCycle(cycle))
    const end = model?.eol ?? row?.eol
    const eol = typeof end === 'string' && Number.isFinite(Date.parse(end)) ? end : null
    const daysLeft = eol ? daysBetween(eol, today) : null
    const status = statusFor(end, daysLeft)
    return {
      product, cycle, kind, raw, usages, label: productLabel(product, cycle), status, eol, daysLeft,
      releaseDate: row?.releaseDate ?? null,
      supportDate: typeof row?.support === 'string' ? row.support : null,
      latestAliveCycle: status === 'unknown' ? null : target(artifact, rows, today),
      sourceUrl: model?.source ?? (rows.length ? eolUrl(product) : null),
      ...(status === 'unknown' && {
        reason: model || row ? 'no-date' : rows.length ? 'unknown-cycle' : 'no-data',
      }),
    }
  }).sort((a, b) => severity[a.status] - severity[b.status]
    || (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity)
    || compareCycle.compare(b.cycle, a.cycle)
    || a.product.localeCompare(b.product))
}
