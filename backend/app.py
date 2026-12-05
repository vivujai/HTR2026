"""CanopyQuest API: Flask + SQLite. Also serves the app in web/ (the Expo web export).

Run from the backend folder:  python app.py   then open http://localhost:5000
"""
import os
import re
import sqlite3
from datetime import date, timedelta
from pathlib import Path

from flask import Flask, Response, g, jsonify, request

import impact

ROOT = Path(__file__).resolve().parent.parent
DB_FILE = Path(os.environ.get("CANOPY_DB", Path(__file__).resolve().parent / "canopy.db"))  # main.py moves it on Vercel
# Teams for the weekly quest. Nobody maps them any more: they are just names.
ZONES = ["Zone 1 - Bronte", "Zone 2 - Glen Abbey", "Zone 3 - Old Oakville",
         "Zone 4 - West Oak Trails", "Zone 5 - River Oaks", "Zone 6 - Iroquois Ridge"]
HOME_ZONE = ZONES[2]  # new users start here
XP_PER_LEVEL = int(impact.FACTORS["xp_per_level"])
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
    ("xp_500", "500 XP Club", "Earn 500 XP", lambda s: s["xp"] >= 500),
]

app = Flask(__name__, static_folder=str(ROOT / "web"), static_url_path="")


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
            xp INTEGER NOT NULL DEFAULT 0,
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
    # Databases from before XP: add the column and work XP out from the saved kg.
    if "xp" not in {row[1] for row in conn.execute("PRAGMA table_info(actions)")}:
        conn.execute("ALTER TABLE actions ADD COLUMN xp INTEGER NOT NULL DEFAULT 0")
        conn.execute("UPDATE actions SET xp = CAST(ROUND(kg_avoided * ?) AS INTEGER)",
                     (impact.FACTORS["xp_per_kg_co2e"],))
    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        conn.execute("INSERT INTO users (name, zone) VALUES (?, ?)", ("You", HOME_ZONE))
    # Databases from the GTA-city map used city names as zones: move those users to the home zone.
    conn.execute(f"UPDATE users SET zone = ? WHERE zone NOT IN ({','.join('?' * len(ZONES))})",
                 (HOME_ZONE, *ZONES))
    conn.commit()


# ---------- helpers ----------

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
        "SELECT COALESCE(SUM(xp), 0), COUNT(*) FROM actions WHERE user_id = ?", (user_id,)
    ).fetchone()
    green_days = {r[0] for r in conn.execute(
        "SELECT DISTINCT day FROM actions WHERE user_id = ? AND action != 'car'", (user_id,))}
    per_day = dict(conn.execute(
        "SELECT day, SUM(xp) FROM actions WHERE user_id = ? AND day >= ? GROUP BY day",
        (user_id, week_start())).fetchall())
    week = []
    for i in range(6, -1, -1):
        d = (date.today() - timedelta(days=i)).isoformat()
        week.append({"day": d, "xp": per_day.get(d, 0)})
    counts = conn.execute("""
        SELECT SUM(action != 'car'), SUM(action IN ('bus', 'go_train'))
        FROM actions WHERE user_id = ?""", (user_id,)).fetchone()
    total_xp = total[0]
    lvl = impact.level(total_xp)
    stats = {
        "user": dict(user),
        "xp": total_xp,
        "actions": total[1],
        "green_actions": counts[0] or 0,
        "transit_trips": counts[1] or 0,
        "streak": car_free_streak(green_days),
        "level": lvl,
        "level_start_xp": (lvl - 1) * XP_PER_LEVEL,
        "next_level_xp": lvl * XP_PER_LEVEL,
        "week": week,
    }
    stats["badges"] = [{"id": b, "name": n, "how": h, "unlocked": test(stats)}
                       for b, n, h, test in BADGES]
    return stats


def zone_xp_week():
    """XP each zone earned in the last 7 days, e.g. {"Zone 5 - River Oaks": 1471, ...}."""
    rows = dict(db().execute("""
        SELECT u.zone, SUM(a.xp) FROM actions a JOIN users u ON u.id = a.user_id
        WHERE a.day >= ? GROUP BY u.zone""", (week_start(),)).fetchall())
    return {z: rows.get(z, 0) for z in ZONES}


# ---------- API ----------

@app.get("/")
def home():
    return app.send_static_file("index.html")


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
    """Your friends with their streak, level and XP."""
    ids = [r[0] for r in db().execute("SELECT friend_id FROM friends WHERE user_id = ?", (user_id,))]
    friends = []
    for fid in ids:
        s = user_stats(fid)
        friends.append({**s["user"], "streak": s["streak"], "level": s["level"], "xp": s["xp"]})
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
    rows = db().execute("""SELECT action, km, xp, day FROM actions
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
        xp = impact.xp(kg)
    except (TypeError, ValueError) as err:
        return jsonify(error=str(err)), 400
    if km > 500:
        return jsonify(error="Distance looks too big (max 500 km)"), 400
    if user_stats(user_id) is None:
        return jsonify(error="Unknown user"), 404
    db().execute("INSERT INTO actions (user_id, action, km, kg_avoided, xp, day) VALUES (?, ?, ?, ?, ?, ?)",
                 (user_id, action, km, kg, xp, day))
    db().commit()
    return jsonify(xp=xp, stats=user_stats(user_id)), 201


@app.get("/api/stats/<int:user_id>")
def stats(user_id):
    s = user_stats(user_id)
    return (jsonify(s), 200) if s else (jsonify(error="Unknown user"), 404)


@app.get("/api/leaderboard")
def leaderboard():
    """Players ranked by XP earned in the last 7 days."""
    people = db().execute("""
        SELECT u.id, u.name, u.zone, COALESCE(SUM(a.xp), 0) AS xp_week
        FROM users u LEFT JOIN actions a ON a.user_id = u.id AND a.day >= ?
        GROUP BY u.id ORDER BY xp_week DESC, u.id""", (week_start(),)).fetchall()
    return jsonify(users=[dict(p) for p in people])


@app.get("/api/challenge/<int:user_id>")
def challenge(user_id):
    """Weekly quest: your zone's car-free actions in the last 7 days, and how far it is from the leading zone."""
    user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if user is None:
        return jsonify(error="Unknown user"), 404
    done = db().execute("""
        SELECT COUNT(*) FROM actions a JOIN users u ON u.id = a.user_id
        WHERE u.zone = ? AND a.action != 'car' AND a.day >= ?""",
        (user["zone"], week_start())).fetchone()[0]
    xp = zone_xp_week()
    leader = max(ZONES, key=lambda z: xp[z])
    return jsonify(zone=user["zone"], done=done, goal=CHALLENGE_GOAL, xp_week=xp[user["zone"]],
                   leader=leader, xp_behind_leader=xp[leader] - xp[user["zone"]])


@app.get("/api/export.xlsx")
def export_excel():
    """Download all logs and the factors sheet as an Excel file."""
    import export  # imported here so the rest of the app runs even without openpyxl
    rows = db().execute("""
        SELECT a.day, u.name, u.zone, a.action, a.km, a.xp, a.kg_avoided
        FROM actions a JOIN users u ON u.id = a.user_id ORDER BY a.day, a.id""").fetchall()
    return Response(
        export.build_workbook([dict(r) for r in rows]),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=canopyquest.xlsx"},
    )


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
