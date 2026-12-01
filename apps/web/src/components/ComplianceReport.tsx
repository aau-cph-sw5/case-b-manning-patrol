/** Provide a date picker and overview for historical compliance reports. */
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { canViewHistoricalData } from '../api/auth'
import { getReportData, type ReportData } from '../api/reportDataApi'
import ButtonToDashboard from './Summary/ButtonToDashboard'
import ButtonToSummary from './ButtonToSummary'
import './ComplianceReport.css'

const shiftTime = new Intl.DateTimeFormat('da-DK', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Copenhagen',
})

const manningPercent = new Intl.NumberFormat('da-DK', {
  style: 'percent',
  maximumFractionDigits: 1,
})

type ReportState =
  | { status: 'idle' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; report: ReportData }

/** Convert the API outcome into the report's ready or error state. */
async function fetchReportState(date: string, signal: AbortSignal): Promise<ReportState> {
  try {
    const report = await getReportData(date, signal)
    return { status: 'ready', report }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Kunne ikke hente rapporten.'
    return { status: 'error', message }
  }
}

/**
 * Return the report state and its load and reset actions.
 *
 * Resetting clears the result and aborts any pending request. Ignore duplicate
 * submissions while loading and abort outstanding work on unmount.
 */
function useComplianceReport() {
  const request = useRef<AbortController | null>(null)
  const [state, setState] = useState<ReportState>({ status: 'idle' })

  useEffect(() => () => request.current?.abort(), [])

  function reset() {
    request.current?.abort()
    request.current = null
    setState({ status: 'idle' })
  }

  async function load(date: string) {
    if (!date || request.current) return

    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    const result = await fetchReportState(date, controller.signal)
    if (controller.signal.aborted) return

    request.current = null
    setState(result)
  }

  return { state, load, reset }
}

/** Format the backend's 0–100 percentage or show that the scope had no running time. */
function formatManning(percent: number | null): string {
  return percent === null ? 'Ingen køretid' : manningPercent.format(percent / 100)
}

/** Show the scheduled shift in Copenhagen time and flag figures cut off before its end. */
function ReportSummary({ report }: { report: ReportData }) {
  const start = new Date(report.shift.start)
  const end = new Date(report.shift.end)
  const asOf = new Date(report.as_of)

  return (
    <section className="card compliance-report-result" aria-labelledby="report-overview">
      <h2 id="report-overview">Rapportoversigt</h2>
      <dl>
        <dt>Vagtperiode (dansk tid)</dt>
        <dd>
          <time dateTime={report.shift.start}>{shiftTime.format(start)}</time>
          {' – '}
          <time dateTime={report.shift.end}>{shiftTime.format(end)}</time>
        </dd>
      </dl>
      {asOf < end && (
        <p className="compliance-report-partial">
          Tallene dækker kun en del af vagten frem til{' '}
          <time dateTime={report.as_of}>{shiftTime.format(asOf)}</time>.
        </p>
      )}
      <dl>
        <dt>Bemanding, alle linjer</dt>
        <dd>{formatManning(report.manning_percent)}</dd>
        <dt>Bemanding, M1/M2</dt>
        <dd>{formatManning(report.m1m2_manning_percent)}</dd>
        <dt>Bemanding, M3/M4</dt>
        <dd>{formatManning(report.m3m4_manning_percent)}</dd>
      </dl>
    </section>
  )
}

/** Fetch the report on submit and clear it when the selected date changes. */
function ReportPicker() {
  const [date, setDate] = useState('')
  const { state, load, reset } = useComplianceReport()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void load(date)
  }

  return (
    <>
      <form className="compliance-report-form" onSubmit={handleSubmit}>
        <label>
          Vagtens lokale startdato
          <input
            type="date"
            value={date}
            required
            onChange={(event) => {
              setDate(event.currentTarget.value)
              reset()
            }}
          />
        </label>
        <button type="submit" disabled={!date || state.status === 'loading'}>
          {state.status === 'ready' ? 'Hent igen' : 'Hent rapport'}
        </button>
      </form>
      {state.status === 'idle' && <p>Vælg vagtens startdato i dansk tid.</p>}
      {state.status === 'loading' && <p role="status">Henter rapport…</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'ready' && <ReportSummary report={state.report} />}
    </>
  )
}

/**
 * Render the report route with navigation back to the dashboard and shift summary.
 *
 * Mount the date picker and enable report requests only for Operations Administrators.
 */
export default function ComplianceReport() {
  return (
    <div className="compliance-report-page">
      <header className="topbar">
        <div className="brand"><span className="logo">METRO</span></div>
        <nav className="topbar-right" aria-label="Visninger">
          <ButtonToSummary />
          <ButtonToDashboard />
        </nav>
      </header>
      <main className="compliance-report-main">
        <h1>Compliance rapport</h1>
        {canViewHistoricalData()
          ? <ReportPicker />
          : <p role="alert">Du skal være driftsadministrator for at se rapporten.</p>}
      </main>
    </div>
  )
}
