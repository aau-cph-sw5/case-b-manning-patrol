import { afterEach, describe, expect, it, vi } from 'vitest'

import { getBeacons } from './beaconsApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('getBeacons', () => {
  it('returns the beacon list from the backend', async () => {
    const body = {
      beacons: [
        { beacon_id: '660e8400-e29b-41d4-a716-446655440001', label: 'Vestamager (platform)' },
        { beacon_id: '660e8400-e29b-41d4-a716-446655440101', label: 'train-1' },
      ],
    }
    const fetchMock = stubFetch(new Response(JSON.stringify(body), { status: 200 }))

    await expect(getBeacons()).resolves.toEqual(body.beacons)
    expect(fetchMock).toHaveBeenCalledWith('/api/v2/beacons', expect.anything())
  })

  it("throws the backend's error message", async () => {
    stubFetch(new Response(JSON.stringify({ detail: 'Forbidden' }), { status: 403 }))

    await expect(getBeacons()).rejects.toThrow('Forbidden')
  })

  it('falls back to the status when the body is not JSON', async () => {
    stubFetch(new Response('oops', { status: 500 }))

    await expect(getBeacons()).rejects.toThrow('Could not fetch the beacon list (500)')
  })
})
