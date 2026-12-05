# CanopyQuest

An eco-habit tracker for Oakville, built at Hack The Ridge 2026. Log a bus, bike or walk trip, a refill or a car-free errand, and watch your neighbourhood's CO2e avoided, car-free streak and Green Index climb on a zone map.

The plan, task list and sources live in the team's organizer doc. Tasks are tracked as GitHub issues (labels P0/P1/P2 and FE/BE/CV/DR).

## Folder layout

| Folder | What goes there |
|---|---|
| `backend/` | Flask API (`app.py`), impact engine (`impact.py`), tests, SQLite database |
| `frontend/` | Plain HTML, CSS and JS pages (logging screen, dashboard, zone map) |
| `data/` | `factors.csv` (every impact number with its source) and zone map data |
| `notebooks/` | Charts and scratch work for the pitch |

## Run it on your laptop

Needs Python 3.11 or newer.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Team rules: merge to `main` only when the app still runs, and demo from `main`.

## Run the impact tests

```bash
cd backend
pytest
```
