import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  MOCK_BEACON_IDS,
  MOCK_CONCOURSE_BEACON_IDS,
  MOCK_TRAIN_BEACON_IDS,
} from "@/fixtures/mockBeacons";

/** The backend's shipped train dataset, read straight from the source file. */
const TRAINS_FILE = fileURLToPath(
  new URL("../../../../services/api/src/data/trains.v1.json", import.meta.url),
);

describe("MOCK_TRAIN_BEACON_IDS", () => {
  it("covers the whole fleet from the trains.v1.json scheme", () => {
    expect(MOCK_TRAIN_BEACON_IDS).toHaveLength(12);
    expect(new Set(MOCK_TRAIN_BEACON_IDS).size).toBe(MOCK_TRAIN_BEACON_IDS.length);
    // 6 M1/M2 trains with suffix 0x101-0x106, then 6 M3/M4 trains, 0x201-0x206.
    expect(MOCK_TRAIN_BEACON_IDS[0]).toBe("660e8400-e29b-41d4-a716-446655440101");
    expect(MOCK_TRAIN_BEACON_IDS[5]).toBe("660e8400-e29b-41d4-a716-446655440106");
    expect(MOCK_TRAIN_BEACON_IDS[6]).toBe("660e8400-e29b-41d4-a716-446655440201");
    expect(MOCK_TRAIN_BEACON_IDS[11]).toBe("660e8400-e29b-41d4-a716-446655440206");
  });

  it("mans only trains that exist in the backend trains.v1.json", () => {
    const fleet = JSON.parse(readFileSync(TRAINS_FILE, "utf8")) as {
      trains: { beacon_id: string }[];
    };
    const fleetBeacons = new Set(fleet.trains.map((train) => train.beacon_id));
    // exact match both ways: no mock train without a fleet entry, no fleet
    // train the mock never visits
    expect(new Set(MOCK_TRAIN_BEACON_IDS)).toEqual(fleetBeacons);
  });

  it("does not collide with station beacons", () => {
    const stationBeacons = new Set([...MOCK_BEACON_IDS, ...MOCK_CONCOURSE_BEACON_IDS]);
    expect(MOCK_TRAIN_BEACON_IDS.some((id) => stationBeacons.has(id))).toBe(false);
  });
});
