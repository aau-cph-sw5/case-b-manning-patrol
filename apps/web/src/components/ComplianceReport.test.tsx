// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
const runningTrain = { manned_ratio: 0.625, manned_time: 4500, running_time: 7200 }
const figures = {
  manning_percent: 70,
  m1m2_manning_percent: 80,
  m3m4_manning_percent: null,
  stations: [],
  trains: [],
}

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

function submitReport() {
  fireEvent.click(screen.getByRole('button', { name: 'Hent rapport' }))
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

it('waits for submission before fetching and refreshes a partial report', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ shift, ...figures, as_of: '2026-11-03T10:00:00Z' }))
    .mockResolvedValueOnce(Response.json({
      shift, ...figures, as_of: shift.end, manning_percent: 75,
      trains: [{ train_id: 't2', slug: 'train-2', line: ['M1'], ...runningTrain }],
    }))
  vi.stubGlobal('fetch', fetchMock)
  openReport()
  await act(async () => {
    selectDate('0020-11-03')
    selectDate()
  })
  expect(fetchMock).not.toHaveBeenCalled()
  submitReport()

  const partialNotice = await screen.findByText(/Tallene dækker kun en del af vagten/)
  expect(partialNotice.querySelector('time')?.textContent).toMatch(/11\.00/)
  expect(screen.getByText(/3\. nov\. 2026, 00\.00/).getAttribute('datetime')).toBe(shift.start)
  expect(screen.getByText(/3\. nov\. 2026, 23\.59/).getAttribute('datetime')).toBe(shift.end)
  expect(screen.getByText(/70\s*%/)).toBeTruthy()
  expect(screen.getByText('Ingen køretid')).toBeTruthy()
  expect(screen.getByText('Ingen togdata for vagten.')).toBeTruthy()
  expect(screen.getByText('Ingen patruljeområder i rapporten.')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Hent igen' }))
  expect(await screen.findByText(/75\s*%/)).toBeTruthy()
  expect(screen.queryByText(/Tallene dækker kun en del af vagten/)).toBeNull()
  const trainTable = within(screen.getByRole('table', { name: '4. Togdetaljer' }))
  expect(trainTable.getByRole('rowheader', { name: 'train-2' })).toBeTruthy()
  expect(trainTable.queryByRole('rowheader', { name: 'M3/M4' })).toBeNull()
  expect(screen.getByText('Ingen patruljeområder i rapporten.')).toBeTruthy()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  for (const [url, request] of fetchMock.mock.calls) {
    expect(url).toBe('/api/v2/report_data?date=2026-11-03')
    expect(request.headers.get('Authorization')).toBe('Bearer operations_administrator')
    expect(request.cache).toBe('no-store')
  }
})

it('shows train totals once per train and groups coverage areas by station', async () => {
  const trains = [
    { train_id: 't10', slug: 'train-10', line: ['M1', 'M2'], ...runningTrain },
    { train_id: 't2', slug: 'train-2', line: ['M1'], ...runningTrain },
    { train_id: 't3', slug: 'train-3', line: ['M3'], ...runningTrain },
    { train_id: 't4', slug: 'train-4', line: ['M1', 'M4'], ...runningTrain },
    { train_id: 't5', slug: 'train-5', line: [], manned_ratio: null, manned_time: 0, running_time: 0 },
  ]
  const stations = [
    { station_id: 'empty', name: 'Station uden områder', line: [], areas: [] },
    {
      station_id: 'unassigned', name: 'Station uden linje', line: [],
      areas: [{ area_id: 'p3', area_type: 'platform', coverage_status: 'compliant' }],
    },
    {
      station_id: 'test',
      name: 'Teststation',
      line: ['M1', 'M2'],
      areas: [
        { area_id: 'p1', area_type: 'platform', coverage_status: 'compliant' },
        { area_id: 'p2', area_type: 'platform', coverage_status: 'overdue' },
        { area_id: 'c1', area_type: 'concourse', coverage_status: 'compliant' },
      ],
    },
  ]
  const asOf = '2026-11-03T10:00:00Z'
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    Response.json({ ...figures, shift, as_of: asOf, trains, stations }),
  ))
  openReport()
  selectDate()
  submitReport()

  const trainTable = within(await screen.findByRole('table', { name: '4. Togdetaljer' }))
  const trainNames = trainTable.getAllByRole('rowheader', { name: /^train-/ })
  expect(trainNames.map((header) => header.textContent)).toEqual([
    'train-2', 'train-10', 'train-3', 'train-4', 'train-5',
  ])
  expect(trainTable.getByRole('rowheader', { name: 'M1/M2 og M3/M4' })).toBeTruthy()
  expect(trainTable.getByRole('rowheader', { name: 'Uden linjegruppe' })).toBeTruthy()
  expect(trainTable.getByRole('row', { name: /train-2 M1 1 t 15 min 0 sek 2 t 0 min 0 sek 62,5\s*%/ })).toBeTruthy()
  expect(trainTable.getByRole('row', { name: /train-5.*Ingen køretid/ })).toBeTruthy()

  const patrol = screen.getByRole('table', { name: '3. Stationspatruljering', description: /11\.00/ })
  const station = within(patrol).getByRole('rowheader', { name: 'Teststation' })
  expect(station.getAttribute('rowspan')).toBe('3')
  expect(within(patrol).getByRole('row', { name: 'Teststation M1, M2 Perron 1 Inden for fristen' })).toBeTruthy()
  expect(within(patrol).getByRole('row', { name: 'Perron 2 Overskredet' })).toBeTruthy()
  expect(within(patrol).getByRole('row', { name: 'Forhal Inden for fristen' })).toBeTruthy()
  expect(within(patrol).getByRole('row', { name: 'Station uden linje — Perron Inden for fristen' })).toBeTruthy()
  expect(within(patrol).queryByText('Station uden områder')).toBeNull()
})

