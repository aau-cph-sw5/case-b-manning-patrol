import type { OverdueStationEvent } from '@/api/shiftSummaryApi'

import './OverdueList.css'

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('da-DK', {
    timeZone: 'Europe/Copenhagen', hour: '2-digit', minute: '2-digit',
  })
}

export default function OverdueList({ events }: { events: OverdueStationEvent[] }) {
  return (
    <section className="card overdue-list-card">
      <h2>Overskredne stationer</h2>
      {events.length === 0 && <p>Ingen overskredne stationer i denne vagt.</p>}
      <ul>
        {events.map((e) => (
          <li key={e.station_id}>{e.station_name} kl. {formatTime(e.overdue_at)}</li>
        ))}
      </ul>
    </section>
  )
}