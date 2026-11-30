# Shift Summary API

Backend API contract for a summary of one completed shift.

## Endpoint

- `GET /api/v2/shift-summary?day={YYYY-MM-DD}` - Summary of the shift starting
  on the specified local date ([ShiftSummaryResponse])

## Implementation Notes

- `day` is required and is the local date (Europe/Copenhagen) on which the
  shift started. The endpoint returns `400` if the selected shift has not
  finished.
- The summary is reconstructed from the stored shift data when requested.
  `report_generated_at` is the time the response summary was generated.
- `shift_started_at` and `shift_finished_at` are the scheduled shift
  boundaries.
- `manned_time_seconds` and `running_time_seconds` are summed across trains;
  they represent total train-time, not elapsed wall-clock time.
- `compliant_stations` and `overdue_stations` count stations by their
  reconstructed coverage status at the end of the shift.
- `overdue_station_events` contains one entry per station that became overdue
  during the shift. `overdue_at` is the earliest overdue time for that station
  in the shift. Stations that were already overdue before the shift are not
  included as new events.
- `buckets` groups overdue and at-risk episodes by the hour offset from shift
  start. `label` is the offset range (`"0:00-0:59"`, `"1:00-1:59"`, etc.);
  `overdue_count` and `at_risk_count` count episodes beginning in that hour.
  Buckets are included from hour zero through the latest hour with an episode,
  including zero-count hours between them. The list is empty if the shift has
  no episodes.
- Auth: requires the `shift_summary_view` permission, granted to the
  `controlRoomOperator` and `operations_administrator` roles. Requests without
  a bearer token receive `401`; authenticated users without the permission
  receive `403`.

## Data Models

### ShiftSummaryResponse

- `shift_date`: Date — local date on which the shift started
- `shift_started_at`: DateTime — scheduled shift start
- `shift_finished_at`: DateTime — scheduled shift end
- `report_generated_at`: DateTime — when this response summary was generated
- `manned_time_seconds`: integer — total train manned time during the shift
- `running_time_seconds`: integer — total train running time during the shift
- `compliant_stations`: integer — number of stations compliant at shift end
- `overdue_stations`: integer — number of stations overdue at shift end
- `overdue_station_events`: OverdueStationEvent[]
- `buckets`: DurationBucket[]

### OverdueStationEvent

- `station_name`: string — station name
- `overdue_at`: DateTime — earliest time the station became overdue during the
  shift

### DurationBucket

- `label`: string — hour-offset interval from shift start
- `overdue_count`: integer — overdue episodes beginning in the interval
- `at_risk_count`: integer — at-risk episodes beginning in the interval
