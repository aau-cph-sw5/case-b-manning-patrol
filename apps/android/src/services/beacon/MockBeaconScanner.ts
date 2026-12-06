/**
 * Stands in for the real BLE scanner: simulates a steward walking past beacons,
 * connecting to one, holding it for a while, losing it, then reaching the next.
 *
 * No Bluetooth is involved, so it runs in Expo Go and on the emulator; the real
 * scanner can be dropped in behind the same {@link BeaconScanner} interface.
 */
import type { BeaconConnectionEvent, BeaconEventKind } from "@/types/beacon";
import {
  MOCK_ANDROID_ID,
  MOCK_BEACON_IDS,
  MOCK_CONCOURSE_BEACON_IDS,
  MOCK_STEWARD_IDS,
  MOCK_TRAIN_BEACON_IDS,
} from "@/fixtures/mockBeacons";
import type { BeaconScanner } from "@/types/BeaconScanner";

/** One event in the deterministic end-to-end fixture replay. */
export type FixtureReplayEvent = {
  event: BeaconEventKind;
  beacon_id: string;
  offsetMs: number;
  /** Steward the event is sent as; absent means the phone itself. */
  android_id?: string;
};

/**
 * The first pass only sends two shuttle trains on brief staggered visits, so
 * the train card visibly moves up and down from the very start. It deliberately
 * does not connect every station and core train at once: that simultaneous
 * burst made the backend recompute coverage once per event and the phones
 * aborted the posts. The repeating patrol pass mans the core fleet from
 * offset 0, and the demo server (scripts/demo_shift_start.py) starts the shift
 * at demo time, so the dashboard is green from the first seconds without a
 * reset burst. With the default speed of 10, the reset takes about 18 seconds.
 */
const ALL_STATION_BEACONS = MOCK_BEACON_IDS.map(
  (platformBeacon, index) => ({
    platformBeacon,
    concourseBeacon: MOCK_CONCOURSE_BEACON_IDS[index]!,
  }),
);

// At the documented 10x demo speed this is 24 real seconds, exceeding the
// concourse qualification threshold of 20 seconds.
const PATROL_VISIT_DURATION_MS = 240_000;
const PATROL_TRAVEL_INTERVAL_MS = 300_000;

// One station patrol round lasts this many simulated ms: the last station
// departs after (41 - 1) travel intervals plus one visit.
const STATION_ROUND_MS =
  (ALL_STATION_BEACONS.length - 1) * PATROL_TRAVEL_INTERVAL_MS + PATROL_VISIT_DURATION_MS;

// During each patrol round, about 70% of the fleet (8 of 12) is on duty for the
// whole round while the remaining trains shuttle in and out one at a time, so
// the train card reads about 8/12 manned almost all the time — close to the 70%
// manning target — instead of all 12 at once. Every departure still fits inside
// the station round, so the round pacing is unchanged.
const CORE_TRAIN_COUNT = Math.round(MOCK_TRAIN_BEACON_IDS.length * 0.7);
const SHUTTLE_TRAIN_VISIT_MS = Math.floor(STATION_ROUND_MS / 8);

// During the reset pass, the first shuttle trains each make one short visit,
// separated by gaps where the manned count drops back to the core level, so
// the train card visibly oscillates from the start of the demo.
const RESET_SHUTTLE_TRAIN_COUNT = 2;
const RESET_SHUTTLE_START_MS = 60_000;
const RESET_SHUTTLE_INTERVAL_MS = 70_000;
const RESET_SHUTTLE_VISIT_MS = 50_000;

export const INITIAL_RESET_EVENTS: readonly FixtureReplayEvent[] = [
  // The first shuttle trains visit briefly so the card moves up and down from
  // the start. All train events are sent as each train's own steward via
  // trainSteward.
  ...MOCK_TRAIN_BEACON_IDS.flatMap((trainBeacon, index) => {
    const android_id = trainSteward(index);
    if (index >= CORE_TRAIN_COUNT && index < CORE_TRAIN_COUNT + RESET_SHUTTLE_TRAIN_COUNT) {
      const shuttle = index - CORE_TRAIN_COUNT;
      const arrival = RESET_SHUTTLE_START_MS + shuttle * RESET_SHUTTLE_INTERVAL_MS;
      return [
        connectAt(trainBeacon, arrival, android_id),
        disconnectAt(trainBeacon, arrival + RESET_SHUTTLE_VISIT_MS, android_id),
      ];
    }
    return [];
  }),
];

