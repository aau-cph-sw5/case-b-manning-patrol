"""Demo helper: reset the dev database, set the shift start to now, run the dev server.

The script first runs ``uv run reset-db`` so every demo starts from a clean
database, then rewrites ``src/data/shifts.v1.json`` *before* launching
``uv run dev`` — the shift schedule is read once at app startup. The running
server then computes manning and coverage percentages with ``running_time``
starting now, so a mock demo (whose patrol round mans about 70% of the trains
from offset 0) shows about 70% manning from the first seconds instead of a
percentage diluted over the hours since midnight. The original file is
restored when the server stops, so the working tree stays clean.

If something already listens on port 8000 the script refuses to start another
server: an already-running server has the old schedule loaded, and a second
server would fail to bind the port anyway.
"""

import json
import socket
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

API_DIR = Path(__file__).resolve().parent.parent
SHIFTS_FILE = API_DIR / "src" / "data" / "shifts.v1.json"
PORT = 8000


def port_in_use() -> bool:
    """Return True when something already listens on the dev server port."""
    try:
        with socket.create_connection(("localhost", PORT), timeout=1):
            return True
    except OSError:
        return False


def main() -> int:
    """Reset the database, set the shift start to now, run the dev server."""
    if port_in_use():
        print(f"port {PORT} is already in use; stop the running dev server first")
        return 1

    reset = subprocess.run(["uv", "run", "reset-db"], cwd=API_DIR, check=False)
    if reset.returncode != 0:
        print("database reset failed; not starting the demo server")
        return reset.returncode

    original = SHIFTS_FILE.read_text(encoding="utf-8")
    shifts = json.loads(original)
    now = datetime.now(ZoneInfo(shifts["timezone"]))
    shifts["night_shift"]["start"] = now.strftime("%H:%M")
    shifts["version"] = f"{now:%Y-%m-%d}.1"
    SHIFTS_FILE.write_text(json.dumps(shifts, indent=2) + "\n", encoding="utf-8")
    print(
        f"shift start set to {shifts['night_shift']['start']} "
        f"({shifts['timezone']}), version {shifts['version']}"
    )

    try:
        return subprocess.run(["uv", "run", "dev"], cwd=API_DIR, check=False).returncode
    except KeyboardInterrupt:
        return 130
    finally:
        SHIFTS_FILE.write_text(original, encoding="utf-8")
        print(f"restored {SHIFTS_FILE.name}")


if __name__ == "__main__":
    sys.exit(main())
