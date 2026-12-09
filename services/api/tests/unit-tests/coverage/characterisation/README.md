# Coverage characterisation tests

These tests pin what the B-007 coverage computation
(`CoverageService.compute_coverage_reports`) **does today**, so a future
change cannot alter its results without anyone noticing. They sit next to the
rule tests in `../`, which say what coverage *should* be. These tests record
the whole observable result instead.

**Keep these tests green before you change anything in coverage:** the
coverage window, qualifying thresholds, interval building, shift clipping,
adjustments or the event log.

## Files

| File | What it is |
|---|---|
| `shift_fixture.v1.json` | The input: a synthetic night shift with two stewards, three stations and five patrol areas. `notes` says what each area goes through. |
| `expected_coverage.v1.json` | The recorded result (the snapshot). |
| `test_coverage_characterisation.py` | Replays the fixture and compares the result with the snapshot. |

The fixture contains the scenarios of the B-025 simulator fixture:
- a gap over the hourly requirement;
- two areas observed at once;
- a connection that drops and returns within seconds.

It also contains the edges of the B-007 rule:
- visits just below and exactly at the 10 s platform and 20 s concourse thresholds;
- two stewards overlapping in one area;
- a session stop closing open visits;
- a visit still open at the end;
- an area never visited;
- a supervisor correction;
- events that reach the server late (`received`).

## What is recorded

The computation is evaluated at 392 moments through the shift: every five
minutes, plus the seconds around every event and correction, around the
moments a visit could qualify, and around the moments an area could become
overdue. For every station and area, `timeline` keeps the visible state
**only where it changes**:
- `covered_now`
- `status`
- `last_covered_at`
- `overdue_at`
- `stewards_now`
- the overdue `episodes`

`as_known_at` holds the end-of-shift state as the server knew it at three
moments (`known_at`), which covers late events and corrections. A second test
checks that storing the events in reverse order gives the same result.

The timeline also records some behaviour you may not expect:
- A visit that never disconnects keeps its area covered until the session
  stops (B-C after 01:50).
- A steward counts in `stewards_now` from the moment they connect, before the
  visit qualifies.
- An area turns overdue one second *after* `overdue_at`, not at it.

## When the test fails

The failure names each station or area whose timeline changed.

- **The change was not intended:** fix the code, not the snapshot.
- **The change was intended:** regenerate the snapshot, then review its diff
  in the pull request like code:

  ```bash
  UPDATE_COVERAGE_SNAPSHOT=1 uv run pytest tests/unit-tests/coverage/characterisation
  ```

To change the *scenario*, never edit `shift_fixture.v1.json` in place. Add
`shift_fixture.v2.json` with its own snapshot, so the old pin stays valid
while it is still true.