export const PATROL_REPLAY_EVENTS: readonly FixtureReplayEvent[] = [
  ...ALL_STATION_BEACONS.flatMap(({ platformBeacon, concourseBeacon }, index) => {
    const arrival = index * PATROL_TRAVEL_INTERVAL_MS;
    const departure = arrival + PATROL_VISIT_DURATION_MS;
    return [
      connectAt(platformBeacon, arrival),
      connectAt(concourseBeacon, arrival),
      disconnectAt(platformBeacon, departure),
      disconnectAt(concourseBeacon, departure),
    ];
  }),
  // Core trains are on duty for the whole round; shuttle trains each make one
  // short visit in their own quarter of the round. All are sent as each train's
  // own steward via trainSteward.
  ...MOCK_TRAIN_BEACON_IDS.flatMap((trainBeacon, index) => {
    const android_id = trainSteward(index);
    if (index < CORE_TRAIN_COUNT) {
      return [
        connectAt(trainBeacon, 0, android_id),
        disconnectAt(trainBeacon, STATION_ROUND_MS, android_id),
      ];
    }
    const shuttle = index - CORE_TRAIN_COUNT;
    const shuttleCount = MOCK_TRAIN_BEACON_IDS.length - CORE_TRAIN_COUNT;
    const arrival = Math.floor(
      (STATION_ROUND_MS * (shuttle + 0.5)) / shuttleCount,
    );
    const departure = Math.min(arrival + SHUTTLE_TRAIN_VISIT_MS, STATION_ROUND_MS);
    return [
      connectAt(trainBeacon, arrival, android_id),
      disconnectAt(trainBeacon, departure, android_id),
    ];
  }),
  // Between stations this steward rides a core train to the next one: one ride
  // per travel gap, cycling through the core fleet. These events carry no
  // android_id, so they are sent as this phone and land in its own history —
  // and each ride sits exactly inside a travel gap, so the phone is on a train
  // between stations but never while on a platform or concourse.
  ...ALL_STATION_BEACONS.slice(0, -1).flatMap((_, index) => {
    const rideStart = index * PATROL_TRAVEL_INTERVAL_MS + PATROL_VISIT_DURATION_MS;
    const rideEnd = (index + 1) * PATROL_TRAVEL_INTERVAL_MS;
    const trainBeacon = MOCK_TRAIN_BEACON_IDS[index % CORE_TRAIN_COUNT]!;
    return [connectAt(trainBeacon, rideStart), disconnectAt(trainBeacon, rideEnd)];
  }),
];

/** Build one CONNECTED fixture event, keeping the literal event type. */
function connectAt(
  beacon_id: string,
  offsetMs: number,
  android_id?: string,
): FixtureReplayEvent {
  return { event: "CONNECTED", beacon_id, offsetMs, android_id };
}

/** Build one DISCONNECTED fixture event, keeping the literal event type. */
function disconnectAt(
  beacon_id: string,
  offsetMs: number,
  android_id?: string,
): FixtureReplayEvent {
  return { event: "DISCONNECTED", beacon_id, offsetMs, android_id };
}

/**
 * The steward that mans train `index`: stewards 1..N, one train per steward.
 * Index 0 is the phone itself, which patrols stations only — it never mans a
 * train, so it is never on a concourse and a train at the same time.
 */
function trainSteward(index: number): string {
  return MOCK_STEWARD_IDS[index + 1]!;
}

/** Backwards-compatible name for the initial reset timeline. */
export const FIXTURE_REPLAY_EVENTS = INITIAL_RESET_EVENTS;

