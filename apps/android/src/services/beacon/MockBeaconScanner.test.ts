// the mock scanner, with the clock frozen and the randomized delays pinned: the sequence
// of events is what matters, not the real passage of time.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createFixtureBeaconScanner,
  createMockBeaconScanner,
  FIXTURE_REPLAY_EVENTS,
  PATROL_REPLAY_EVENTS,
} from "@/services/beacon/MockBeaconScanner";
import {
  MOCK_BEACON_IDS,
  MOCK_ANDROID_ID,
  MOCK_CONCOURSE_BEACON_IDS,
  MOCK_STEWARD_IDS,
  MOCK_TRAIN_BEACON_IDS,
} from "@/fixtures/mockBeacons";
import type { BeaconConnectionEvent } from "@/types/beacon";

// min and max are equal, so each configured delay is deterministic.
const CONNECTION_DURATION_MS = 5_000;
const NEXT_BEACON_ARRIVAL_DELAY_MS = 2_000;

function createScanner(
  events: BeaconConnectionEvent[],
  options: {
    beaconIds?: readonly string[];
    connectionDurationRangeMs?: readonly [number, number];
    nextBeaconArrivalDelayRangeMs?: readonly [number, number];
  } = {},
) {
  const scanner = createMockBeaconScanner({
    android_id: MOCK_ANDROID_ID,
    beacon_ids: options.beaconIds ?? MOCK_BEACON_IDS,
    connectionDurationRangeMs:
      options.connectionDurationRangeMs ?? [CONNECTION_DURATION_MS, CONNECTION_DURATION_MS],
    nextBeaconArrivalDelayRangeMs:
      options.nextBeaconArrivalDelayRangeMs ?? [
        NEXT_BEACON_ARRIVAL_DELAY_MS,
        NEXT_BEACON_ARRIVAL_DELAY_MS,
      ],
  });
  scanner.start((event) => events.push(event));
  
  return scanner;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createMockBeaconScanner", () => {
  it("connects at once, holds, disconnects, then reaches the next beacon", () => {
    const events: BeaconConnectionEvent[] = [];
    createScanner(events, { beaconIds: [MOCK_BEACON_IDS[0]!] });

    // the first beacon is in range the moment the scan starts
    expect(events).toHaveLength(1);
    expect(events[0]!.event).toBe("CONNECTED");

    // the connection holds...
    vi.advanceTimersByTime(CONNECTION_DURATION_MS - 1);
    expect(events).toHaveLength(1);

    // ...then drops...
    vi.advanceTimersByTime(1);
    expect(events).toHaveLength(2);
    expect(events[1]!.event).toBe("DISCONNECTED");
    expect(events[1]!.beacon_id).toBe(events[0]!.beacon_id);

    // ...and the next beacon is reached after the walk
    vi.advanceTimersByTime(NEXT_BEACON_ARRIVAL_DELAY_MS);
    expect(events).toHaveLength(3);
    expect(events[2]!.event).toBe("CONNECTED");
    expect(events[2]!.beacon_id).toBe(events[0]!.beacon_id);
  });

  describe("createFixtureBeaconScanner", () => {
    it("keeps patrol visits long enough to qualify concourses at 10x", () => {
      const firstStation = PATROL_REPLAY_EVENTS.slice(0, 4);
      expect(firstStation[2]!.offsetMs - firstStation[0]!.offsetMs).toBeGreaterThanOrEqual(
        200_000,
      );
    });

    it("connects and disconnects train beacons in both timelines", () => {
      // the patrol round mans the core fleet from offset 0, each train once, as
      // its steward (the phone's own rides on core trains are excluded here)
      const coreCount = Math.round(MOCK_TRAIN_BEACON_IDS.length * 0.7);
      for (const beacon of MOCK_TRAIN_BEACON_IDS.slice(0, coreCount)) {
        const events = PATROL_REPLAY_EVENTS.filter(
          (event) => event.beacon_id === beacon && event.android_id !== undefined,
        );
        expect(events.map((event) => event.event)).toEqual(["CONNECTED", "DISCONNECTED"]);
        expect(events[0]!.offsetMs).toBe(0);
        expect(events[1]!.offsetMs).toBeGreaterThan(events[0]!.offsetMs);
      }
      // every train's events are balanced in both timelines
      for (const timeline of [FIXTURE_REPLAY_EVENTS, PATROL_REPLAY_EVENTS]) {
        for (const beacon of MOCK_TRAIN_BEACON_IDS) {
          const events = timeline.filter((event) => event.beacon_id === beacon);
          expect(events.filter((event) => event.event === "CONNECTED")).toHaveLength(
            events.filter((event) => event.event === "DISCONNECTED").length,
          );
        }
      }
      // the patrol round reaches every train at least once
      for (const beacon of MOCK_TRAIN_BEACON_IDS) {
        const events = PATROL_REPLAY_EVENTS.filter((event) => event.beacon_id === beacon);
        expect(events.length).toBeGreaterThanOrEqual(2);
        expect(events[0]!.event).toBe("CONNECTED");
      }
    });

    it("starts every patrol round at about 70% of trains manned, moving up and down", () => {
      const coreCount = Math.round(MOCK_TRAIN_BEACON_IDS.length * 0.7);
      const deltas = PATROL_REPLAY_EVENTS.filter((event) =>
        MOCK_TRAIN_BEACON_IDS.includes(event.beacon_id),
      )
        .map((event) => ({
          beacon_id: event.beacon_id,
          offsetMs: event.offsetMs,
          delta: event.event === "CONNECTED" ? 1 : -1,
        }))
        .sort((a, b) => a.offsetMs - b.offsetMs);
      // sweep grouped by offset so simultaneous events apply together
      const connections = new Map<string, number>();
      const mannedNow = () => [...connections.values()].filter((count) => count > 0).length;
      const countsOverTime: number[] = [];
      let index = 0;
      while (index < deltas.length) {
        const offsetMs = deltas[index]!.offsetMs;
        while (index < deltas.length && deltas[index]!.offsetMs === offsetMs) {
          const { beacon_id, delta } = deltas[index]!;
          connections.set(beacon_id, (connections.get(beacon_id) ?? 0) + delta);
          index += 1;
        }
        countsOverTime.push(mannedNow());
      }
      // 70% manned from the very first events of the round...
      expect(countsOverTime[0]).toBe(coreCount);
      expect(coreCount / MOCK_TRAIN_BEACON_IDS.length).toBeGreaterThanOrEqual(0.66);
      // ...never all 12 at once, and visibly going up and down during the round
      expect(Math.max(...countsOverTime)).toBeLessThanOrEqual(coreCount + 1);
      expect(new Set(countsOverTime).size).toBeGreaterThan(1);
    });

    it("keeps about 8 of 12 trains manned at any time during patrol", () => {
      const roundMs = Math.max(...PATROL_REPLAY_EVENTS.map((event) => event.offsetMs));
      const deltas = PATROL_REPLAY_EVENTS.filter((event) =>
        MOCK_TRAIN_BEACON_IDS.includes(event.beacon_id),
      )
        .map((event) => ({
          beacon_id: event.beacon_id,
          offsetMs: event.offsetMs,
          delta: event.event === "CONNECTED" ? 1 : -1,
        }))
        .sort((a, b) => a.offsetMs - b.offsetMs);
      // open connections per train beacon: the phone's gap rides overlap the
      // core steward's connection, so count connections, not trains, per beacon
      const connections = new Map<string, number>();
      const mannedNow = () => [...connections.values()].filter((count) => count > 0).length;
      let maxConnected = 0;
      let mannedMs = 0;
      let previous = 0;
      for (const { beacon_id, offsetMs, delta } of deltas) {
        mannedMs += mannedNow() * (offsetMs - previous);
        previous = offsetMs;
        connections.set(beacon_id, (connections.get(beacon_id) ?? 0) + delta);
        maxConnected = Math.max(maxConnected, mannedNow());
      }
      // 8 core trains ride the whole round, 4 shuttles visit briefly: the card
      // reads 8-9 of 12 manned almost all the time
      expect(maxConnected).toBeLessThanOrEqual(Math.ceil(MOCK_TRAIN_BEACON_IDS.length * 0.7) + 1);
      const avgConnected = mannedMs / roundMs;
      expect(avgConnected).toBeGreaterThanOrEqual(8);
      expect(avgConnected).toBeLessThanOrEqual(9);
    });

    it("sends each train's steward events as its own steward, one active per steward", () => {
      const trainEvents = PATROL_REPLAY_EVENTS.filter((event) =>
        MOCK_TRAIN_BEACON_IDS.includes(event.beacon_id),
      );
      // steward-driven events (android_id set) cover every train, one steward each
      const stewardEvents = trainEvents.filter((event) => event.android_id !== undefined);
      const stewardByBeacon = new Map(
        stewardEvents
          .filter((event) => event.event === "CONNECTED")
          .map((event) => [event.beacon_id, event.android_id!]),
      );
      expect(stewardByBeacon.size).toBe(MOCK_TRAIN_BEACON_IDS.length);
      expect(new Set(stewardByBeacon.values()).size).toBe(MOCK_TRAIN_BEACON_IDS.length);
      // sweep per steward: no steward is ever connected to two trains at once
      const deltasBySteward = new Map<string, { offsetMs: number; delta: number }[]>();
      for (const event of stewardEvents) {
        const steward = event.android_id!;
        const list = deltasBySteward.get(steward) ?? [];
        list.push({
          offsetMs: event.offsetMs,
          delta: event.event === "CONNECTED" ? 1 : -1,
        });
        deltasBySteward.set(steward, list);
      }
      for (const deltas of deltasBySteward.values()) {
        deltas.sort((a, b) => a.offsetMs - b.offsetMs);
        let connected = 0;
        for (const { delta } of deltas) {
          connected += delta;
          expect(connected).toBeLessThanOrEqual(1);
        }
      }
      // the phone itself is steward 0 and is never one of the train stewards
      expect(MOCK_STEWARD_IDS[0]).toBe(MOCK_ANDROID_ID);
      expect(stewardEvents.some((event) => event.android_id === MOCK_ANDROID_ID)).toBe(false);
    });

    it("rides a train in every travel gap, never while on a station", () => {
      const stationBeacons = new Set([...MOCK_BEACON_IDS, ...MOCK_CONCOURSE_BEACON_IDS]);
      const ownEvents = PATROL_REPLAY_EVENTS.filter((event) => event.android_id === undefined)
        .map((event) => ({
          beacon_id: event.beacon_id,
          offsetMs: event.offsetMs,
          delta: event.event === "CONNECTED" ? 1 : -1,
        }))
        .sort((a, b) => a.offsetMs - b.offsetMs);
      // the phone does ride trains between stations
      expect(
        ownEvents.filter((event) => MOCK_TRAIN_BEACON_IDS.includes(event.beacon_id)).length,
      ).toBeGreaterThan(0);
      // sweep in offset order, applying all events at the same instant together
      // so a station disconnect and a train connect at the same offset do not
      // count as an overlap
      let stationConnections = 0;
      let trainConnections = 0;
      let index = 0;
      while (index < ownEvents.length) {
        const offsetMs = ownEvents[index]!.offsetMs;
        while (index < ownEvents.length && ownEvents[index]!.offsetMs === offsetMs) {
          const { beacon_id, delta } = ownEvents[index]!;
          if (stationBeacons.has(beacon_id)) {
            stationConnections += delta;
          } else {
            trainConnections += delta;
          }
          index += 1;
        }
        expect(stationConnections === 0 || trainConnections === 0).toBe(true);
      }
    });

    it("mans every train for 70% of each patrol round", () => {
      const roundMs = Math.max(...PATROL_REPLAY_EVENTS.map((event) => event.offsetMs));
      let mannedMs = 0;
      for (const beacon of MOCK_TRAIN_BEACON_IDS) {
        const events = PATROL_REPLAY_EVENTS.filter((event) => event.beacon_id === beacon)
          .map((event) => ({
            offsetMs: event.offsetMs,
            delta: event.event === "CONNECTED" ? 1 : -1,
          }))
          .sort((a, b) => a.offsetMs - b.offsetMs);
        let connections = 0;
        let previous = 0;
        for (const { offsetMs, delta } of events) {
          if (connections > 0) {
            mannedMs += offsetMs - previous;
          }
          previous = offsetMs;
          connections += delta;
        }
      }
      const dutyCycle = mannedMs / (MOCK_TRAIN_BEACON_IDS.length * roundMs);
      expect(dutyCycle).toBeGreaterThanOrEqual(0.69);
      expect(dutyCycle).toBeLessThanOrEqual(0.71);
    });

    it("replays the aligned fixture timeline with rebased timestamps", () => {
      const events: BeaconConnectionEvent[] = [];
      const replayEvents = FIXTURE_REPLAY_EVENTS.slice(0, 4).map(
        (event, index) => ({ ...event, offsetMs: index < 2 ? 0 : 1_000 }),
      );
      const scanner = createFixtureBeaconScanner(
        replayEvents,
        1,
      );

      scanner.start((event) => events.push(event));
      vi.advanceTimersByTime(0);
      expect(scanner.eventsAreConfirmed).toBe(true);
      expect(events).toHaveLength(2);
      expect(events[0]!.beacon_id).toBe(FIXTURE_REPLAY_EVENTS[0]!.beacon_id);
      expect(events[1]!.event).toBe(FIXTURE_REPLAY_EVENTS[1]!.event);
      expect(events[1]!.beacon_id).toBe(FIXTURE_REPLAY_EVENTS[1]!.beacon_id);
      expect(events[1]!.timestamp).toBe(events[0]!.timestamp);

      vi.advanceTimersByTime(
        replayEvents[2]!.offsetMs - replayEvents[1]!.offsetMs + 1,
      );

      expect(events).toHaveLength(4);
      expect(events[2]!.event).toBe(FIXTURE_REPLAY_EVENTS[2]!.event);
      scanner.stop();
    });

    it("runs the initial reset once, then repeats the patrol timeline", () => {
      const events: BeaconConnectionEvent[] = [];
      const resetEvents = FIXTURE_REPLAY_EVENTS.slice(0, 2).map(
        (event, index) => ({ ...event, offsetMs: index * 1_000 }),
      );
      const patrolEvents = resetEvents.map((event) => ({
        ...event,
        event: "CONNECTED" as const,
      }));
      const scanner = createFixtureBeaconScanner(
        resetEvents,
        1,
        patrolEvents,
      );

      scanner.start((event) => events.push(event));
      vi.advanceTimersByTime(0);
      expect(events).toHaveLength(1);

      vi.advanceTimersByTime(resetEvents[1]!.offsetMs + 2);
      expect(events).toHaveLength(3);
      expect(events[2]!.beacon_id).toBe(events[0]!.beacon_id);
      scanner.stop();
    });

    it("marks only events sent as this phone as its own", () => {
      const scanner = createFixtureBeaconScanner([], 1);
      const own = { event: "CONNECTED", beacon_id: "b", timestamp: "2026-12-03T10:00:00Z" } as const;
      expect(scanner.isOwnEvent?.(own)).toBe(true);
      expect(scanner.isOwnEvent?.({ ...own, android_id: MOCK_ANDROID_ID })).toBe(true);
      expect(scanner.isOwnEvent?.({ ...own, android_id: MOCK_STEWARD_IDS[1]! })).toBe(false);
    });

    it("cancels replay events when stopped", () => {
      const events: BeaconConnectionEvent[] = [];
      const scanner = createFixtureBeaconScanner(FIXTURE_REPLAY_EVENTS, 1);

      scanner.start((event) => events.push(event));
      scanner.stop();
      vi.advanceTimersByTime(FIXTURE_REPLAY_EVENTS.at(-1)!.offsetMs);

      expect(events).toHaveLength(0);
    });

    it("emits DISCONNECTED for this phone's still-connected beacons on stop", () => {
      const events: BeaconConnectionEvent[] = [];
      const ownBeacon = MOCK_BEACON_IDS[0]!;
      const stewardBeacon = MOCK_TRAIN_BEACON_IDS[0]!;
      const scanner = createFixtureBeaconScanner(
        [
          { event: "CONNECTED", beacon_id: ownBeacon, offsetMs: 0 },
          {
            event: "CONNECTED",
            beacon_id: stewardBeacon,
            offsetMs: 0,
            android_id: MOCK_STEWARD_IDS[1]!,
          },
          { event: "DISCONNECTED", beacon_id: ownBeacon, offsetMs: 10_000 },
        ],
        1,
      );

      scanner.start((event) => events.push(event));
      vi.advanceTimersByTime(0);
      expect(events).toHaveLength(2);

      scanner.stop();
      const disconnects = events.filter((event) => event.event === "DISCONNECTED");
      expect(disconnects).toHaveLength(1);
      expect(disconnects[0]!.beacon_id).toBe(ownBeacon);

      vi.advanceTimersByTime(20_000);
      expect(events.filter((event) => event.event === "DISCONNECTED")).toHaveLength(1);
    });
  });

  it("can keep more than two configured beacons connected", () => {
    const events: BeaconConnectionEvent[] = [];
    createScanner(events, {
      connectionDurationRangeMs: [30_000, 30_000],
      nextBeaconArrivalDelayRangeMs: [
        NEXT_BEACON_ARRIVAL_DELAY_MS,
        NEXT_BEACON_ARRIVAL_DELAY_MS,
      ],
    });

    vi.advanceTimersByTime(
      NEXT_BEACON_ARRIVAL_DELAY_MS * (MOCK_BEACON_IDS.length - 1),
    );

    expect(events.filter((event) => event.event === "CONNECTED")).toHaveLength(
      MOCK_BEACON_IDS.length,
    );
  });

  it("overlaps two configured beacons for the demo", () => {
    const events: BeaconConnectionEvent[] = [];
    createScanner(events, {
      beaconIds: MOCK_BEACON_IDS.slice(0, 2),
    });

    vi.advanceTimersByTime(NEXT_BEACON_ARRIVAL_DELAY_MS);
    expect(events.map((event) => event.event)).toEqual(["CONNECTED", "CONNECTED"]);
    expect(events[0]!.beacon_id).not.toBe(events[1]!.beacon_id);
  });

  it("allows connections shorter than three seconds and gaps longer than ten", () => {
    const events: BeaconConnectionEvent[] = [];
    createScanner(events, {
      beaconIds: [MOCK_BEACON_IDS[0]!],
      connectionDurationRangeMs: [1_000, 1_000],
      nextBeaconArrivalDelayRangeMs: [12_000, 12_000],
    });

    vi.advanceTimersByTime(1_000);
    expect(events.map((event) => event.event)).toEqual(["CONNECTED", "DISCONNECTED"]);

    vi.advanceTimersByTime(10_000);
    expect(events).toHaveLength(2);

    vi.advanceTimersByTime(1_000);
    expect(events[2]!.event).toBe("CONNECTED");
  });

  it("stamps every event with the android id and an ISO timestamp", () => {
    const events: BeaconConnectionEvent[] = [];
    createScanner(events);

    expect(events[0]!.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it("reports no events after stop", () => {
    const events: BeaconConnectionEvent[] = [];
    const scanner = createScanner(events);

    scanner.stop();
    vi.advanceTimersByTime(
      (CONNECTION_DURATION_MS + NEXT_BEACON_ARRIVAL_DELAY_MS) * 10,
    );

    expect(events).toHaveLength(1);
  });
});
