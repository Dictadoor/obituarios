import { useId, type CSSProperties } from 'react'
import { daysBetween } from '../core/evaluate'
import { productLabel } from '../core/products'
import type { Obituary, Report, Usage } from '../core/types'
import { countdown, type DateText, type Language, type Translate } from './i18n'

function fileLink(repo: Report['repo'], usage: Usage) {
  if (!(repo.owner && repo.name)) return null
  const path = usage.file.split('/').map(encodeURIComponent).join('/')
  return 'https://github.com/' + encodeURIComponent(repo.owner) + '/' + encodeURIComponent(repo.name)
    + '/blob/' + encodeURIComponent(repo.ref ?? 'HEAD') + '/' + path + '#L' + usage.line
}

export function ObituaryCard({ item, report, index, t, lang, date }: {
  item: Obituary
  report: Report
  index: number
  t: Translate
  lang: Language
  date: DateText
}) {
  const id = useId()
  const length = item.eol && item.releaseDate ? daysBetween(item.eol, item.releaseDate) : 0
  const lifetime = length > 0 && item.daysLeft !== null
    ? Math.round(Math.max(0, Math.min(1, (length - item.daysLeft) / length)) * 100)
    : null
  return <article className={'card paper ' + item.status} aria-labelledby={id} style={{ '--reveal-delay': Math.min(index, 10) * 22 + 'ms' } as CSSProperties}>
    <div className="card-heading">
      <span className="dagger" aria-hidden="true">†</span>
      <h2 id={id}>{item.label}</h2>
      <span className="badge">{t(item.status)}</span>
    </div>
    <p className="death">
      {item.eol && item.daysLeft !== null
        ? <>{t(item.status === 'dead' ? 'died' : 'dies')} <time dateTime={item.eol}>{date(item.eol)}</time><span aria-hidden="true"> · </span>{countdown(item.daysLeft, t, lang)}</>
        : t(item.status === 'alive' ? 'dateUnannounced' : 'dateUnknown')}
    </p>
    <div className="tombstone" aria-hidden={lifetime === null ? true : undefined} role={lifetime === null ? undefined : 'meter'} aria-label={lifetime === null ? undefined : t('lifespan')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={lifetime ?? undefined}>
      <span style={{ '--lifetime': (lifetime ?? 0) + '%' } as CSSProperties} />
    </div>
    {item.usages.length > 0 && <div className="usage">
      <p>{t('places')} · {item.usages.length}</p>
      <ul>{item.usages.map((usage, i) => {
        const link = fileLink(report.repo, usage)
        const text = <code>{usage.file}:{usage.line}</code>
        return <li key={i}>{link ? <a href={link}>{text}</a> : text}</li>
      })}</ul>
    </div>}
    <footer className="card-foot">
      {item.latestAliveCycle && item.latestAliveCycle !== item.cycle && <span>{t('upgrade')} <strong>{productLabel(item.product, item.latestAliveCycle)}</strong></span>}
      {item.sourceUrl && <a href={item.sourceUrl}>{t('source')} <span aria-hidden="true">↗</span></a>}
    </footer>
  </article>
}
