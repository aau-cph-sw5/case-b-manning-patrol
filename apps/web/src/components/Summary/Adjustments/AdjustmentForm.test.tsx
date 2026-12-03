// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { postAdjustment } from '@/api/adjustmentApi'
import { getBeacons } from '@/api/beaconsApi'
import { getStewards } from '@/api/stewardsApi'

import AdjustmentForm from './AdjustmentForm'

vi.mock('@/api/adjustmentApi', () => ({
  postAdjustment: vi.fn(),
}))

vi.mock('@/api/beaconsApi', () => ({
  getBeacons: vi.fn(),
}))

vi.mock('@/api/stewardsApi', () => ({
  getStewards: vi.fn(),
}))

const postAdjustmentMock = vi.mocked(postAdjustment)
const getBeaconsMock = vi.mocked(getBeacons)
const getStewardsMock = vi.mocked(getStewards)

const ANDROID_ID = '880e8400-e29b-41d4-a716-446655440001'
const BEACON_ID = '660e8400-e29b-41d4-a716-446655440001'

const STEWARDS = [
  { android_id: ANDROID_ID, label: 'android-1' },
  { android_id: '880e8400-e29b-41d4-a716-446655440002', label: 'android-2' },
]

const BEACONS = [
  { beacon_id: BEACON_ID, label: 'Vestamager (platform)' },
  { beacon_id: '660e8400-e29b-41d4-a716-446655440101', label: 'train-1' },
]

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

