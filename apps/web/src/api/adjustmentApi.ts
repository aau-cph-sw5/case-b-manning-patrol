/** Client for POST /api/v2/adjustment, the Adjustment Event API v2.0.1 contract. */

import { authFetch } from '@/api/authFetch'

/** The event that actually happened, in the ingestion vocabulary. */
export type FactType = 'connect' | 'disconnect' | 'shift_start' | 'shift_stop'

/** What the corrected event should have recorded. */
export interface CorrectedFact {
  fact_type: FactType
  /** Only used when fact_type is connect or disconnect. */
  beacon_id: string | null
  /** When the corrected fact actually happened, ISO 8601 with offset. */
  occurred_at: string
}

/** Request body of POST /api/v2/adjustment (AdjustmentEventCreate). */
export interface AdjustmentEventCreate {
  /** Steward (android device) the adjustment is about. */
  android_id: string
  corrected_fact: CorrectedFact
  /** Mandatory human-readable justification for the correction. */
  reason: string
  /** Admin who performed the adjustment. */
  author: string
  /** Optional link to the event this correction supersedes. */
  target_event_id: string | null
}

/** The adjustment as stored in the append-only event store (AdjustmentEventStored). */
export interface AdjustmentEventStored extends AdjustmentEventCreate {
  /** Server-generated identifier of the appended adjustment event. */
  adjustment_id: string
  /** When the backend recorded the adjustment, ISO 8601 with offset. */
  server_timestamp: string
  /** Server-assigned origin of the write, e.g. "API". */
  source: string
}

const ENDPOINT = '/api/v2/adjustment'

/**
 * Append a manual correction to the append-only event store.
 *
 * The original event is never modified; the correction is stored alongside it,
 * so the edited state lives separately from the recorded history.
 *
 * @throws the backend's error message for 400/404/401/403 and other failures.
 */
export async function postAdjustment(
  adjustment: AdjustmentEventCreate,
): Promise<AdjustmentEventStored> {
  const response = await authFetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(adjustment),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.message ??
        body?.detail ??
        `Could not save the adjustment (${response.status})`,
    )
  }

  return response.json() as Promise<AdjustmentEventStored>
}
