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
  400: 'Der er ingen rapport tilgængelig for den valgte vagt.',
  401: 'Din adgang kunne ikke bekræftes.',
  403: 'Du har ikke adgang til rapporten.',
  429: 'Der er sendt for mange forespørgsler. Vent lidt, og prøv igen.',
}

/**
 * Fetch GET /api/v2/report_data using the Report API v2.9.0 contract.
 *
 * Send the shift's Copenhagen start date as YYYY-MM-DD. Omit `known_at`
 * so each fetch can include late-arriving events and corrections.
 *
 * @throws Danish messages for HTTP, connection and invalid JSON responses.
 * Abort errors propagate so the caller can discard cancelled requests.
 */
export async function getReportData(date: string, signal: AbortSignal): Promise<ReportData> {
  const query = new URLSearchParams({ date })
  const response = await authFetch(`/api/v2/report_data?${query}`, { signal, cache: 'no-store' }).catch(() => {
    signal.throwIfAborted()
    throw new Error('Der kunne ikke oprettes forbindelse til serveren. Prøv igen.')
  })

  if (!response.ok) {
    throw new Error(reportErrorMessages[response.status] ?? 'Serveren kunne ikke hente rapporten. Prøv igen senere.')
  }

  return response.json().catch(() => {
    signal.throwIfAborted()
    throw new Error('Serveren returnerede en ugyldig rapport. Prøv igen senere.')
  }) as Promise<ReportData>
}
