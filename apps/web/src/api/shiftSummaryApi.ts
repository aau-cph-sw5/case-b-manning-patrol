import { authFetch } from '@/api/authFetch'

export interface DurationBucket {
  label: string
  overdue_count: number
  at_risk_count: number
}


export interface OverdueStationEvent {
  station_id: string
  station_name: string
  area_id: string
  area_kind: string
  overdue_at: string
}


export interface ShiftSummary {
  shift_date: string
  shift_started_at: string
  shift_finished_at: string
  report_generated_at: string
  manned_time_seconds: number
  running_time_seconds: number
  manning_percent: number | null
  m1m2_manning_percent: number | null
  m3m4_manning_percent: number | null
  compliant_stations: number
  overdue_stations: number
  overdue_station_events: OverdueStationEvent[]
  buckets: DurationBucket[]
}


const ENDPOINT = '/api/v2/shift-summary'


export async function getShiftSummary(day: string): Promise<ShiftSummary> {
  const params = new URLSearchParams({ day })
  const response = await authFetch(`${ENDPOINT}?${params.toString()}`)

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.detail ?? body?.message ?? `Could not fetch summary (${response.status})`,
    )
  }

  return response.json() as Promise<ShiftSummary>
}