/** Settings for {@link createMockBeaconScanner}. */
export type MockBeaconScannerOptions = {
  /** The device this phone claims to be. Not read by the scanner: its events carry no device id. */
  android_id: string;
  /** Beacons to visit in order; defaults to all {@link MOCK_BEACON_IDS}. */
  beacon_ids?: readonly string[];
  /** [min, max) in ms of how long a beacon stays connected. */
  connectionDurationRangeMs?: readonly [number, number];
  /** [min, max) in ms of how long until the next beacon arrives. */
  nextBeaconArrivalDelayRangeMs?: readonly [number, number];
};

const DEFAULT_CONNECTION_DURATION_RANGE_MS: readonly [number, number] = [9_000, 45_000];
const DEFAULT_NEXT_BEACON_ARRIVAL_DELAY_RANGE_MS: readonly [number, number] = [
  2_000,
  12_000,
];

/** Return a uniformly random delay in [min, max). */
function randomDelay(range: readonly [number, number]): number {
  return range[0] + Math.random() * (range[1] - range[0]);
}

/**
 * Create a scanner that simulates a steward walking past beacons.
 *
 * `start` connects to the next beacon at once and keeps scheduling further
 * arrivals after random delays; each connection ends with a DISCONNECTED after
 * a random duration, so several beacons can be connected at the same time.
 * Beacons are visited round robin and revisited only after their previous
 * connection has ended. `stop` cancels every timer without emitting
 * DISCONNECTED for beacons still connected. Starting again resumes with the
 * next beacon in the list.
 */
export function createMockBeaconScanner(options: MockBeaconScannerOptions): BeaconScanner {
  const {
    beacon_ids = MOCK_BEACON_IDS,
    connectionDurationRangeMs = DEFAULT_CONNECTION_DURATION_RANGE_MS,
    nextBeaconArrivalDelayRangeMs = DEFAULT_NEXT_BEACON_ARRIVAL_DELAY_RANGE_MS,
  } = options;

  const activeConnections = new Map<string, ReturnType<typeof setTimeout>>();
  let nextConnectionTimer: ReturnType<typeof setTimeout> | null = null;
  let currentListener: ((event: BeaconConnectionEvent) => void) | null = null;
  let nextBeaconIndex = 0;

  function emit(event: BeaconEventKind, beacon_id: string) {
    if (currentListener !== null) {
      currentListener({ event, beacon_id, timestamp: new Date().toISOString() });
    }
  }

  function scheduleNextConnection() {
    if (currentListener === null || nextConnectionTimer !== null) {
      return;
    }

    nextConnectionTimer = setTimeout(() => {
      nextConnectionTimer = null;
      connectNext();
    }, randomDelay(nextBeaconArrivalDelayRangeMs));
  }

  function connectNext() {
    if (currentListener === null || beacon_ids.length === 0) {
      return;
    }

    // Revisit only after a beacon's previous connection has ended.
    let beaconId: string | undefined;
    for (let attempt = 0; attempt < beacon_ids.length; attempt += 1) {
      const candidate = beacon_ids[nextBeaconIndex % beacon_ids.length]!;
      nextBeaconIndex += 1;
      if (!activeConnections.has(candidate)) {
        beaconId = candidate;
        break;
      }
    }
    if (beaconId === undefined) {
      return;
    }

    emit("CONNECTED", beaconId);
    const disconnectTimer = setTimeout(() => {
      activeConnections.delete(beaconId);
      emit("DISCONNECTED", beaconId);
      scheduleNextConnection();
    }, randomDelay(connectionDurationRangeMs));
    activeConnections.set(beaconId, disconnectTimer);

    // Other configured beacons can connect before this one disconnects.
    scheduleNextConnection();
  }

  function startFunction(nextListener: (event: BeaconConnectionEvent) => void) {
    stopTimer();
    currentListener = nextListener;
    connectNext();
  }

  function stopFunction() {
    stopTimer();
    currentListener = null;
  }

  const scanner: BeaconScanner = {
    start: startFunction,
    stop: stopFunction,
  };
  return scanner;

  function stopTimer() {
    if (nextConnectionTimer !== null) {
      clearTimeout(nextConnectionTimer);
      nextConnectionTimer = null;
    }
    for (const timer of activeConnections.values()) {
      clearTimeout(timer);
    }
    activeConnections.clear();
  }
}

