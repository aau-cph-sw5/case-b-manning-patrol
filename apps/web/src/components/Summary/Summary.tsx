/** Provide the shift summary page and navigation to related views. */
import './Summary.css'
import { useState } from 'react'
import ButtonToComplianceReport from '../ButtonToComplianceReport.tsx'
import ButtonToDashboard from './ButtonToDashboard.tsx'
import BarCharts from './BarCharts.tsx'
import DateSelector from './DateSelector.tsx'
import EditButton from './EditButton.tsx'
import ShiftDetails from './ShiftDetails.tsx'

import TrainManningPies from './TrainManningPies.tsx'

/** Render shift details for the selected date and link to role-appropriate views. */
export default function Summary() {
  const today = new Date().toISOString().slice(0, 10)
  const [selectedDate, setSelectedDate] = useState(today)
  const [editing, setEditing] = useState(false)
  const summary = {
  shift_started_at: `${selectedDate} kl. 00.00`,
  shift_finished_at: `${selectedDate} kl. 06.00`,
  report_generated_at: 'Genereret nu',
}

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
      <section className="summary-stations">
        <BarCharts shiftDate={selectedDate} />
        <TrainManningPies />
      </section>
    </div>
  )
}
