/** Fetch historical compliance data through the authenticated API v2 client. */
import { authFetch } from '@/api/authFetch'
import type { AreaType, TrainsUpdate } from '@/api/dashboardApi'

/** Describe one train's staffing totals for the reported shift. */
interface ReportTrain {
  train_id: string
  /** Human-readable identifier for the train. */
  slug: string
  /** Metro lines the train serves. */
  line: string[]
  /** Fraction of running time staffed, from 0 to 1, or null without running time. */
  manned_ratio: number | null
  /** Seconds staffed during the reported shift. */
  manned_time: number
  /** Seconds in service during the reported shift. */
  running_time: number
}

/** Describe a station and its patrol area statuses at the evaluation cutoff. */
interface ReportStation {
  station_id: string
  name: string
  /** Metro lines the station serves. */
  line: string[]
  areas: {
    area_id: string
    area_type: AreaType
    /** Coverage status evaluated at the report's `as_of` timestamp. */
    coverage_status: 'compliant' | 'overdue'
  }[]
}

/** Describe the shift window, staffing figures and coverage consumed from Report API v2.9.0. */
export interface ReportData extends Pick<
  TrainsUpdate,
  'manning_percent' | 'm1m2_manning_percent' | 'm3m4_manning_percent'
> {
  /** Scheduled shift boundaries as ISO 8601 timestamps with offsets. */
  shift: { start: string; end: string }
  /** Evaluation cutoff as an ISO 8601 timestamp. It can precede the scheduled end. */
  as_of: string
  stations: ReportStation[]
  trains: ReportTrain[]
}

const reportErrorMessages: Partial<Record<number, string>> = {
  400: 'No report is available for the selected shift.',
  401: 'Your access could not be verified.',
  403: 'You do not have access to the report.',
  429: 'Too many requests. Wait a moment and try again.',
}

/**
 * Fetch GET /api/v2/report_data using the Report API v2.9.0 contract.
 *
 * Send the shift's Copenhagen start date as YYYY-MM-DD. Omit `known_at`
 * so each fetch can include late-arriving events and corrections.
 *
 * @throws English messages for HTTP, connection and invalid JSON responses.
 * Abort errors propagate so the caller can discard cancelled requests.
 */
export async function getReportData(date: string, signal: AbortSignal): Promise<ReportData> {
  const query = new URLSearchParams({ date })
  const response = await authFetch(`/api/v2/report_data?${query}`, { signal, cache: 'no-store' }).catch(() => {
    signal.throwIfAborted()
    throw new Error('Could not connect to the server. Please try again.')
  })

  if (!response.ok) {
    throw new Error(reportErrorMessages[response.status] ?? 'Could not retrieve the report from the server. Please try again later.')
  }

  return response.json().catch(() => {
    signal.throwIfAborted()
    throw new Error('The server returned an invalid report. Please try again later.')
  }) as Promise<ReportData>
}