beforeEach(() => {
  getStewardsMock.mockResolvedValue(STEWARDS)
  getBeaconsMock.mockResolvedValue(BEACONS)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

async function renderAndPickSteward() {
  render(<AdjustmentForm />)
  await waitFor(() =>
    expect((screen.getByLabelText('Steward') as HTMLButtonElement).disabled).toBe(false),
  )
  fireEvent.click(screen.getByLabelText('Steward'))
  fireEvent.click(await screen.findByRole('option', { name: 'android-1' }))
}

async function fillValidForm() {
  await waitFor(() =>
    expect((screen.getByLabelText('Beacon') as HTMLButtonElement).disabled).toBe(false),
  )
  fireEvent.click(screen.getByLabelText('Beacon'))
  fireEvent.click(
    await screen.findByRole('option', {
      name: 'Vestamager (platform)',
    }),
  )
  fireEvent.change(screen.getByLabelText('Tidspunkt for hændelsen'), {
    target: { value: '10:05' },
  })
  fireEvent.change(screen.getByLabelText('Begrundelse'), {
    target: { value: 'Beacon udløste ikke ved ankomst.' },
  })
}

function expectedToday(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

describe('AdjustmentForm', () => {
  it('loads the stewards into the dropdown', async () => {
    render(<AdjustmentForm />)
    await waitFor(() =>
      expect((screen.getByLabelText('Steward') as HTMLButtonElement).disabled).toBe(false),
    )

    fireEvent.click(screen.getByLabelText('Steward'))

    expect(await screen.findByRole('option', { name: 'android-1' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'android-2' })).toBeTruthy()
  })

  it('shows an error when the steward list cannot be loaded', async () => {
    getStewardsMock.mockRejectedValue(new Error('Kunne ikke hente stewards.'))
    render(<AdjustmentForm />)

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      expect.stringContaining('Kunne ikke hente stewards.'),
    )
  })

  it('pre-fills the occurrence date with today and requires a time', async () => {
    render(<AdjustmentForm />)

    const dateInput = screen.getByLabelText('Dato for hændelsen') as HTMLInputElement
    expect(dateInput.value).toBe(expectedToday())

    await waitFor(() =>
      expect((screen.getByLabelText('Steward') as HTMLButtonElement).disabled).toBe(false),
    )
    fireEvent.click(screen.getByLabelText('Steward'))
    fireEvent.click(await screen.findByRole('option', { name: 'android-1' }))
    await fillValidForm()
    fireEvent.change(screen.getByLabelText('Tidspunkt for hændelsen'), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    expect(await screen.findByText('Angiv et tidspunkt for hændelsen.')).toBeTruthy()
    expect(postAdjustmentMock).not.toHaveBeenCalled()
  })

  it('uses the chosen date and time for occurred_at', async () => {
    postAdjustmentMock.mockResolvedValue({
      adjustment_id: '990e8400-e29b-41d4-a716-446655440004',
      server_timestamp: '2026-10-06T12:30:00+00:00',
      source: 'API',
      android_id: ANDROID_ID,
      corrected_fact: {
        fact_type: 'connect',
        beacon_id: BEACON_ID,
        occurred_at: '2026-09-21T08:05:00+00:00',
      },
      reason: 'Begrundelse',
      author: '880e8400-e29b-41d4-a716-446655440003',
      target_event_id: null,
    })
    await renderAndPickSteward()
    await fillValidForm()
    fireEvent.change(screen.getByLabelText('Dato for hændelsen'), {
      target: { value: '2026-09-21' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    await waitFor(() => expect(postAdjustmentMock).toHaveBeenCalledOnce())
    const payload = postAdjustmentMock.mock.calls[0][0]
    expect(payload.corrected_fact.occurred_at).toMatch(
      /^2026-09-21T\d{2}:05:00\+00:00$/,
    )
  })

  it('requires a steward to be selected and does not submit an empty form', async () => {
    render(<AdjustmentForm />)

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    expect(await screen.findByText('Vælg en steward.')).toBeTruthy()
    expect(postAdjustmentMock).not.toHaveBeenCalled()
  })

  it('loads the beacons with human-facing labels into the dropdown', async () => {
    render(<AdjustmentForm />)
    await waitFor(() =>
      expect((screen.getByLabelText('Beacon') as HTMLButtonElement).disabled).toBe(false),
    )

    fireEvent.click(screen.getByLabelText('Beacon'))

    expect(
      await screen.findByRole('option', { name: 'Vestamager (platform)' }),
    ).toBeTruthy()
    expect(screen.getByRole('option', { name: /train-1/ })).toBeTruthy()
  })

  it('requires a beacon to be selected for connect facts', async () => {
    await renderAndPickSteward()
    fireEvent.change(screen.getByLabelText('Tidspunkt for hændelsen'), {
      target: { value: '10:05' },
    })
    fireEvent.change(screen.getByLabelText('Begrundelse'), {
      target: { value: 'Beacon udløste ikke ved ankomst.' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    expect(await screen.findByText('Vælg et beacon.')).toBeTruthy()
    expect(postAdjustmentMock).not.toHaveBeenCalled()
  })

  it('hides the beacon field for shift_start and posts beacon_id as null', async () => {
    postAdjustmentMock.mockResolvedValue({
      adjustment_id: '990e8400-e29b-41d4-a716-446655440004',
      server_timestamp: '2026-10-06T12:30:00+00:00',
      source: 'API',
      android_id: ANDROID_ID,
      corrected_fact: {
        fact_type: 'shift_start',
        beacon_id: null,
        occurred_at: '2026-09-21T08:05:00+00:00',
      },
      reason: 'Begrundelse',
      author: '880e8400-e29b-41d4-a716-446655440003',
      target_event_id: null,
    })
    await renderAndPickSteward()
    await fillValidForm()
    fireEvent.click(screen.getByLabelText('Korrigeret hændelse'))
    fireEvent.click(await screen.findByRole('option', { name: 'Vagt start' }))
    expect(screen.queryByLabelText('Beacon')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    await waitFor(() => expect(postAdjustmentMock).toHaveBeenCalledOnce())
    const payload = postAdjustmentMock.mock.calls[0][0]
    expect(payload.android_id).toBe(ANDROID_ID)
    expect(payload.corrected_fact).toEqual({
      fact_type: 'shift_start',
      beacon_id: null,
      occurred_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00$/),
    })
    expect(payload.reason).toBe('Beacon udløste ikke ved ankomst.')
    expect(payload.author).toMatch(UUID_RE)
    expect(payload.target_event_id).toBeNull()
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('990e8400-e29b-41d4-a716-446655440004')
  })

  it('posts a connect adjustment with beacon and optional target event', async () => {
    postAdjustmentMock.mockResolvedValue({
      adjustment_id: '990e8400-e29b-41d4-a716-446655440004',
      server_timestamp: '2026-10-06T12:30:00+00:00',
      source: 'API',
      android_id: ANDROID_ID,
      corrected_fact: {
        fact_type: 'connect',
        beacon_id: BEACON_ID,
        occurred_at: '2026-09-21T08:05:00+00:00',
      },
      reason: 'Beacon udløste ikke ved ankomst.',
      author: '880e8400-e29b-41d4-a716-446655440003',
      target_event_id: '770e8400-e29b-41d4-a716-446655440002',
    })
    await renderAndPickSteward()
    await fillValidForm()
    fireEvent.change(screen.getByLabelText('Målhændelse (valgfri, target_event_id)'), {
      target: { value: '770e8400-e29b-41d4-a716-446655440002' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    await waitFor(() => expect(postAdjustmentMock).toHaveBeenCalledOnce())
    const payload = postAdjustmentMock.mock.calls[0][0]
    expect(payload.corrected_fact.fact_type).toBe('connect')
    expect(payload.corrected_fact.beacon_id).toBe(BEACON_ID)
    expect(payload.target_event_id).toBe('770e8400-e29b-41d4-a716-446655440002')
  })

  it('shows the server error when the post fails', async () => {
    postAdjustmentMock.mockRejectedValue(new Error('connect requires a beacon_id'))
    await renderAndPickSteward()
    await fillValidForm()

    fireEvent.click(screen.getByRole('button', { name: 'Gem justering' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('connect requires a beacon_id')
  })
})
