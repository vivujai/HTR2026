# CanopyQuest

A gamified eco-habit app for Oakville students, built at Hack The Ridge 2026. Log a bus, GO Train, bike or walk trip, a refill or a car-free errand, and earn XP: 100 XP for every 1 kg CO2e avoided versus driving. Level up, unlock badges and race other zones in a weekly car-free quest.

The plan, task list and sources live in the team's organizer doc. Tasks are tracked as GitHub issues (labels P0/P1/P2 and FE/BE/DR).

## Folder layout

| Folder | What goes there |
|---|---|
| `backend/` | Flask API (`app.py`), impact engine (`impact.py`), tests, SQLite database |
| `mobile/` | The app: React Native with Expo, for phones and the web |
| `web/` | The app's website build (made from `mobile/`). Flask serves it. Committed, so no Node is needed to run the app |
| `data/` | `factors.csv`: every impact number and the XP settings, each with its source |
| `docs/` | Pitch and 90-second demo script (`docs/pitch.md`) |
| `main.py` | Entry point for Vercel |

## Run it on your laptop (Python only, no Node)

Needs Python 3.11 or newer.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
python -m pip install -r requirements.txt
cd backend
python seed.py                   # optional: demo data
python app.py
```

Open http://localhost:5000. The database (`backend/canopy.db`) is created on first run with one user, "You". Delete the file to start fresh.

To open it on a phone on the same Wi-Fi, run `python app.py --phone` instead, find the laptop's IP address (Windows: `ipconfig`, Mac: System Settings > Wi-Fi > Details) and open `http://<that IP>:5000` on the phone. Add it to the home screen from the browser menu.

Run the tests: `cd backend` then `python -m pytest -q`.

## Change the app (needs Node.js 20 or newer)

The screens are in `mobile/`. After a change, rebuild the website that Flask and Vercel serve, and commit `web/` with it:

```bash
cd mobile
npm install
npm run export        # writes ../web
```

To try it in Expo Go on a phone instead, run `npx expo start` and scan the QR code. Expo Go must support SDK 58. It calls the Vercel site by default. To use your laptop's server instead, run `EXPO_PUBLIC_API_URL=http://<laptop IP>:5000 npx expo start` (Windows PowerShell: `$env:EXPO_PUBLIC_API_URL="http://<laptop IP>:5000"; npx expo start`) together with `python app.py --phone`.

## Hosting on Vercel

`main.py` runs the Flask app, and Vercel redeploys on every push to `main`. Vercel's disk is read-only except `/tmp`, so the SQLite database lives in `/tmp` and resets to the demo data each time the server restarts. A hosted database is needed for real data that lasts.

## How XP works

- 100 XP for each 1 kg CO2e avoided versus driving, rounded to a whole number per log. Car trips avoid nothing, so they earn 0 XP.
- One level for every 500 XP.
- Both numbers are team proposals in `data/factors.csv` (`xp_per_kg_co2e`, `xp_per_level`).
- Badges: First Step, On a Roll (3-day streak), Car-Free Week (5-day streak), Transit Regular (5 bus or GO trips), 500 XP Club.
- The weekly quest: 25 car-free actions by your zone in 7 days.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/meta` | Action types and zone names |
| GET | `/api/users` | All users |
| POST | `/api/users` | Add a user: `{"name": "Ava", "zone": "Zone 1 - Bronte"}` |
| POST | `/api/log` | Log an action: `{"user_id": 1, "action": "bus", "km": 6}` (optional `"day": "2026-12-05"`). Returns `xp` and `stats` |
| GET | `/api/stats/<user_id>` | XP, level, car-free streak, XP for the last 7 days, badges |
| GET | `/api/actions/<user_id>` | Latest logs with XP |
| GET | `/api/leaderboard` | Players ranked by XP earned in the last 7 days |
| GET | `/api/challenge/<user_id>` | Your zone's weekly quest and how many XP it is behind the leader |
| GET | `/api/export.xlsx` | Excel file with all logs (with XP) and the factors sheet |
| GET, PUT | `/api/profile/<user_id>` | Name, zone, status, email, phone, picture (not used by the app yet) |
| GET, POST, DELETE | `/api/friends/<user_id>` | Friends list (not used by the app yet) |

Actions: `bus`, `go_train`, `bike`, `walk`, `car`, `refill`, `errand`. Zones are 6 team names, not map areas.
