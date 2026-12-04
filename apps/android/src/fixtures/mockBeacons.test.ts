import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  MOCK_ANDROID_ID,
  MOCK_BEACON_IDS,
  MOCK_CONCOURSE_BEACON_IDS,
  MOCK_STEWARD_IDS,
  MOCK_TRAIN_BEACON_IDS,
  MOCK_TRAINS,
  beaconDisplayLabel,
  trainSlugForBeacon,
} from "@/fixtures/mockBeacons";

/** The backend's shipped train dataset, read straight from the source file. */
const TRAINS_FILE = fileURLToPath(
  new URL("../../../../services/api/src/data/trains.v1.json", import.meta.url),
);

/** The backend's shipped device registry, read straight from the source file. */
const ANDROIDS_FILE = fileURLToPath(
  new URL("../../../../services/api/src/data/androids.v1.json", import.meta.url),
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
      trains: { slug: string; beacon_id: string }[];
    };
    const slugByBeacon = new Map(
      fleet.trains.map((train) => [train.beacon_id, train.slug]),
    );
    // exact match both ways: no mock train without a fleet entry, no fleet
    // train the mock never visits — and slugs agree with the file
    expect(new Set(MOCK_TRAIN_BEACON_IDS)).toEqual(new Set(slugByBeacon.keys()));
    for (const train of MOCK_TRAINS) {
      expect(slugByBeacon.get(train.beaconId)).toBe(train.slug);
    }
  });

  it("labels train beacons with their slug and other beacons with the full id", () => {
    expect(trainSlugForBeacon("660e8400-e29b-41d4-a716-446655440101")).toBe("train-1");
    expect(trainSlugForBeacon("660e8400-e29b-41d4-a716-446655440206")).toBe("train-40");
    expect(trainSlugForBeacon("660e8400-e29b-41d4-a716-446655440001")).toBeNull();
    expect(beaconDisplayLabel("660e8400-e29b-41d4-a716-446655440201")).toBe("Tog train-35");
    expect(beaconDisplayLabel("660e8400-e29b-41d4-a716-446655440001")).toBe(
      "Beacon 660e8400-e29b-41d4-a716-446655440001",
    );
  });

  it("does not collide with station beacons", () => {
    const stationBeacons = new Set([...MOCK_BEACON_IDS, ...MOCK_CONCOURSE_BEACON_IDS]);
    expect(MOCK_TRAIN_BEACON_IDS.some((id) => stationBeacons.has(id))).toBe(false);
  });
});

describe("MOCK_STEWARD_IDS", () => {
  it("has the phone at index 0 plus one steward per train", () => {
    expect(MOCK_STEWARD_IDS).toHaveLength(MOCK_TRAINS.length + 1);
    expect(MOCK_STEWARD_IDS[0]).toBe(MOCK_ANDROID_ID);
    expect(new Set(MOCK_STEWARD_IDS).size).toBe(MOCK_STEWARD_IDS.length);
  });

  it("registers every mock steward in the backend androids.v1.json", () => {
    // the event producer 404s unknown device ids, so an unregistered steward
    // would silently drop that train's events and the train card would not move
    const registry = JSON.parse(readFileSync(ANDROIDS_FILE, "utf8")) as {
      androids: { android_id: string }[];
    };
    const registered = new Set(registry.androids.map((device) => device.android_id));
    for (const steward of MOCK_STEWARD_IDS) {
      expect(registered.has(steward)).toBe(true);
    }
  });
});
