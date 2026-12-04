/** Fixed ids that let the mock scanner and the API clients act as a fixture steward. */

/** Beacon ids used by the station records in the backend reference data. */
const REFERENCE_STATION_INDICES = Array.from({ length: 42 }, (_, index) => index + 1)
  .filter((index) => index !== 6);

export const MOCK_BEACON_IDS = REFERENCE_STATION_INDICES.map((index) =>
  `660e8400-e29b-41d4-a716-446655440${index.toString(16).padStart(3, "0")}`,
);

/** Concourse beacon paired with each station beacon. */
export const MOCK_CONCOURSE_BEACON_IDS = REFERENCE_STATION_INDICES.map((index) =>
  `660e8400-e29b-41d4-a716-446655440${(0x80 + index).toString(16).padStart(3, "0")}`,
);

/** Trains per line group in the backend reference data (trains.v1.json). */
const M1M2_TRAIN_COUNT = 6;
const M3M4_TRAIN_COUNT = 6;

/** Slugs continue across groups: the M3/M4 group starts at `train-35`. */
const M3M4_SLUG_OFFSET = 34;

/** Build the train beacon id for a suffix, e.g. `0x101` → `…446655440101`. */
function trainBeaconId(suffix: number): string {
  return `660e8400-e29b-41d4-a716-446655440${suffix.toString(16).padStart(3, "0")}`;
}

/**
 * The mock fleet: each train's beacon id and dashboard slug, matching
 * `trains.v1.json` — suffix `0x101`–`0x106` for the 6 M1/M2 trains (`train-1`…
 * `train-6`) and `0x201`–`0x206` for the 6 M3/M4 trains (`train-35`…`train-40`).
 * Connecting to a train's beacon is what mans it on the web dashboard.
 * `mockBeacons.test.ts` checks this list against trains.v1.json itself.
 */
export const MOCK_TRAINS: readonly { slug: string; beaconId: string }[] = [
  ...Array.from({ length: M1M2_TRAIN_COUNT }, (_, index) => ({
    slug: `train-${index + 1}`,
    beaconId: trainBeaconId(0x101 + index),
  })),
  ...Array.from({ length: M3M4_TRAIN_COUNT }, (_, index) => ({
    slug: `train-${M3M4_SLUG_OFFSET + index + 1}`,
    beaconId: trainBeaconId(0x201 + index),
  })),
];

/** Beacon ids of the mock trains; see {@link MOCK_TRAINS}. */
export const MOCK_TRAIN_BEACON_IDS = MOCK_TRAINS.map((train) => train.beaconId);

/** Return the dashboard slug of a mock train beacon, or null for other beacons. */
export function trainSlugForBeacon(beaconId: string): string | null {
  return MOCK_TRAINS.find((train) => train.beaconId === beaconId)?.slug ?? null;
}

/** Card label for a beacon: the train slug for mock train beacons, else the full id. */
export function beaconDisplayLabel(beaconId: string): string {
  const slug = trainSlugForBeacon(beaconId);
  return slug !== null ? `Tog ${slug}` : `Beacon ${beaconId}`;
}

/**
 * The synthetic steward the mock scanner and API clients send events as. The
 * real app takes the device's own id; until then the mock claims to be this one.
 */
export const MOCK_ANDROID_ID = "660e8400-e29b-41d4-a716-446655440000";

/**
 * The stewards the fixture replay uses. Index 0 is the phone itself
 * ({@link MOCK_ANDROID_ID}); indices 1..N are one mock steward per train, so
 * every train is manned by its own steward on the web dashboard while the
 * phone — which patrols stations only and is never on a train while on a
 * concourse — keeps a clean history. Every entry is registered in the
 * backend's `androids.v1.json`; `mockBeacons.test.ts` checks that.
 */
export const MOCK_STEWARD_IDS: readonly string[] = [
  MOCK_ANDROID_ID,
  ...Array.from(
    { length: MOCK_TRAINS.length },
    (_, index) =>
      `990e8400-e29b-41d4-a716-44665544000${(index + 1).toString(16)}`,
  ),
];
