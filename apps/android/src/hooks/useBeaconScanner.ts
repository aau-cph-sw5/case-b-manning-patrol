/** React binding for a beacon scanner that forwards confirmed events to the backend. */
import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";

import { postConnectionEvent } from "@/api/postConnectionEvent";
import { BeaconEventService } from "@/services/BeaconEventService";
import {
  addPendingRecord,
  markPendingClosed,
  markPendingDisconnected,
  reopenProvisionalPending,
} from "@/state/pendingRecords";
import { notifyRecordsChanged } from "@/state/recordRefresh";
import { scanReducer } from "@/state/scanReducer";
import { showToast } from "@/state/toast";
import { initialScanState, type BeaconConnectionEvent } from "@/types/beacon";
import type { BeaconScanner } from "@/types/BeaconScanner";

/** True when the scanner reports the event as this phone's own connection. */
function isOwnEvent(scanner: BeaconScanner, event: BeaconConnectionEvent): boolean {
  return scanner.isOwnEvent?.(event) ?? true;
}

/**
 * Register or close the pending history placeholder for a confirmed event.
 *
 * Only the phone's own events become history entries; the scanner decides
 * which events are its own (the fixture replay sends some as other stewards).
 */
function trackConfirmedPending(
  scanner: BeaconScanner,
  event: BeaconConnectionEvent,
): void {
  if (!isOwnEvent(scanner, event)) {
    return;
  }
  if (event.event === "CONNECTED") {
    addPendingRecord(event.beacon_id, new Date(event.timestamp));
    return;
  }
  markPendingClosed(event.beacon_id, new Date(event.timestamp));
}

/**
 * Mirror the confirmation logic in the pending history at raw-event time.
 *
 * A raw disconnect provisionally closes the record (so its open timer stops
 * at the real disconnect, not after the confirmation delay), and a raw
 * reconnect re-opens it if the disconnect is never confirmed.
 */
function mirrorPendingAtRawEvent(
  scanner: BeaconScanner,
  event: BeaconConnectionEvent,
): void {
  if (!isOwnEvent(scanner, event)) {
    return;
  }
  if (event.event === "DISCONNECTED") {
    markPendingDisconnected(event.beacon_id, new Date(event.timestamp));
    return;
  }
  reopenProvisionalPending(event.beacon_id);
}

/** What {@link useBeaconScanner} returns. */
export type UseBeaconScannerResult = {
  /** Built from the raw scanner events, before any confirmation delay. */
  state: ReturnType<typeof scanReducer>;
  /** Start scanning. Calling it while scanning restarts the scanner with a fresh listener. */
  start: () => void;
  /** Stop scanning and drop every connect or disconnect still waiting for confirmation. */
  stop: () => void;
};

/**
 * Drive a beacon scanner and forward its confirmed events to the backend.
 *
 * Raw scanner events update `state` at once. Ordinary scanners pass through a
 * {@link BeaconEventService}, which confirms a connection after 3 s and a
 * disconnection after 10 s without reconnecting. Deterministic fixture
 * scanners can mark their events as confirmed to bypass those real-time
 * delays. Each confirmed event the scanner marks as this phone's own
 * ({@link BeaconScanner.isOwnEvent}) is registered as a pending history
 * placeholder before it is posted with {@link postConnectionEvent}; a failed
 * post is logged with `console.warn` and not retried.
 *
 * `start` and `stop` keep their identity across renders and always use the
 * latest `scanner`. On unmount the scanner is stopped and pending
 * confirmations are dropped.
 */
export function useBeaconScanner(scanner: BeaconScanner): UseBeaconScannerResult {
  const [state, dispatch] = useReducer(scanReducer, initialScanState);

  // the scanner changes identity between renders; keep the latest one for cleanup and
  // for start/stop, without re-creating the callbacks every render
  const scannerRef = useRef(scanner);

  const forwardConfirmedEvent = useCallback(
    (event: BeaconConnectionEvent) => {
      trackConfirmedPending(scanner, event);
      const message =
      event.event === "CONNECTED"
        ? `Forbundet til beacon`
        : `Afbrudt fra beacon`;
    showToast(message);

    postConnectionEvent(event)
      .then(() => {
        notifyRecordsChanged();
      })
      .catch((error: unknown) => {
        console.warn(`could not forward ${event.event} for ${event.beacon_id}:`, error);
      });
    },
    [scanner],
  );

  const eventService = useMemo(
    () => new BeaconEventService(forwardConfirmedEvent),
    [forwardConfirmedEvent],
  );

  useEffect(() => {
    scannerRef.current = scanner;
  }, [scanner]);

  const onEvent = useCallback((event: BeaconConnectionEvent) => {
    dispatch({ type: "EVENT_RECEIVED", event });
    mirrorPendingAtRawEvent(scannerRef.current, event);
    if (scannerRef.current.eventsAreConfirmed) {
      forwardConfirmedEvent(event);
    } else {
      eventService.handleEvent(event);
    }
  }, [eventService, forwardConfirmedEvent]);

  // stop scanning when the screen goes away, so no events reach a dead listener
  useEffect(() => {
    return () => {
      scannerRef.current.stop();
      eventService.reset();
    };
  }, [eventService]);

  const start = useCallback(() => {
    scannerRef.current.start(onEvent);
    dispatch({ type: "SCAN_STARTED" });
  }, [onEvent]);

  const stop = useCallback(() => {
    scannerRef.current.stop();
    eventService.reset();
    dispatch({ type: "SCAN_STOPPED" });
  }, [eventService]);

  return { state, start, stop };
}
