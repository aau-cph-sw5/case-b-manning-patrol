// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'

vi.mock('../hooks/useDashboardStream', () => ({
  useDashboardStream: () => ({ dashboard: null, isLoading: false, error: null, lastUpdated: null }),
}))
vi.mock('../hooks/useTrainStream', () => ({ useTrainStream: () => ({ trainsUpdate: null }) }))
vi.mock('../api/configApi', () => ({
  getAtRiskThreshold: () => Promise.resolve({ at_risk_threshold_minutes: 10 }),
  setAtRiskThreshold: vi.fn(),
}))
vi.mock('../api/atRiskCountApi', () => ({
  getAtRiskCount: () => Promise.resolve({ episodes: 0 }),
}))

const shift = { start: '2026-11-02T23:00:00Z', end: '2026-11-03T22:59:00Z' }
const figures = { manning_percent: 70, m1m2_manning_percent: 80, m3m4_manning_percent: null }

afterEach(() => {
  cleanup()
  window.history.replaceState({}, '', '/')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function openPage(path: string) {
  window.history.replaceState({}, '', path)
  return render(<App />)
}

function openReport() {
  vi.stubEnv('VITE_ROLE', 'operations_administrator')
  return openPage('/compliance-report')
}

function selectDate(value = '2026-11-03') {
  fireEvent.change(screen.getByLabelText('Vagtens lokale startdato'), { target: { value } })
}

it.each([undefined, 'controlRoomOperator', 'it_administrator'])('denies access for %s', async (role) => {
  vi.stubEnv('VITE_ROLE', role)
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)

  const dashboard = openPage('/')
  await screen.findByText('I risiko denne vagt (0)')
  expect(screen.queryByRole('link', { name: 'Compliance rapport' })).toBeNull()
  dashboard.unmount()

  const summary = openPage('/summary')
  expect(screen.queryByRole('link', { name: 'Compliance rapport' })).toBeNull()
  summary.unmount()

  openPage('/compliance-report')
  expect(screen.getByRole('alert').textContent).toBe('Du skal være driftsadministrator for at se rapporten.')
  expect(screen.queryByLabelText('Vagtens lokale startdato')).toBeNull()
  expect(fetchMock).not.toHaveBeenCalled()
})

it('links the dashboard and shift summary to the standalone report for administrators', async () => {
  vi.stubEnv('VITE_ROLE', 'operations_administrator')

  const dashboard = openPage('/')
  await screen.findByText('I risiko denne vagt (0)')
  expect(screen.getByRole('link', { name: 'Compliance rapport' }).getAttribute('href')).toBe('/compliance-report')
  dashboard.unmount()

  const summary = openPage('/summary')
  const reportPath = screen.getByRole('link', { name: 'Compliance rapport' }).getAttribute('href')
  expect(reportPath).toBe('/compliance-report')
  summary.unmount()

  openPage(reportPath!)
  expect(screen.getByRole('heading', { name: 'Compliance rapport', level: 1 })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/')
  expect(screen.getByRole('link', { name: 'Opsummering' }).getAttribute('href')).toBe('/summary')
})

it('sends the selected local date unchanged and refreshes a partial report', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ shift, ...figures, as_of: '2026-11-03T10:00:00Z' }))
    .mockResolvedValueOnce(Response.json({ shift, ...figures, as_of: shift.end, manning_percent: 75 }))
  vi.stubGlobal('fetch', fetchMock)
  openReport()
  selectDate()

  const partialNotice = await screen.findByText(/Tallene dækker kun en del af vagten/)
  expect(partialNotice.querySelector('time')?.textContent).toMatch(/11\.00/)
  expect(screen.getByText(/3\. nov\. 2026, 00\.00/).getAttribute('datetime')).toBe(shift.start)
  expect(screen.getByText(/3\. nov\. 2026, 23\.59/).getAttribute('datetime')).toBe(shift.end)
  expect(screen.getByText(/70\s*%/)).toBeTruthy()
  expect(screen.getByText('Ingen køretid')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Hent igen' }))
  expect(await screen.findByText(/75\s*%/)).toBeTruthy()
  expect(screen.queryByText(/Tallene dækker kun en del af vagten/)).toBeNull()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  for (const [url, request] of fetchMock.mock.calls) {
    expect(url).toBe('/api/v2/report_data?date=2026-11-03')
    expect(request.headers.get('Authorization')).toBe('Bearer operations_administrator')
    expect(request.cache).toBe('no-store')
  }
})

it('ignores a delayed response for the previous date', async () => {
  let finishFirstRequest!: (response: Response) => void
  const firstResponse = new Promise<Response>((resolve) => {
    finishFirstRequest = resolve
  })
  const fetchMock = vi.fn()
    .mockReturnValueOnce(firstResponse)
    .mockResolvedValueOnce(Response.json({ shift, ...figures, as_of: shift.end, manning_percent: 75 }))
  vi.stubGlobal('fetch', fetchMock)
  openReport()
  selectDate('2026-11-02')
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  expect(screen.getByRole('status').textContent).toContain('Henter rapport')

  selectDate('2026-11-03')
  expect(await screen.findByText(/75\s*%/)).toBeTruthy()
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
  expect(fetchMock.mock.calls[1][0]).toBe('/api/v2/report_data?date=2026-11-03')

  await act(async () => { finishFirstRequest(Response.json({ shift, ...figures, as_of: shift.end })) })
  expect(screen.getByText(/75\s*%/)).toBeTruthy()
  expect(screen.queryByText(/70\s*%/)).toBeNull()

  selectDate('')
  expect(screen.queryByRole('region', { name: 'Rapportoversigt' })).toBeNull()
})

it.each([
  [400, '{"code":"400","message":"The shift has not started yet."}', 'Der er ingen rapport tilgængelig for den valgte vagt.'],
  [400, '{"code":"400","message":"No station or train reference data is available"}', 'Der er ingen rapport tilgængelig for den valgte vagt.'],
  [401, null, 'Din adgang kunne ikke bekræftes.'],
  [403, null, 'Du har ikke adgang til rapporten.'],
  [429, null, 'Der er sendt for mange forespørgsler. Vent lidt, og prøv igen.'],
  [500, 'Invalid JSON', 'Serveren kunne ikke hente rapporten. Prøv igen senere.'],
  [200, 'Invalid JSON', 'Serveren returnerede en ugyldig rapport. Prøv igen senere.'],
])('shows the report error when the backend returns %d', async (status, body, message) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })))
  openReport()
  selectDate()
  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect(screen.queryByRole('region', { name: 'Rapportoversigt' })).toBeNull()
})

it('shows a Danish connection error when fetch fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  openReport()
  selectDate()
  expect((await screen.findByRole('alert')).textContent)
    .toBe('Der kunne ikke oprettes forbindelse til serveren. Prøv igen.')
})
