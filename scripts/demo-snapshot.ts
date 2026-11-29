import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PRODUCT_LABELS } from '../src/core/products'
import { scanFiles } from '../src/core/scan'
import type { Product } from '../src/core/types'
import { createEolClient } from '../src/infra/eol'
import { readLocalFiles } from '../src/cli/localFiles'

const now = () => new Date()
const client = createEolClient({ fetch, now, timeout: 12_000 })
const products = Object.keys(PRODUCT_LABELS) as Product[]
const calendars = await client.getAll(products)
if (calendars.offlineProducts.size) {
  throw new Error('Could not reach lifecycle calendars: ' + [...calendars.offlineProducts].join(', '))
}
const generatedAt = now().toISOString()
const files = await readLocalFiles('tests/fixtures/repo-ejemplo')
const report = scanFiles(files, {
  ...calendars, generatedAt, today: generatedAt.slice(0, 10),
  repo: { label: 'example / repo-ejemplo' },
})
await mkdir('src/demo', { recursive: true })
const json = (data: unknown) => JSON.stringify(data, null, 2) + '\n'
await writeFile(join('src/demo', 'eol-snapshot.json'), json({ fetchedAt: calendars.dataFetchedAt, data: Object.fromEntries(Object.entries(calendars.data).sort(([a], [b]) => a.localeCompare(b))) }))
await writeFile(join('src/demo', 'demo-report.json'), json(report))
console.log('Saved the example edition with ' + report.obituaries.length + ' obituaries (' + report.today + ').')
