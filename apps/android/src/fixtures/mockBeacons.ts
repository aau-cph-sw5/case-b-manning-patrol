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

/**
 * Beacon ids of the trains in the backend reference data: suffix `0x101`–`0x106`
 * for the 6 M1/M2 trains and `0x201`–`0x206` for the 6 M3/M4 trains. Connecting
 * to one of these is what mans the matching train on the web dashboard.
 * `mockBeacons.test.ts` checks this list against trains.v1.json itself.
 */
export const MOCK_TRAIN_BEACON_IDS = [
  ...Array.from({ length: M1M2_TRAIN_COUNT }, (_, index) => 0x101 + index),
  ...Array.from({ length: M3M4_TRAIN_COUNT }, (_, index) => 0x201 + index),
].map(
  (suffix) =>
    `660e8400-e29b-41d4-a716-446655440${suffix.toString(16).padStart(3, "0")}`,
);

/**
 * The synthetic steward the mock scanner and API clients send events as. The
 * real app takes the device's own id; until then the mock claims to be this one.
 */
export const MOCK_ANDROID_ID = "660e8400-e29b-41d4-a716-446655440000";
