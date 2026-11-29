import type { Report } from '../core/types'
import type { DateText, Language, Translate } from './i18n'

export function Masthead({ report, lang, setLang, t, date }: {
  report: Report
  lang: Language
  setLang: (lang: Language) => void
  t: Translate
  date: DateText
}) {
  return <header className="masthead">
    <div className="masthead-inner">
      <span className="candle candle-left" aria-hidden="true"><i /><b /></span>
      <span className="candle candle-right" aria-hidden="true"><i /><b /></span>
      <p className="publication">{t('publication')}</p>
      <div className="wordmark">OBITUARIOS</div>
      <p className="tagline">{t('tagline')}</p>
      <div className="edition">
        <time dateTime={report.today}>{date(report.today, 'edition')}</time>
        <span className="edition-source" title={report.dataFetchedAt ? date(report.dataFetchedAt, 'stamp') + ' UTC' : undefined}>
          <i aria-hidden="true" />{t(report.dataOrigin)}
        </span>
        <div className="language" role="group" aria-label={t('language')}>
          <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
          <button type="button" lang="es" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
        </div>
      </div>
    </div>
  </header>
}
