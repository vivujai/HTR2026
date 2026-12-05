import app as canopy


def make_client(tmp_path):
    canopy.app.config["DB_FILE"] = tmp_path / "test.db"
    with canopy.app.app_context():
        canopy.init_db()
    return canopy.app.test_client()


def test_log_gives_xp_and_updates_stats(tmp_path):
    c = make_client(tmp_path)
    r = c.post("/api/log", json={"user_id": 1, "action": "bus", "km": 6})
    assert r.status_code == 201
    body = r.get_json()
    assert body["xp"] == 32  # 0.321 kg CO2e avoided x 100, rounded
    stats = body["stats"]
    assert stats["xp"] == 32 and stats["streak"] == 1 and stats["level"] == 1
    assert stats["next_level_xp"] == 500 and stats["week"][-1]["xp"] == 32
    assert c.get("/api/leaderboard").get_json()["users"][0]["xp_week"] == 32


def test_levels_and_car_trip_xp(tmp_path):
    c = make_client(tmp_path)
    assert c.post("/api/log", json={"action": "car", "km": 10}).get_json()["xp"] == 0
    stats = c.post("/api/log", json={"action": "bike", "km": 40}).get_json()["stats"]  # 40 km x 0.1534 kg = 6.137 kg
    assert stats["xp"] == 614 and stats["level"] == 2
    assert stats["level_start_xp"] == 500 and stats["next_level_xp"] == 1000


def test_bad_log_is_rejected(tmp_path):
    c = make_client(tmp_path)
    assert c.post("/api/log", json={"action": "rocket", "km": 1}).status_code == 400
    assert c.post("/api/log", json={"action": "bus", "km": -1}).status_code == 400
    assert c.post("/api/log", json={"user_id": 99, "action": "bus", "km": 1}).status_code == 404


def test_streak_and_badges(tmp_path):
    from datetime import date, timedelta
    c = make_client(tmp_path)
    for i in range(5):  # bus every day for the last 5 days
        day = (date.today() - timedelta(days=i)).isoformat()
        r = c.post("/api/log", json={"action": "bus", "km": 6, "day": day})
    stats = r.get_json()["stats"]
    assert stats["streak"] == 5
    unlocked = {b["id"] for b in stats["badges"] if b["unlocked"]}
    assert unlocked == {"first_step", "streak_3", "streak_5", "transit_5"}
    c.post("/api/log", json={"action": "bike", "km": 60})  # 60 km: pushes XP past 500
    stats = c.get("/api/stats/1").get_json()
    assert all(b["unlocked"] for b in stats["badges"])


def test_car_day_does_not_count_for_streak(tmp_path):
    c = make_client(tmp_path)
    stats = c.post("/api/log", json={"action": "car", "km": 5}).get_json()["stats"]
    assert stats["streak"] == 0 and stats["green_actions"] == 0


def test_seed_runs(tmp_path, monkeypatch):
    import seed
    monkeypatch.setattr(canopy, "DB_FILE", tmp_path / "seed.db")
    canopy.app.config["DB_FILE"] = tmp_path / "seed.db"
    seed.seed()
    c = canopy.app.test_client()
    assert len(c.get("/api/users").get_json()) == 4
    assert c.get("/api/stats/1").get_json()["streak"] == 4


def test_challenge_counts_zone_team(tmp_path):
    c = make_client(tmp_path)
    friend = c.post("/api/users", json={"name": "Friend", "zone": "Zone 3 - Old Oakville"}).get_json()
    rival = c.post("/api/users", json={"name": "Rival", "zone": "Zone 1 - Bronte"}).get_json()
    c.post("/api/log", json={"user_id": 1, "action": "bus", "km": 6})
    c.post("/api/log", json={"user_id": friend["id"], "action": "walk", "km": 1})
    c.post("/api/log", json={"user_id": friend["id"], "action": "car", "km": 9})
    c.post("/api/log", json={"user_id": rival["id"], "action": "bike", "km": 20})
    ch = c.get("/api/challenge/1").get_json()
    assert ch["done"] == 2 and ch["goal"] == 25
    assert ch["leader"] == "Zone 1 - Bronte" and ch["xp_behind_leader"] > 0


