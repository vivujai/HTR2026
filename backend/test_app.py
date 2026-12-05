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
