"""Vercel entrypoint: runs the Flask app in backend/app.py.

Vercel's disk is read-only except /tmp, so the database lives in /tmp. /tmp is wiped when the
server goes to sleep, so each fresh start loads the demo data again. Fine for a demo, not for real users.
Run locally as before: cd backend && python app.py
"""
import os
import sys
from pathlib import Path

os.environ.setdefault("CANOPY_DB", "/tmp/canopy.db")
fresh = not Path(os.environ["CANOPY_DB"]).exists()
sys.path.insert(0, str(Path(__file__).resolve().parent / "backend"))

import app as canopy  # noqa: E402

if fresh:
    import seed  # noqa: E402
    seed.seed()

app = canopy.app
