/** The interface every beacon scanner implements. */
import type { BeaconConnectionEvent } from "@/types/beacon";

/**
 * Watches for beacons around the phone and reports connect/disconnect as they
 * happen.
 *
 * The mock implementation stands in until real BLE scanning lands (it needs a
 * development build on a physical device: Expo Go and the Android emulator
 * have no Bluetooth).
 */
export type BeaconScanner = {
  /** Begin reporting events to the listener. Starting again replaces the previous listener. */
  start: (listener: (event: BeaconConnectionEvent) => void) => void;
  /** Stop scanning. No further events are reported after stop returns. */
  stop: () => void;
  /**
   * Whether emitted events have already passed beacon confirmation.
   *
   * Fixture replay uses this to send its deterministic timeline without
   * applying the random scanner's real-time confirmation delays.
   */
  eventsAreConfirmed?: boolean;
  /**
   * Whether an event is this device's own connection, so it belongs in the
   * local patrol history.
   *
   * Scanners that only ever report the phone's own connections can omit this
   * and every event counts as its own. The fixture replay implements it
   * because some of its events are sent as other mock stewards (to man trains
   * on the dashboard) and must not appear in this phone's history.
   */
  isOwnEvent?: (event: BeaconConnectionEvent) => boolean;
};
