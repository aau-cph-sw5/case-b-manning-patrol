import { afterEach, describe, expect, it, vi } from 'vitest'

import { postAdjustment, type AdjustmentEventCreate } from './adjustmentApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const VALID_CREATE: AdjustmentEventCreate = {
  android_id: '880e8400-e29b-41d4-a716-446655440001',
  corrected_fact: {
    fact_type: 'connect',
    beacon_id: '550e8400-e29b-41d4-a716-446655440000',
    occurred_at: '2026-09-21T10:05:00+00:00',
  },
  reason: 'Beacon never fired on arrival; steward confirms platform patrol.',
  author: '880e8400-e29b-41d4-a716-446655440003',
  target_event_id: null,
}

describe('postAdjustment', () => {
  it('posts the adjustment to /api/v2/adjustment and returns the stored event', async () => {
    const stored = {
      ...VALID_CREATE,
      adjustment_id: '990e8400-e29b-41d4-a716-446655440004',
      server_timestamp: '2026-10-06T12:30:00+00:00',
      source: 'API',
    }
    const fetchMock = stubFetch(
      new Response(JSON.stringify(stored), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(postAdjustment(VALID_CREATE)).resolves.toEqual(stored)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v2/adjustment')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual(VALID_CREATE)
  })

  it("throws the backend's message on a 400 validation error", async () => {
    stubFetch(
      new Response(
        JSON.stringify({ code: 'invalid_corrected_fact', message: 'connect requires a beacon_id' }),
        { status: 400 },
      ),
    )

    await expect(postAdjustment(VALID_CREATE)).rejects.toThrow('connect requires a beacon_id')
  })

  it('falls back to the detail field when the body has no message', async () => {
    stubFetch(new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 }))

    await expect(postAdjustment(VALID_CREATE)).rejects.toThrow('Not found')
  })

  it('falls back to the status when the body is not JSON', async () => {
    stubFetch(new Response('oops', { status: 500 }))

    await expect(postAdjustment(VALID_CREATE)).rejects.toThrow('Could not save the adjustment (500)')
  })
})
