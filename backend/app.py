"""CanopyQuest API: Flask + SQLite.

Run from the backend folder:  python app.py   then open http://localhost:5000
"""
import csv
import json
import math
import os
import re
import sqlite3
from datetime import date, timedelta
from pathlib import Path

from flask import Flask, Response, g, jsonify, request, send_from_directory

import impact
import simulate

ROOT = Path(__file__).resolve().parent.parent
DB_FILE = Path(os.environ.get("CANOPY_DB", Path(__file__).resolve().parent / "canopy.db"))  # main.py moves it on Vercel
ZONES_FILE = ROOT / "data" / "zones.geojson"
ZONE_SHAPES = json.loads(ZONES_FILE.read_text())["features"]
ZONES = [f["properties"]["name"] for f in ZONE_SHAPES]
HOME_ZONE = "Oakville"  # new users start here
GREENNESS_FILE = ROOT / "data" / "statcan_greenness_38100149.csv"
LEVEL_KG = 5  # game setting: one level per 5 kg CO2e avoided
CHALLENGE_GOAL = 25  # game setting: car-free actions a zone needs in 7 days

# Profile columns added for the mobile app. Email and phone are private: only /api/profile shows them.
PROFILE_COLUMNS = ["status", "email", "phone", "avatar"]
PUBLIC_USER = "id, name, zone, status, avatar"  # safe to show to other users
MAX_AVATAR_CHARS = 200_000  # a 128 px JPEG data URL is about 10 KB

# Badges: (id, name, how to earn it, test on the user's stats)
BADGES = [
    ("first_step", "First Step", "Log your first green action", lambda s: s["green_actions"] >= 1),
    ("streak_3", "On a Roll", "3-day car-free streak", lambda s: s["streak"] >= 3),
    ("streak_5", "Car-Free Week", "5-day car-free streak", lambda s: s["streak"] >= 5),
    ("transit_5", "Transit Regular", "5 bus or GO Train trips", lambda s: s["transit_trips"] >= 5),
    ("kg_5", "5 kg Club", "Avoid 5 kg CO2e", lambda s: s["kg_avoided"] >= 5),
]

app = Flask(__name__, static_folder=str(ROOT / "frontend"), static_url_path="")


# ---------- database ----------

def db():
    if "db" not in g:
        g.db = sqlite3.connect(app.config.get("DB_FILE", DB_FILE))
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_error):
    conn = g.pop("db", None)
    if conn:
        conn.close()


