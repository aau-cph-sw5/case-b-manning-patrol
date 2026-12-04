/** Client for GET /api/v2/stewards, the Stewards API v2.12.0 contract. */

import { authFetch } from '@/api/authFetch'

/** One registered steward device. */
export interface Steward {
  /** Device identifier; the value to send as android_id in events. */
  android_id: string
  /** Human-readable device label, e.g. "android-1". */
  label: string
}

const ENDPOINT = '/api/v2/stewards'

/**
 * Fetch every registered steward device from the backend registry.
 *
 * @throws the backend's error message for 401/403 and other failures.
 */
export async function getStewards(): Promise<Steward[]> {
  const response = await authFetch(ENDPOINT)

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.detail ??
        body?.message ??
        `Could not fetch the steward list (${response.status})`,
    )
  }

  return (await response.json() as { stewards: Steward[] }).stewards
}
