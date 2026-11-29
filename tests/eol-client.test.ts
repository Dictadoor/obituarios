import { describe, expect, it, vi } from 'vitest'
import { createEolClient } from '../src/infra/eol'

describe('EOL client', () => {
  it('uses live data, a persisted cache within 24 hours, and the snapshot when offline', async () => {
    let date = new Date('2026-11-29T12:00:00Z')
    const now = () => date
    const cache = new Map<string, string>()
    const storage = {
      getItem: (key: string) => cache.get(key) ?? null,
      setItem: (key: string, value: string) => { cache.set(key, value) },
    }
    const cycles = [{ cycle: '22', eol: '2027-04-30' }]
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json(cycles))
      .mockRejectedValue(new Error('offline'))
    const snapshot = { fetchedAt: '2026-11-28T00:00:00Z', data: { nodejs: [{ cycle: '20', eol: false }] } }
    const options = { fetch, storage, now, snapshot }
    expect(await createEolClient(options).getProduct('nodejs')).toMatchObject({ origin: 'live', cycles })
    date = new Date('2026-11-30T11:59:59Z')
    expect(await createEolClient(options).getProduct('nodejs')).toMatchObject({ origin: 'cache', cycles })
    expect(fetch).toHaveBeenCalledTimes(1)
    date = new Date('2026-11-30T12:00:00Z')
    expect(await createEolClient(options).getProduct('nodejs'))
      .toMatchObject({ origin: 'snapshot', cycles: snapshot.data.nodejs, fetchedAt: snapshot.fetchedAt })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('distinguishes a product the API does not track from an offline product', async () => {
    const client = createEolClient({
      fetch: vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(new Response(null, { status: 404 })).mockRejectedValue(new Error()),
      now: () => new Date('2026-11-29'),
    })
    const { data, offlineProducts } = await client.getAll(['nodejs', 'python', 'ai-model'])
    expect(data).toEqual({ nodejs: [], python: [] })
    expect([...offlineProducts]).toEqual(['python'])
  })
})
