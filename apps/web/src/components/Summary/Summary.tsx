/** Provide the shift summary page and navigation to related views. */
import './Summary.css'
import { useState } from 'react'
import ButtonToComplianceReport from '../ButtonToComplianceReport.tsx'
import ButtonToAdjustments from './Adjustments/ButtonToAdjustments.tsx'
import ButtonToDashboard from './ButtonToDashboard.tsx'
import BarCharts from './BarCharts.tsx'
import DateSelector from './DateSelector.tsx'
import EditButton from './EditButton.tsx'
import ShiftDetails from './ShiftDetails.tsx'
import TrainManningPies from './TrainManningPies.tsx'
import { useShiftSummary } from '@/hooks/useShiftSummary'
import OverdueList from './OverdueList.tsx'


function formatDateTime(value: string) {
  return new Date(value).toLocaleString('da-DK', {
    timeZone: 'Europe/Copenhagen',
    hour: '2-digit',
    minute: '2-digit',
  })
}


/** Render shift details for the selected date and link to role-appropriate views. */
export default function Summary() {
  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(`${today}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  const [selectedDate, setSelectedDate] = useState(
    () =>
      new URLSearchParams(window.location.search).get('day') ??
      yesterday.toISOString().slice(0, 10),
  )
  const [editing, setEditing] = useState(false)
  const { summary, error, loading } = useShiftSummary(selectedDate)

  return (
    <div className="summary-page">
      <header className="topbar">
        <div className="brand">
          <span className="logo">METRO</span>
        </div>
        <nav className="topbar-right" aria-label="Visninger">
          <ButtonToComplianceReport />
          <ButtonToDashboard />
        </nav>
        <DateSelector
          value={selectedDate}
          maxDate={today}
          onDateChange={setSelectedDate}
        />
        <EditButton
          editing={editing}
          onToggle={() => setEditing((current) => !current)}
        />
        <ButtonToAdjustments day={selectedDate} />
      </header>
      <div className="summary-body">
      {summary && (
        <ShiftDetails
          shiftDate={summary.shift_date}
          startedAt={formatDateTime(summary.shift_started_at)}
          finishedAt={formatDateTime(summary.shift_finished_at)}
          reportGeneratedAt={formatDateTime(summary.report_generated_at)}
        />
      )}
      {editing && (
        <p className="edit-mode-notice" role="status">
          Redigeringstilstand
        </p>
      )}
      {loading && <p>Henter rapport…</p>}
      {error && <p role="alert">Kunne ikke hente rapporten: {error}</p>}
      <section className="summary-stations">
        <BarCharts buckets={summary?.buckets} />
        <TrainManningPies
          manningPercent={summary?.manning_percent ?? null}
          m1m2ManningPercent={summary?.m1m2_manning_percent ?? null}
          m3m4ManningPercent={summary?.m3m4_manning_percent ?? null}
        />
      </section>
      <OverdueList events={summary?.overdue_station_events ?? []} />
      </div>
    </div>
  )
}
