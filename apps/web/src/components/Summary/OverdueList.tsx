import type { OverdueStationEvent } from '@/api/shiftSummaryApi'

import './OverdueList.css'

function formatTime(iso: string): string {
  // en-GB gives "HH:MM" with a colon; da-DK would use a dot ("HH.MM")
  return new Date(iso).toLocaleTimeString('en-GB', {
    timeZone: 'Europe/Copenhagen', hour: '2-digit', minute: '2-digit',
  })
}

function areaLabel(areaKind: string): string {
  if (areaKind === 'platform') return 'perron'
  if (areaKind === 'concourse') return 'forhal'
  return areaKind
}

export default function OverdueList({ events }: { events: OverdueStationEvent[] }) {
  return (
    <section className="card overdue-list-card">
      <h2>Overskredne stationer</h2>
      {events.length === 0 && <p>Ingen overskredne stationer i denne vagt.</p>}
      <ul>
        {events.map((e) => (
          <li key={`${e.station_id}:${e.area_id}:${e.overdue_at}`}>
            {e.station_name} {areaLabel(e.area_kind)} kl. {formatTime(e.overdue_at)}
          </li>
        ))}
      </ul>
    </section>
  )
}