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
