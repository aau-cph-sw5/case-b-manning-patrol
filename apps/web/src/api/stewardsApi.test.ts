import { afterEach, describe, expect, it, vi } from 'vitest'

import { getStewards } from './stewardsApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('getStewards', () => {
  it('returns the steward list from the backend', async () => {
    const body = {
      stewards: [
        { android_id: '880e8400-e29b-41d4-a716-446655440001', label: 'android-1' },
        { android_id: '880e8400-e29b-41d4-a716-446655440002', label: 'android-2' },
      ],
    }
    const fetchMock = stubFetch(new Response(JSON.stringify(body), { status: 200 }))

    await expect(getStewards()).resolves.toEqual(body.stewards)
    expect(fetchMock).toHaveBeenCalledWith('/api/v2/stewards', expect.anything())
  })

  it("throws the backend's error message", async () => {
    stubFetch(new Response(JSON.stringify({ detail: 'Forbidden' }), { status: 403 }))

    await expect(getStewards()).rejects.toThrow('Forbidden')
  })

  it('falls back to the status when the body is not JSON', async () => {
    stubFetch(new Response('oops', { status: 500 }))

    await expect(getStewards()).rejects.toThrow('Could not fetch the steward list (500)')
  })
})
