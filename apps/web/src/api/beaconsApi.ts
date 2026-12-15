/** Client for GET /api/v2/beacons, the Beacons API v2.13.0 contract. */

import { authFetch } from '@/api/authFetch'

/** One beacon with the human-facing label the dashboard shows for it. */
export interface Beacon {
  /** Beacon identifier; the value to send as beacon_id in events. */
  beacon_id: string
  /** Station name + area kind for station beacons, train slug for train beacons. */
  label: string
}

const ENDPOINT = '/api/v2/beacons'

/**
 * Fetch every beacon with its human-facing label from the backend registry.
 *
 * @throws the backend's error message for 401/403 and other failures.
 */
export async function getBeacons(): Promise<Beacon[]> {
  const response = await authFetch(ENDPOINT)

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.detail ??
        body?.message ??
        `Could not fetch the beacon list (${response.status})`,
    )
  }

  return (await response.json() as { beacons: Beacon[] }).beacons
}