def test_excel_export(tmp_path):
    from io import BytesIO
    from openpyxl import load_workbook
    c = make_client(tmp_path)
    c.post("/api/log", json={"action": "bus", "km": 6})
    r = c.get("/api/export.xlsx")
    assert r.status_code == 200
    wb = load_workbook(BytesIO(r.data))
    assert wb["Logs"].max_row == 2 and wb["Logs"]["D2"].value == "bus"
    assert wb["Logs"]["F1"].value == "XP earned" and wb["Logs"]["F2"].value == 32
    assert wb["Factors"]["A2"].value == "gasoline_kg_co2_per_l" and wb["Factors"]["B2"].value == 2.29


def test_profile_keeps_email_and_phone_private(tmp_path):
    c = make_client(tmp_path)
    r = c.put("/api/profile/1", json={"status": "Biking to school", "email": "me@example.com", "phone": "905-555-0100"})
    assert r.status_code == 200 and r.get_json()["email"] == "me@example.com"
    public = c.get("/api/users").get_json()[0]
    assert public["status"] == "Biking to school"
    assert "email" not in public and "phone" not in public
    assert "email" not in c.get("/api/stats/1").get_json()["user"]
    assert c.put("/api/profile/1", json={"email": "nope"}).status_code == 400
    assert c.put("/api/profile/1", json={"name": ""}).status_code == 400
    assert c.put("/api/profile/1", json={"avatar": "javascript:alert(1)"}).status_code == 400
    assert c.put("/api/profile/1", json={"zone": "Mars"}).status_code == 400
    assert c.put("/api/profile/1", json={"avatar": "data:image/png;base64,abc')\"><x>"}).status_code == 400
    assert c.put("/api/profile/1", json={"avatar": "data:image/jpeg;base64,/9j/4AAQ"}).status_code == 200


def test_friends_and_recent_actions(tmp_path):
    c = make_client(tmp_path)
    friend = c.post("/api/users", json={"name": "Sam", "zone": "Zone 1 - Bronte"}).get_json()
    c.post("/api/log", json={"user_id": friend["id"], "action": "bike", "km": 5})
    friends = c.post("/api/friends/1", json={"friend_id": friend["id"]}).get_json()
    assert friends[0]["name"] == "Sam" and friends[0]["streak"] == 1
    assert c.post("/api/friends/1", json={"friend_id": 1}).status_code == 400
    assert c.delete(f"/api/friends/1/{friend['id']}").get_json() == []
    c.post("/api/log", json={"action": "bus", "km": 6})
    assert c.get("/api/actions/1").get_json()[0]["action"] == "bus"


def test_old_database_gets_profile_columns_and_xp(tmp_path):
    import sqlite3
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, zone TEXT NOT NULL)")
    conn.execute("CREATE TABLE actions (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, action TEXT NOT NULL,"
                 " km REAL NOT NULL, kg_avoided REAL NOT NULL, day TEXT NOT NULL)")
    conn.execute("INSERT INTO users (name, zone) VALUES ('Old', 'Oakville')")  # a zone from the GTA map version
    conn.execute("INSERT INTO actions (user_id, action, km, kg_avoided, day) VALUES (1, 'bus', 6, 0.321, '2026-12-01')")
    conn.commit()
    conn.close()
    canopy.app.config["DB_FILE"] = path
    with canopy.app.app_context():
        canopy.init_db()
    c = canopy.app.test_client()
    profile = c.get("/api/profile/1").get_json()
    assert profile["status"] == "" and profile["zone"] == "Zone 3 - Old Oakville"
    assert c.get("/api/stats/1").get_json()["xp"] == 32


def test_site_is_served(tmp_path):
    c = make_client(tmp_path)
    assert b"CanopyQuest" in c.get("/").data  # web/index.html, the committed Expo web export