it('prints the selected sections and keeps the full report on screen', async () => {
  const asOf = '2026-11-03T10:00:00Z'
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ shift, ...figures, as_of: asOf })))
  const print = vi.fn(() => {
    const included = screen.getAllByRole('region').filter((section) =>
      !section.hasAttribute('data-print-excluded'),
    )
    expect(included.map((section) => section.getAttribute('aria-labelledby'))).toEqual([
      'report-manning', 'report-calculation',
    ])
    expect(document.querySelector('.compliance-report-print-context')?.textContent).toContain('Delvis rapport')
  })
  vi.stubGlobal('print', print)
  openReport()
  selectDate()
  submitReport()

  const exportButton = await screen.findByRole('button', { name: 'Udskriv / gem som PDF' })
  const nativeDialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true })
  nativeDialog.showModal = () => { nativeDialog.open = true }
  nativeDialog.close = () => { nativeDialog.open = false }
  fireEvent.click(exportButton)

  const dialog = within(screen.getByRole('dialog', { name: 'Vælg afsnit til PDF' }))
  const checkboxes = dialog.getAllByRole<HTMLInputElement>('checkbox')
  expect(checkboxes).toHaveLength(6)
  expect(checkboxes.every(({ checked }) => checked)).toBe(true)
  for (const checkbox of checkboxes) fireEvent.click(checkbox)
  const confirm = dialog.getByRole<HTMLButtonElement>('button', { name: 'Fortsæt til udskrift' })
  expect(confirm.disabled).toBe(true)
  fireEvent.click(dialog.getByRole('button', { name: 'Annuller' }))
  expect(print).not.toHaveBeenCalled()

  fireEvent.click(exportButton)
  expect(checkboxes.every(({ checked }) => checked)).toBe(true)
  for (const checkbox of checkboxes) fireEvent.click(checkbox)
  fireEvent.click(dialog.getByRole('checkbox', { name: '2. Togbemanding' }))
  fireEvent.click(dialog.getByRole('checkbox', { name: '5. Beregningsgrundlag' }))
  fireEvent.click(confirm)

  expect(print).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getAllByRole('region')).toHaveLength(6)
})

it.each(['success', 'failure'])('ignores a delayed %s for the previous date', async (outcome) => {
  let finishFirstRequest!: () => void
  const firstResponse = new Promise<Response>((resolve, reject) => {
    finishFirstRequest = () => {
      if (outcome === 'failure') reject(new TypeError('Failed to fetch'))
      else resolve(Response.json({ shift, ...figures, as_of: shift.end }))
    }
  })
  const fetchMock = vi.fn()
    .mockReturnValueOnce(firstResponse)
    .mockResolvedValueOnce(Response.json({ shift, ...figures, as_of: shift.end, manning_percent: 75 }))
  vi.stubGlobal('fetch', fetchMock)
  openReport()
  selectDate('2026-11-02')
  submitReport()
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  expect(screen.getByRole('status').textContent).toContain('Henter rapport')

  selectDate('2026-11-03')
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
  submitReport()
  expect(await screen.findByText(/75\s*%/)).toBeTruthy()
  expect(fetchMock.mock.calls[1][0]).toBe('/api/v2/report_data?date=2026-11-03')

  await act(async () => { finishFirstRequest() })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText(/75\s*%/)).toBeTruthy()
  expect(screen.queryByText(/70\s*%/)).toBeNull()

  selectDate('')
  expect(screen.queryByRole('region', { name: '1. Rapportperiode' })).toBeNull()
})

it.each([
  [400, '{"code":"400","message":"The shift has not started yet."}', 'No report is available for the selected shift.'],
  [400, '{"code":"400","message":"No station or train reference data is available"}', 'No report is available for the selected shift.'],
  [401, null, 'Your access could not be verified.'],
  [403, null, 'You do not have access to the report.'],
  [429, null, 'Too many requests. Wait a moment and try again.'],
  [500, 'Invalid JSON', 'Could not retrieve the report from the server. Please try again later.'],
  [200, 'Invalid JSON', 'The server returned an invalid report. Please try again later.'],
])('shows the report error when the backend returns %d', async (status, body, message) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })))
  openReport()
  selectDate()
  submitReport()
  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect(screen.queryByRole('region', { name: '1. Rapportperiode' })).toBeNull()
})

it('shows a connection error when fetch fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  openReport()
  selectDate()
  submitReport()
  expect((await screen.findByRole('alert')).textContent)
    .toBe('Could not connect to the server. Please try again.')
})