def init_db():
    conn = db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            zone TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS actions (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id),
            action TEXT NOT NULL,
            km REAL NOT NULL,
            kg_avoided REAL NOT NULL,
            day TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS friends (
            user_id INTEGER NOT NULL REFERENCES users(id),
            friend_id INTEGER NOT NULL REFERENCES users(id),
            PRIMARY KEY (user_id, friend_id)
        );
    """)
    # Older databases were made before the profile columns existed: add any that are missing.
    have = {row[1] for row in conn.execute("PRAGMA table_info(users)")}
    for col in PROFILE_COLUMNS:
        if col not in have:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col} TEXT NOT NULL DEFAULT ''")
    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        conn.execute("INSERT INTO users (name, zone) VALUES (?, ?)", ("You", HOME_ZONE))
    # Databases from before the GTA city zones used Oakville neighbourhoods ("Zone 3 - Old Oakville").
    conn.execute(f"UPDATE users SET zone = ? WHERE zone NOT IN ({','.join('?' * len(ZONES))})",
                 (HOME_ZONE, *ZONES))
    conn.commit()


# ---------- helpers ----------

def area_m2(ring):
    """Area of a [lng, lat] polygon ring in square metres (flat-earth shortcut, fine at city scale)."""
    lat0 = math.radians(sum(p[1] for p in ring) / len(ring))
    pts = [(p[0] * 111_320 * math.cos(lat0), p[1] * 110_540) for p in ring]
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:]))) / 2


def load_greenness(path=GREENNESS_FILE):
    """StatCan table 38-10-0149-01: {population centre: {"green_pct": {year: %}, "ndvi": {year: index}}}."""
    with open(path, encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    header = next(r for r in rows if r and r[0] == "Geography 5")
    years = header[2:]
    half = len(years) // 2  # first half: % green, second half: average NDVI
    out = {}
    for r in rows:
        if len(r) == len(header) and r[0] not in ("", "Geography 5"):
            out[r[0]] = {"green_pct": {int(y): float(v) for y, v in zip(years[:half], r[2:2 + half])},
                         "ndvi": {int(y): float(v) for y, v in zip(years[half:], r[2 + half:])}}
    return out


GREENNESS = load_greenness()


def zone_estimates():
    """StatCan greenness for each zone (via its population centre), plus cooling and stormwater from it."""
    out = {}
    for f in ZONE_SHAPES:
        centre = f["properties"]["population_centre"]
        g = GREENNESS[centre]
        year = max(g["green_pct"])
        pct = g["green_pct"][year]
        green_m2 = area_m2(f["geometry"]["coordinates"][0]) * pct / 100
        out[f["properties"]["name"]] = {
            "population_centre": centre,
            "greenness_year": year,
            "green_pct": pct,
            "ndvi": g["ndvi"][year],
            "green_pct_by_year": g["green_pct"],
            "cooling_c": impact.cooling_c(pct),
            "stormwater_l": impact.stormwater_l(green_m2),
        }
    return out


def week_start():
    return (date.today() - timedelta(days=6)).isoformat()


def car_free_streak(days_with_green_action):
    """Days in a row (ending today, or yesterday if nothing logged yet today) with a green action."""
    day = date.today()
    if day.isoformat() not in days_with_green_action:
        day -= timedelta(days=1)
    streak = 0
    while day.isoformat() in days_with_green_action:
        streak += 1
        day -= timedelta(days=1)
    return streak


def user_stats(user_id):
    conn = db()
    user = conn.execute(f"SELECT {PUBLIC_USER} FROM users WHERE id = ?", (user_id,)).fetchone()
    if user is None:
        return None
    total = conn.execute(
        "SELECT COALESCE(SUM(kg_avoided), 0), COUNT(*) FROM actions WHERE user_id = ?", (user_id,)
    ).fetchone()
    green_days = {r[0] for r in conn.execute(
        "SELECT DISTINCT day FROM actions WHERE user_id = ? AND action != 'car'", (user_id,))}
    per_day = dict(conn.execute(
        "SELECT day, SUM(kg_avoided) FROM actions WHERE user_id = ? AND day >= ? GROUP BY day",
        (user_id, week_start())).fetchall())
    week = []
    for i in range(6, -1, -1):
        d = (date.today() - timedelta(days=i)).isoformat()
        week.append({"day": d, "kg": round(per_day.get(d, 0), 3)})
    counts = conn.execute("""
        SELECT SUM(action != 'car'), SUM(action IN ('bus', 'go_train'))
        FROM actions WHERE user_id = ?""", (user_id,)).fetchone()
    kg = round(total[0], 3)
    stats = {
        "user": dict(user),
        "kg_avoided": kg,
        "actions": total[1],
        "green_actions": counts[0] or 0,
        "transit_trips": counts[1] or 0,
        "streak": car_free_streak(green_days),
        "level": 1 + int(kg // LEVEL_KG),
        "next_level_kg": (1 + int(kg // LEVEL_KG)) * LEVEL_KG,
        "week": week,
    }
    stats["badges"] = [{"id": b, "name": n, "how": h, "unlocked": test(stats)}
                       for b, n, h, test in BADGES]
    return stats


def zone_stats():
    rows = dict(db().execute("""
        SELECT u.zone, SUM(a.kg_avoided) FROM actions a JOIN users u ON u.id = a.user_id
        WHERE a.day >= ? GROUP BY u.zone""", (week_start(),)).fetchall())
    estimates = zone_estimates()
    return [{"zone": z,
             "kg_week": round(rows.get(z, 0), 3),
             "green_index": impact.green_index(rows.get(z, 0)),
             **estimates[z]} for z in ZONES]


# ---------- API ----------

@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.get("/data/zones.geojson")
def zones_geojson():
    return send_from_directory(ROOT / "data", "zones.geojson")


@app.get("/api/meta")
def meta():
    return jsonify(actions=impact.ACTIONS, trip_modes=impact.TRIP_MODES, zones=ZONES)


@app.get("/api/users")
def users():
    return jsonify([dict(r) for r in db().execute(f"SELECT {PUBLIC_USER} FROM users ORDER BY id")])


@app.post("/api/users")
def add_user():
    data = request.get_json(force=True)
    name = str(data.get("name", "")).strip()
    if not name or data.get("zone") not in ZONES:
        return jsonify(error="Need a name and a valid zone"), 400
    cur = db().execute("INSERT INTO users (name, zone) VALUES (?, ?)", (name[:40], data["zone"]))
    db().commit()
    return jsonify(id=cur.lastrowid, name=name[:40], zone=data["zone"]), 201


@app.get("/api/profile/<int:user_id>")
def get_profile(user_id):
    """Your own profile, including the private email and phone."""
    user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return (jsonify(dict(user)), 200) if user else (jsonify(error="Unknown user"), 404)


@app.put("/api/profile/<int:user_id>")
def update_profile(user_id):
    """Change name, zone, status, email, phone or picture. Only the fields sent change."""
    data = request.get_json(force=True)
    limits = {"name": 40, "status": 120, "email": 120, "phone": 30, "avatar": MAX_AVATAR_CHARS}
    changes = {}
    for field, limit in limits.items():
        if field in data:
            value = str(data[field]).strip()
            if len(value) > limit:
                return jsonify(error=f"{field} is too long"), 400
            changes[field] = value
    if "name" in changes and not changes["name"]:
        return jsonify(error="Name cannot be empty"), 400
    if changes.get("email") and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", changes["email"]):
        return jsonify(error="That email does not look right"), 400
    if changes.get("avatar") and not re.fullmatch(r"data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+",
                                                  changes["avatar"]):
        return jsonify(error="Picture must be an image"), 400
    if "zone" in data:
        if data["zone"] not in ZONES:
            return jsonify(error="Unknown zone"), 400
        changes["zone"] = data["zone"]
    if db().execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone() is None:
        return jsonify(error="Unknown user"), 404
    if changes:
        sets = ", ".join(f"{field} = ?" for field in changes)  # field names come from the lists above
        db().execute(f"UPDATE users SET {sets} WHERE id = ?", (*changes.values(), user_id))
        db().commit()
    return get_profile(user_id)


@app.get("/api/friends/<int:user_id>")
def list_friends(user_id):
    """Your friends with their streak, level and kg avoided."""
    ids = [r[0] for r in db().execute("SELECT friend_id FROM friends WHERE user_id = ?", (user_id,))]
    friends = []
    for fid in ids:
        s = user_stats(fid)
        friends.append({**s["user"], "streak": s["streak"], "level": s["level"], "kg_avoided": s["kg_avoided"]})
    return jsonify(friends)


@app.post("/api/friends/<int:user_id>")
def add_friend(user_id):
    friend_id = request.get_json(force=True).get("friend_id")
    if friend_id == user_id:
        return jsonify(error="You cannot add yourself"), 400
    found = db().execute("SELECT COUNT(*) FROM users WHERE id IN (?, ?)", (user_id, friend_id)).fetchone()[0]
    if found != 2:
        return jsonify(error="Unknown user"), 404
    db().execute("INSERT OR IGNORE INTO friends (user_id, friend_id) VALUES (?, ?)", (user_id, friend_id))
    db().commit()
    return list_friends(user_id)


@app.delete("/api/friends/<int:user_id>/<int:friend_id>")
def remove_friend(user_id, friend_id):
    db().execute("DELETE FROM friends WHERE user_id = ? AND friend_id = ?", (user_id, friend_id))
    db().commit()
    return list_friends(user_id)


@app.get("/api/actions/<int:user_id>")
def recent_actions(user_id):
    """Your latest logged actions, newest first (5 unless ?limit= says otherwise)."""
    limit = min(50, request.args.get("limit", 5, type=int))
    rows = db().execute("""SELECT action, km, kg_avoided, day FROM actions
                           WHERE user_id = ? ORDER BY day DESC, id DESC LIMIT ?""", (user_id, limit))
    return jsonify([dict(r) for r in rows])


@app.post("/api/log")
def log_action():
    data = request.get_json(force=True)
    action = data.get("action")
    try:
        user_id = int(data.get("user_id", 1))
        km = float(data.get("km") or 0)
        day = date.fromisoformat(data.get("day") or date.today().isoformat()).isoformat()
        kg = impact.kg_avoided(action, km)
    except (TypeError, ValueError) as err:
        return jsonify(error=str(err)), 400
    if km > 500:
        return jsonify(error="Distance looks too big (max 500 km)"), 400
    if user_stats(user_id) is None:
        return jsonify(error="Unknown user"), 404
    db().execute("INSERT INTO actions (user_id, action, km, kg_avoided, day) VALUES (?, ?, ?, ?, ?)",
                 (user_id, action, km, kg, day))
    db().commit()
    return jsonify(kg_avoided=kg, stats=user_stats(user_id)), 201


@app.post("/api/scan")
def scan_receipt():
    """Read a photo of a transit pass or refill receipt. The photo is not saved."""
    photo = request.files.get("image")
    if photo is None:
        return jsonify(error="Send a photo in the 'image' field"), 400
    try:
        import cv  # imported here so the rest of the app runs even without OpenCV/Tesseract
        result = cv.scan(photo.read())
    except Exception as err:  # OCR missing or unreadable photo: the user logs by hand instead
        return jsonify(error=f"Scan failed: {err}"), 500
    if result["parsed"] is None:
        return jsonify(error="No transit or refill words found. Try again or log it by hand.",
                       text=result["text"]), 422
    return jsonify(result["parsed"])


@app.get("/api/stats/<int:user_id>")
def stats(user_id):
    s = user_stats(user_id)
    return (jsonify(s), 200) if s else (jsonify(error="Unknown user"), 404)


@app.get("/api/leaderboard")
def leaderboard():
    people = db().execute("""
        SELECT u.id, u.name, u.zone, ROUND(COALESCE(SUM(a.kg_avoided), 0), 3) AS kg_week
        FROM users u LEFT JOIN actions a ON a.user_id = u.id AND a.day >= ?
        GROUP BY u.id ORDER BY kg_week DESC""", (week_start(),)).fetchall()
    zones = sorted(zone_stats(), key=lambda z: z["kg_week"], reverse=True)
    return jsonify(users=[dict(p) for p in people], zones=zones)


@app.get("/api/challenge/<int:user_id>")
def challenge(user_id):
    """Car-free week: your zone's team total of green actions in the last 7 days."""
    user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if user is None:
        return jsonify(error="Unknown user"), 404
    done = db().execute("""
        SELECT COUNT(*) FROM actions a JOIN users u ON u.id = a.user_id
        WHERE u.zone = ? AND a.action != 'car' AND a.day >= ?""",
        (user["zone"], week_start())).fetchone()[0]
    zones = sorted(zone_stats(), key=lambda z: z["kg_week"], reverse=True)
    mine = next(z for z in zones if z["zone"] == user["zone"])
    return jsonify(zone=user["zone"], done=done, goal=CHALLENGE_GOAL,
                   kg_week=mine["kg_week"], leader=zones[0]["zone"],
                   kg_behind_leader=round(zones[0]["kg_week"] - mine["kg_week"], 2))


