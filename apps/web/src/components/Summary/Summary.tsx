import './Summary.css'
import { useState } from 'react'
import ButtonToDashboard from './ButtonToDashboard.tsx'
import BarCharts from './BarCharts.tsx'
import DateSelector from './DateSelector.tsx'
import EditButton from './EditButton.tsx'
import ShiftDetails from './ShiftDetails.tsx'
import TrainManningPies from './TrainManningPies.tsx'
import { useShiftSummary } from './UseShiftSummary'


function formatDateTime(value: string) {
  return new Date(value).toLocaleString('da-DK', {
    timeZone: 'Europe/Copenhagen',
    hour: '2-digit',
    minute: '2-digit',
  })
}


export default function Summary() {
  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(`${today}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  const [selectedDate, setSelectedDate] = useState(yesterday.toISOString().slice(0, 10))
  const [editing, setEditing] = useState(false)
  const { summary, error, loading } = useShiftSummary(selectedDate)

  return (
    <div className="summary-page">
      <header className="topbar">
        <div className="brand">
          <span className="logo">METRO</span>
        </div>
        <ButtonToDashboard />
        <DateSelector
          value={selectedDate}
          maxDate={today}
          onDateChange={setSelectedDate}
        />
        <EditButton
          editing={editing}
          onToggle={() => setEditing((current) => !current)}
        />
      </header>
      <ShiftDetails
          shiftDate={selectedDate}
          startedAt={summary.shift_started_at}
          finishedAt={summary.shift_finished_at}
          reportGeneratedAt={summary.report_generated_at}
      />
      {editing && (
        <p className="edit-mode-notice" role="status">
          Redigeringstilstand
        </p>
      )}
      <main className="summary-content">
        {loading && <p>Henter rapport…</p>}
        {error && <p role="alert">Kunne ikke hente rapporten: {error}</p>}
        {summary && (
          <>
            <ShiftDetails
              shiftDate={summary.shift_date}
              startedAt={formatDateTime(summary.shift_started_at)}
              finishedAt={formatDateTime(summary.shift_finished_at)}
              reportGeneratedAt={formatDateTime(summary.report_generated_at)}
            />
            <TrainManningPies
              manningPercent={summary.manning_percent}
              m1m2ManningPercent={summary.m1m2_manning_percent}
              m3m4ManningPercent={summary.m3m4_manning_percent}
            />
            <section className="summary-stations">
              <BarCharts shiftDate={selectedDate} />
              <TrainManningPies />
            </section>
          </>
        )}
      </main>
    </div>
  )
}
