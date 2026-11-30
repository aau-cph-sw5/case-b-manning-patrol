import { authFetch } from '@/api/authFetch'

export interface DurationBucket {
  label: string
  overdue_count: number
  at_risk_count: number
}


export interface OverdueStationEvent {
  station_name: string
  overdue_at: string
}


export interface ShiftSummary {
  shift_date: string
  shift_started_at: string
  shift_finished_at: string
  report_generated_at: string
  manned_time_seconds: number
  running_time_seconds: number
  compliant_stations: number
  overdue_stations: number
  overdue_station_events: OverdueStationEvent[]
  buckets: DurationBucket[]
}


export async function getShiftSummary(day: string): Promise<ShiftSummary> {
  const response = await authFetch(
    `/api/v2/shift-summary?day=${encodeURIComponent(day)}`,
  )

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.detail ?? body?.message ?? `Kunne ikke hente rapporten (${response.status})`,
    )
  }

  return response.json() as Promise<ShiftSummary>
}