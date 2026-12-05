import app as canopy


def make_client(tmp_path):
    canopy.app.config["DB_FILE"] = tmp_path / "test.db"
    with canopy.app.app_context():
        canopy.init_db()
    return canopy.app.test_client()


def test_log_updates_stats_and_zone(tmp_path):
    c = make_client(tmp_path)
    r = c.post("/api/log", json={"user_id": 1, "action": "bus", "km": 6})
    assert r.status_code == 201
    stats = r.get_json()["stats"]
    assert stats["kg_avoided"] > 0 and stats["streak"] == 1
    zone = next(z for z in c.get("/api/zones").get_json() if z["zone"] == stats["user"]["zone"])
    assert zone["kg_week"] == stats["kg_avoided"]
    assert c.get("/api/leaderboard").get_json()["users"][0]["kg_week"] == stats["kg_avoided"]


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
    c.post("/api/log", json={"action": "bike", "km": 60})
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


def test_scan_endpoint(tmp_path):
    import shutil
    import pytest
    if shutil.which("tesseract") is None:
        pytest.skip("Tesseract not installed")
    c = make_client(tmp_path)
    photo = canopy.ROOT / "data" / "sample_receipts" / "presto_bus.png"
    with open(photo, "rb") as f:
        r = c.post("/api/scan", data={"image": (f, "receipt.png")})
    assert r.status_code == 200 and r.get_json()["action"] == "bus"
    assert c.post("/api/scan").status_code == 400


def test_zone_estimates(tmp_path):
    c = make_client(tmp_path)
    for z in c.get("/api/zones").get_json():
        assert z["cooling_c"] > 0 and z["stormwater_l"] > 0
    zones = {z["zone"]: z for z in c.get("/api/zones").get_json()}
    # Values straight from StatCan table 38-10-0149-01, 2021 column
    assert zones["Milton"]["green_pct"] == 65.8 and zones["Milton"]["ndvi"] == 0.5383
    assert zones["Oakville"]["green_pct"] == zones["Toronto"]["green_pct"] == 67.2  # same population centre
    assert zones["Oakville"]["green_pct_by_year"]["2016"] == 55.4
    # a 1 km x 1 km square at Oakville's latitude is about 1,000,000 m2
    lat = 43.45
    side = 1000 / 110_540
    width = 1000 / (111_320 * canopy.math.cos(canopy.math.radians(lat)))
    ring = [[0, lat], [width, lat], [width, lat + side], [0, lat + side], [0, lat]]
    assert abs(canopy.area_m2(ring) - 1_000_000) < 5_000


def test_challenge_counts_zone_team(tmp_path):
    c = make_client(tmp_path)
    friend = c.post("/api/users", json={"name": "Friend", "zone": "Oakville"}).get_json()
    rival = c.post("/api/users", json={"name": "Rival", "zone": "Burlington"}).get_json()
    c.post("/api/log", json={"user_id": 1, "action": "bus", "km": 6})
    c.post("/api/log", json={"user_id": friend["id"], "action": "walk", "km": 1})
    c.post("/api/log", json={"user_id": friend["id"], "action": "car", "km": 9})
    c.post("/api/log", json={"user_id": rival["id"], "action": "bike", "km": 20})
    ch = c.get("/api/challenge/1").get_json()
    assert ch["done"] == 2 and ch["goal"] == 25
    assert ch["leader"] == "Burlington" and ch["kg_behind_leader"] > 0


def test_whatif_endpoint(tmp_path):
    c = make_client(tmp_path)
    c.post("/api/log", json={"action": "bus", "km": 6})
    r = c.get("/api/whatif?pct=20").get_json()
    assert r["after_kg"] > r["before_kg"]
    assert c.get("/api/whatif?pct=abc").status_code == 400


def test_excel_export(tmp_path):
    from io import BytesIO
    from openpyxl import load_workbook
    c = make_client(tmp_path)
    c.post("/api/log", json={"action": "bus", "km": 6})
    r = c.get("/api/export.xlsx")
    assert r.status_code == 200
    wb = load_workbook(BytesIO(r.data))
    assert wb["Logs"].max_row == 2 and wb["Logs"]["D2"].value == "bus"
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
    friend = c.post("/api/users", json={"name": "Sam", "zone": "Burlington"}).get_json()
    c.post("/api/log", json={"user_id": friend["id"], "action": "bike", "km": 5})
    friends = c.post("/api/friends/1", json={"friend_id": friend["id"]}).get_json()
    assert friends[0]["name"] == "Sam" and friends[0]["streak"] == 1
    assert c.post("/api/friends/1", json={"friend_id": 1}).status_code == 400
    assert c.delete(f"/api/friends/1/{friend['id']}").get_json() == []
    c.post("/api/log", json={"action": "bus", "km": 6})
    assert c.get("/api/actions/1").get_json()[0]["action"] == "bus"


def test_old_database_gets_profile_columns(tmp_path):
    import sqlite3
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, zone TEXT NOT NULL)")
    conn.execute("INSERT INTO users (name, zone) VALUES ('Old', 'Zone 1 - Bronte')")
    conn.commit()
    conn.close()
    canopy.app.config["DB_FILE"] = path
    with canopy.app.app_context():
        canopy.init_db()
    profile = canopy.app.test_client().get("/api/profile/1").get_json()
    assert profile["status"] == ""
    assert profile["zone"] == "Oakville"  # old Oakville neighbourhood zones move to the Oakville city zone
