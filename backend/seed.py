"""Reset the database and load demo data: "You" plus 3 sample users, 30 actions.

Run from the backend folder:  python seed.py
Dates are relative to today, so the app always looks alive on demo day.
"You" has a 4-day bus streak, so logging a bus trip live makes it day 5
and unlocks two badges. All users and actions here are labelled sample data.
"""
from datetime import date, timedelta

import app as canopy

SAMPLE_USERS = [  # name, zone (user 1 "You" is created by init_db in Zone 3)
    ("Ava (sample)", "Zone 1 - Bronte"),
    ("Liam (sample)", "Zone 3 - Old Oakville"),
    ("Noor (sample)", "Zone 5 - River Oaks"),
]

# user_id, days ago, action, km
ACTIONS = [
    # You: bus to school 4 days in a row, plus a refill
    (1, 4, "bus", 6), (1, 3, "bus", 6), (1, 2, "bus", 6), (1, 1, "bus", 6), (1, 2, "refill", 0),
    # Ava: keen cyclist in Bronte
    (2, 6, "bike", 5), (2, 5, "bike", 5), (2, 4, "bike", 5), (2, 3, "go_train", 30),
    (2, 3, "bike", 4), (2, 2, "bike", 5), (2, 1, "bike", 5), (2, 1, "errand", 0),
    (2, 0, "bike", 5), (2, 0, "refill", 0),
    # Liam: mixes walking and the bus, drove once
    (3, 6, "walk", 2), (3, 5, "car", 8), (3, 4, "bus", 7), (3, 3, "walk", 2),
    (3, 2, "bus", 7), (3, 1, "errand", 0), (3, 0, "walk", 2),
    # Noor: GO Train commuter
    (4, 6, "go_train", 25), (4, 5, "go_train", 25), (4, 4, "walk", 1), (4, 3, "go_train", 25),
    (4, 2, "refill", 0), (4, 1, "go_train", 25), (4, 1, "errand", 0), (4, 0, "bus", 4),
]


def seed():
    canopy.DB_FILE.unlink(missing_ok=True)
    client = canopy.app.test_client()
    with canopy.app.app_context():
        canopy.init_db()
    for name, zone in SAMPLE_USERS:
        client.post("/api/users", json={"name": name, "zone": zone})
    statuses = {1: "Bus to school all week", 2: "Biking along the lake", 3: "Walking when it's dry", 4: "GO Train to Union"}
    for user_id, status in statuses.items():
        client.put(f"/api/profile/{user_id}", json={"status": status})
    for friend_id in (2, 3):  # "You" starts with two friends
        client.post("/api/friends/1", json={"friend_id": friend_id})
    for user_id, days_ago, action, km in ACTIONS:
        day = (date.today() - timedelta(days=days_ago)).isoformat()
        r = client.post("/api/log", json={"user_id": user_id, "action": action, "km": km, "day": day})
        assert r.status_code == 201, r.get_json()
    print(f"Seeded {len(SAMPLE_USERS)} sample users and {len(ACTIONS)} actions.")
    for z in client.get("/api/leaderboard").get_json()["zones"]:
        print(f"  {z['zone']}: {z['kg_week']} kg this week, Green Index {z['green_index']}")


if __name__ == "__main__":
    seed()
