import { modelCycles } from '../core/models'
import type { Cycle, LifecycleData, Product, ReportMeta } from '../core/types'

export interface Snapshot { fetchedAt: string | null; data: LifecycleData }
export const cacheKey = (product: Product) => 'obituarios.eol.' + product
type Cache = { getItem(key: string): string | null; setItem(key: string, value: string): void }
type ProductResult = { cycles: Cycle[]; origin: ReportMeta['dataOrigin']; fetchedAt: string | null; offline?: boolean }

function cycleData(value: unknown): Cycle[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value.filter((row): row is Cycle => row && typeof row.cycle === 'string'
    && (typeof row.eol === 'boolean' || (typeof row.eol === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.eol))))
    .map(({ cycle, eol, releaseDate, support, lts, latest, link }) => ({
      cycle, eol,
      ...(typeof releaseDate === 'string' && { releaseDate }),
      ...((typeof support === 'string' || typeof support === 'boolean') && { support }),
      ...((typeof lts === 'string' || typeof lts === 'boolean') && { lts }),
      ...(typeof latest === 'string' && { latest }),
      ...(typeof link === 'string' && { link }),
    }))
}

export function createEolClient(options: {
  fetch: typeof fetch
  storage?: Cache
  now: () => Date
  snapshot?: Snapshot
  timeout?: number
}) {
  const memory = new Map<string, string>()
  const requests = new Map<Product, Promise<ProductResult>>()
  const { fetch, storage, now, snapshot, timeout = 4_000 } = options
  const fallback = (product: Product) => ({ cycles: snapshot?.data[product] ?? [], origin: 'snapshot' as const, fetchedAt: snapshot?.fetchedAt ?? null, offline: true })

  async function load(product: Product): Promise<ProductResult> {
    if (product === 'ai-model') return { cycles: modelCycles(), origin: 'live', fetchedAt: null }
    const key = cacheKey(product)
    let cached = memory.get(key)
    try { cached ??= storage?.getItem(key) ?? undefined } catch { /* Cache is optional. */ }
    if (cached) {
      try {
        const entry = JSON.parse(cached) as { cycles: unknown; fetchedAt: string }
        const age = now().getTime() - Date.parse(entry.fetchedAt)
        const cycles = cycleData(entry.cycles)
        if (cycles && age >= 0 && age < 86_400_000) return { cycles, fetchedAt: entry.fetchedAt, origin: 'cache' }
      } catch { /* Ignore invalid cache entries. */ }
    }

    try {
      const response = await fetch('https://endoflife.date/api/' + encodeURIComponent(product) + '.json', { signal: AbortSignal.timeout(timeout) })
      const fetchedAt = now().toISOString()
      if (response.status === 404) return { cycles: [], origin: 'live', fetchedAt }
      if (!response.ok) return fallback(product)
      const cycles = cycleData(await response.json())
      if (!cycles) return fallback(product)
      const serialized = JSON.stringify({ cycles, fetchedAt })
      memory.set(key, serialized)
      try { storage?.setItem(key, serialized) } catch { /* Keep the in-memory result. */ }
      return { cycles, fetchedAt, origin: 'live' }
    } catch {
      return fallback(product)
    }
  }

  function getProduct(product: Product) {
    const active = requests.get(product)
    if (active) return active
    const request = load(product).finally(() => requests.delete(product))
    requests.set(product, request)
    return request
  }

  async function getAll(products: Iterable<Product>, onProgress?: (completed: number, total: number) => void) {
    const list = [...new Set(products)].filter((product) => product !== 'ai-model')
    const data: LifecycleData = {}
    const origins = new Set<ReportMeta['dataOrigin']>()
    const offlineProducts = new Set<Product>()
    let dataFetchedAt: string | null = null
    let completed = 0
    await Promise.all(list.map(async (product) => {
      const result = await getProduct(product)
      data[product] = result.cycles
      origins.add(result.origin)
      if (result.offline && !result.cycles.length) offlineProducts.add(product)
      if (result.fetchedAt && (!dataFetchedAt || result.fetchedAt < dataFetchedAt)) dataFetchedAt = result.fetchedAt
      onProgress?.(++completed, list.length)
    }))
    const dataOrigin: ReportMeta['dataOrigin'] = origins.has('snapshot') ? 'snapshot' : origins.has('live') || !origins.size ? 'live' : 'cache'
    return { data, dataOrigin, dataFetchedAt, offlineProducts }
  }

  return { getProduct, getAll }
}
