# CanopyQuest

An eco-habit tracker for Oakville, built at Hack The Ridge 2026. Log a bus, bike or walk trip, a refill or a car-free errand, and watch your neighbourhood's CO2e avoided, car-free streak and Green Index climb on a zone map.

The plan, task list and sources live in the team's organizer doc. Tasks are tracked as GitHub issues (labels P0/P1/P2 and FE/BE/CV/DR).

## Folder layout

| Folder | What goes there |
|---|---|
| `backend/` | Flask API (`app.py`), impact engine (`impact.py`), tests, SQLite database |
| `frontend/` | Plain HTML, CSS and JS pages (logging screen, dashboard, zone map) |
| `mobile/` | React Native app (Expo): the same four tabs as a native phone app |
| `data/` | `factors.csv` (every impact number with its source) and zone map data |
| `notebooks/` | Charts and scratch work for the pitch |
| `docs/` | Pitch and 90-second demo script (`docs/pitch.md`) |

## Run it on your laptop

Needs Python 3.11 or newer.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Team rules: merge to `main` only when the app still runs, and demo from `main`.

## Webcam scan (OpenCV + Tesseract)

The scan reads a transit pass or refill receipt. It needs the free Tesseract OCR program:

- Windows: install from https://github.com/UB-Mannheim/tesseract/wiki
- Mac: `brew install tesseract`
- Linux: `sudo apt install tesseract-ocr`

Make 5 printable sample receipts in `data/sample_receipts/` (re-run on demo day so dates are today):

```bash
cd backend
python make_sample_receipts.py
```

If the scan fails, the page says so and you log the action by hand. Photos are never saved.

## 3D view and CAD model

The 3D zone view uses Three.js from a CDN, and the map uses OpenStreetMap tiles, so both need internet.
The bike rack in the 3D view is `frontend/models/bike_rack.glb`. Export your own Onshape or Tinkercad model to that path to replace it, or rebuild the coded one with `pip install trimesh` then `python make_bike_rack.py`.

## Run the tests

```bash
cd backend
pytest
```

## Run the app

```bash
cd backend
python app.py
```

To load the demo data first (resets the database): `python seed.py`

Then open http://localhost:5000. The database (`backend/canopy.db`) is created on first run with one user, "You". Delete the file to start fresh.

## Use it on a phone

CanopyQuest is a mobile web app: four tabs (Home, Map, Team, Profile) and a top bar, sized for phones.

1. Put the laptop and the phone on the same Wi-Fi.
2. On the laptop, run `python app.py --phone` in `backend/`.
3. Find the laptop's IP address (Windows: `ipconfig`, Mac: System Settings > Wi-Fi > Details) and open `http://<that IP>:5000` on the phone.
4. Add it to the home screen: Safari > Share > Add to Home Screen, or Chrome > menu > Add to Home screen. It opens full screen with the CanopyQuest icon.

On the phone, **Scan pass or receipt** opens the phone's camera. The live webcam button only works on the laptop itself, because browsers only allow a live camera on `localhost` or HTTPS.
`--phone` turns Flask's debug mode off on purpose, so its debugger is never reachable from other devices.

## Native phone app (React Native + Expo)

`mobile/` is the same app rebuilt in React Native: top bar, then Home, Map, Team and Profile tabs. It talks to the same Flask server.

1. On the laptop, run `python app.py --phone` in `backend/` (same Wi-Fi as the phone).
2. Install Node.js 20 or newer, then:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```
3. Install **Expo Go** on the phone and scan the QR code (iPhone: with the Camera app). Expo Go must support SDK 58, so update it from the store first.
4. In the app, type the laptop's address, for example `192.168.1.42:5000`, and tap Connect. Change it later in Profile > Settings.

The map and 3D view are web pages (`frontend/map-embed.html`, `frontend/view3d-embed.html`) shown inside the app, so they need internet for map tiles and Three.js. If the QR code does not connect, try `npx expo start --tunnel`.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/meta` | Action types and zone names |
| GET | `/api/users` | All users |
| POST | `/api/users` | Add a user: `{"name": "Ava", "zone": "Zone 1 - Bronte"}` |
| POST | `/api/log` | Log an action: `{"user_id": 1, "action": "bus", "km": 6}` (optional `"day": "2026-12-05"`) |
| GET | `/api/stats/<user_id>` | CO2e avoided, car-free streak, level, last 7 days |
| GET | `/api/leaderboard` | Users and zones ranked by CO2e avoided this week |
| GET | `/api/challenge/<user_id>` | Your zone's car-free week progress |
| GET | `/api/whatif?pct=20` | Weekly CO2e if 20% more bus trips were taken |
| POST | `/api/scan` | Read a pass or receipt photo (`image` field) |
| GET | `/api/export.xlsx` | Excel file with all logs and factors |
| GET | `/api/zones` | Each zone's CO2e this week and Green Index (0 to 100) |

Actions: `bus`, `go_train`, `bike`, `walk`, `car`, `refill`, `errand`. Zones are approximate demo areas in `data/zones.geojson`, not official ward boundaries.
