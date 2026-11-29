import type { Obituary, Report, ReportMeta, Summary } from './types'

export function summarize(obituaries: Obituary[]): Summary {
  const result: Summary = { dead: 0, critical: 0, endangered: 0, alive: 0, unknown: 0 }
  for (const obituary of obituaries) result[obituary.status]++
  return result
}

export function makeHeadline(summary: Summary, obituaries: Obituary[]): Report['headline'] {
  const { dead, critical, endangered, alive, unknown } = summary
  let title = 'Everything is alive — for now'
  let subtitle = ''
  if (dead) {
    title = dead === 1 ? '1 thing is already dead' : dead + ' things are already dead'
    subtitle = obituaries.find((item) => item.status === 'dead')?.label ?? ''
    if (dead > 1) subtitle += ' and ' + (dead - 1) + ' more'
  } else if (critical) title = critical + (critical === 1 ? ' dies' : ' die') + ' within 90 days'
  else if (endangered) title = endangered + (endangered === 1 ? ' dies' : ' die') + ' within a year'
  else if (!alive) title = 'Nothing here has a death date'
  if (unknown) subtitle = [subtitle, unknown + ' unknown'].filter(Boolean).join(' · ')
  return { title, subtitle }
}

export function buildReport(obituaries: Obituary[], meta: ReportMeta): Report {
  const summary = summarize(obituaries)
  return { ...meta, obituaries, summary, headline: makeHeadline(summary, obituaries) }
}

export function formatDaysLeft(daysLeft: number | null): string {
  if (daysLeft === null) return 'date unknown'
  if (daysLeft === 0) return 'today'
  return daysLeft < 0 ? Math.abs(daysLeft) + ' days ago' : 'in ' + daysLeft + ' days'
}
