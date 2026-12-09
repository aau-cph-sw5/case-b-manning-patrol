/** Provide a date picker, overview and details for historical compliance reports. */
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { canViewHistoricalData } from '../api/auth'
import { getReportData, type ReportData } from '../api/reportDataApi'
import { formatReportManning, formatReportTime } from '../utils/reportFormat'
import ButtonToDashboard from './Summary/ButtonToDashboard'
import ButtonToSummary from './ButtonToSummary'
import ComplianceReportDetails from './ComplianceReportDetails'
import ComplianceReportNotes from './ComplianceReportNotes'
import ComplianceReportPrintDialog from './ComplianceReportPrintDialog'
import ComplianceReportSection from './ComplianceReportSection'
import type { ReportSectionId } from './complianceReportSections'
import './ComplianceReport.css'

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

/** Show the shift period and distinguish staffing figures evaluated before the shift end. */
function ReportSummary({ report, excludedSections }: {
  report: ReportData
  excludedSections: ReadonlySet<ReportSectionId>
}) {
  const isPartial = Date.parse(report.as_of) < Date.parse(report.shift.end)

  return (
    <>
      {excludedSections.has('report-period') && (
        <p className="compliance-report-print-context">
          Vagtstart {formatReportTime(report.shift.start)} · Vurderet {formatReportTime(report.as_of)}
          {isPartial && ' · Delvis rapport'}
        </p>
      )}
      <ComplianceReportSection id="report-period" excludedSections={excludedSections}>
        <dl>
          <dt>Vagtperiode (dansk tid)</dt>
          <dd>
            <time dateTime={report.shift.start}>{formatReportTime(report.shift.start)}</time>
            {' – '}
            <time dateTime={report.shift.end}>{formatReportTime(report.shift.end)}</time>
          </dd>
        </dl>
        {isPartial && (
          <p className="compliance-report-partial">
            Tallene dækker kun en del af vagten frem til{' '}
            <time dateTime={report.as_of}>{formatReportTime(report.as_of)}</time>.
          </p>
        )}
      </ComplianceReportSection>
      <ComplianceReportSection id="report-manning" excludedSections={excludedSections}>
        <dl>
          <dt>Bemanding, alle linjer</dt>
          <dd>{formatReportManning(report.manning_percent)}</dd>
          <dt>Bemanding, M1/M2</dt>
          <dd>{formatReportManning(report.m1m2_manning_percent)}</dd>
          <dt>Bemanding, M3/M4</dt>
          <dd>{formatReportManning(report.m3m4_manning_percent)}</dd>
        </dl>
      </ComplianceReportSection>
    </>
  )
}

/** Fetch the report on submit and clear it when the selected date changes. */
function ReportPicker() {
  const [date, setDate] = useState('')
  const [excludedSections, setExcludedSections] = useState<ReadonlySet<ReportSectionId>>(() => new Set())
  const { state, load, reset } = useComplianceReport()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void load(date)
  }

  return (
    <>
      <div className="compliance-report-controls">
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
        {state.status === 'ready' && (
          <ComplianceReportPrintDialog excludedSections={excludedSections} onApply={setExcludedSections} />
        )}
      </div>
      {state.status === 'idle' && <p>Vælg vagtens startdato i dansk tid.</p>}
      {state.status === 'loading' && <p role="status">Henter rapport…</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'ready' && (
        <>
          <ReportSummary report={state.report} excludedSections={excludedSections} />
          <ComplianceReportDetails report={state.report} excludedSections={excludedSections} />
          <ComplianceReportNotes excludedSections={excludedSections} />
        </>
      )}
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
