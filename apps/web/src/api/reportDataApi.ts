/** Fetch historical compliance data through the authenticated API v2 client. */
import { authFetch } from '@/api/authFetch'
import type { TrainsUpdate } from '@/api/dashboardApi'

/** Describe the shift window and staffing figures consumed from the Report API v2.9.0. */
export interface ReportData extends Pick<
  TrainsUpdate,
  'manning_percent' | 'm1m2_manning_percent' | 'm3m4_manning_percent'
> {
  /** Scheduled shift boundaries as ISO 8601 timestamps with offsets. */
  shift: { start: string; end: string }
  /** Evaluation cutoff as an ISO 8601 timestamp. It can precede the scheduled end. */
  as_of: string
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