@app.get("/api/whatif")
def what_if():
    """Weekly CO2e avoided (all users) if X% more bus trips were taken. ?pct=20"""
    try:
        pct = float(request.args.get("pct", 20))
    except ValueError:
        return jsonify(error="pct must be a number"), 400
    pct = min(200, max(0, pct))
    week_total = db().execute("SELECT COALESCE(SUM(kg_avoided), 0) FROM actions WHERE day >= ?",
                              (week_start(),)).fetchone()[0]
    bus_kms = [r[0] for r in db().execute(
        "SELECT km FROM actions WHERE action = 'bus' AND day >= ?", (week_start(),))]
    return jsonify(simulate.what_if_more_bus(week_total, bus_kms, pct))


@app.get("/api/export.xlsx")
def export_excel():
    """Download all logs and the factors sheet as an Excel file."""
    import export  # imported here so the rest of the app runs even without openpyxl
    rows = db().execute("""
        SELECT a.day, u.name, u.zone, a.action, a.km, a.kg_avoided
        FROM actions a JOIN users u ON u.id = a.user_id ORDER BY a.day, a.id""").fetchall()
    return Response(
        export.build_workbook([dict(r) for r in rows]),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=canopyquest.xlsx"},
    )


@app.get("/api/zones")
def zones():
    return jsonify(zone_stats())


with app.app_context():
    init_db()

if __name__ == "__main__":
    import sys
    if "--phone" in sys.argv:
        # Open to phones on the same Wi-Fi. Debug mode stays off: its debugger must never be reachable
        # from other devices.
        app.run(host="0.0.0.0", port=5000)
    else:
        app.run(debug=True)