/**
 * Create a deterministic scanner that replays the end-to-end fixture timeline.
 *
 * Events are rebased to the time scanning starts and emitted as confirmed
 * events. The initial reset runs once. If `patrolEvents` are provided, they
 * repeat after the reset and represent the ongoing patrol route.
 *
 * `stop` first emits DISCONNECTED for this phone's own beacons that are still
 * connected: a cancelled timer would otherwise leave their history pendings
 * open forever, because train beacons never reconcile against a server record.
 */
export function createFixtureBeaconScanner(
  events: readonly FixtureReplayEvent[] = INITIAL_RESET_EVENTS,
  speed = 10,
  patrolEvents: readonly FixtureReplayEvent[] = [],
): BeaconScanner {
  if (!Number.isFinite(speed) || speed <= 0) {
    throw new Error("Fixture replay speed must be greater than zero");
  }

  let timers: ReturnType<typeof setTimeout>[] = [];
  let currentListener: ((event: BeaconConnectionEvent) => void) | null = null;
  let replayGeneration = 0;
  // Beacons with an emitted CONNECTED and no DISCONNECTED yet, mapped to the
  // steward the connect was sent as, so stop can close this phone's own.
  const activeBeacons = new Map<string, string | undefined>();

  /** Return whether a replay event is sent as this phone. */
  function isOwnFixtureEvent(event: { android_id?: string }): boolean {
    return event.android_id === undefined || event.android_id === MOCK_ANDROID_ID;
  }

  function stop() {
    replayGeneration += 1;
    if (currentListener !== null) {
      for (const [beaconId, androidId] of activeBeacons) {
        if (!isOwnFixtureEvent({ android_id: androidId })) continue;
        currentListener({
          event: "DISCONNECTED",
          beacon_id: beaconId,
          android_id: androidId,
          timestamp: new Date().toISOString(),
        });
      }
    }
    activeBeacons.clear();
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers = [];
    currentListener = null;
  }

  function start(listener: (event: BeaconConnectionEvent) => void) {
    stop();
    currentListener = listener;
    const generation = replayGeneration;

    function scheduleBatch(
      batch: readonly FixtureReplayEvent[],
      onComplete: () => void,
    ) {
      if (currentListener === null || generation !== replayGeneration) {
        return;
      }

      const startedAt = Date.now();
      timers = batch.map((fixtureEvent) =>
        setTimeout(() => {
          if (fixtureEvent.event === "CONNECTED") {
            activeBeacons.set(fixtureEvent.beacon_id, fixtureEvent.android_id);
          } else {
            activeBeacons.delete(fixtureEvent.beacon_id);
          }
          currentListener?.({
            event: fixtureEvent.event,
            beacon_id: fixtureEvent.beacon_id,
            android_id: fixtureEvent.android_id,
            timestamp: new Date(
              startedAt + fixtureEvent.offsetMs / speed,
            ).toISOString(),
          });
        }, fixtureEvent.offsetMs / speed),
      );
      if (batch.length > 0) {
        timers.push(
          setTimeout(
            onComplete,
            Math.max(...batch.map((event) => event.offsetMs)) / speed + 1,
          ),
        );
      } else {
        onComplete();
      }
    }

    function schedulePatrolRound() {
      if (currentListener === null || generation !== replayGeneration) {
        return;
      }
      scheduleBatch(patrolEvents, schedulePatrolRound);
    }

    scheduleBatch(
      events,
      patrolEvents.length > 0
        ? () => {
            timers = [];
            schedulePatrolRound();
          }
        : () => {
            timers = [];
          },
    );
  }

  return {
    start,
    stop,
    eventsAreConfirmed: true,
    // replay events without an android_id are sent as this phone; events that
    // carry another mock steward's id man a train for the dashboard but are
    // not this phone's, so they stay out of its history
    isOwnEvent: isOwnFixtureEvent,
  };
}
