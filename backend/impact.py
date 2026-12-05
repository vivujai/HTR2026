"""CanopyQuest impact engine.

Every number comes from data/factors.csv, never typed into this file,
so the same action always gives the same result.
"""
import csv
from pathlib import Path

FACTORS_FILE = Path(__file__).resolve().parent.parent / "data" / "factors.csv"

TRIP_MODES = ["bus", "go_train", "bike", "walk", "car"]
HABITS = ["refill", "errand"]
ACTIONS = TRIP_MODES + HABITS


def load_factors(path=FACTORS_FILE):
    """Read factors.csv into a dict like {"car_l_per_100km": 6.7, ...}."""
    with open(path, newline="", encoding="utf-8") as f:
        return {row["key"]: float(row["value"]) for row in csv.DictReader(f)}


FACTORS = load_factors()


def car_kg_per_km(factors=FACTORS):
    """kg CO2 for driving 1 km in the baseline car."""
    return factors["car_l_per_100km"] / 100 * factors["gasoline_kg_co2_per_l"]


def action_kg(action, km, factors=FACTORS):
    """kg CO2e the action itself produced."""
    if action == "bus":
        return km * factors["bus_kg_co2e_per_pkm"]
    if action == "go_train":
        return km * car_kg_per_km(factors) * factors["go_train_fraction_of_car"]
    if action in ("bike", "walk"):
        return km * factors["bike_walk_kg_co2e_per_km"]
    if action == "car":
        return km * car_kg_per_km(factors)
    if action in HABITS:
        return 0.0
    raise ValueError(f"Unknown action: {action}")


def kg_avoided(action, km=0, factors=FACTORS):
    """kg CO2e avoided compared with driving the baseline car.

    Trips compare with driving the same distance. A refill avoids one new
    plastic bottle. An errand avoids a car trip of errand_km.
    """
    if km < 0:
        raise ValueError("Distance cannot be negative")
    if action == "refill":
        saved = factors["refill_kg_co2e_avoided"]
    elif action == "errand":
        saved = factors["errand_km"] * car_kg_per_km(factors)
    else:
        saved = km * car_kg_per_km(factors) - action_kg(action, km, factors)
    return round(saved, 3)


def xp(kg, factors=FACTORS):
    """XP for a log: the kg CO2e avoided turned into a whole number of XP. Car trips avoid nothing, so 0."""
    return round(kg * factors["xp_per_kg_co2e"])


def level(total_xp, factors=FACTORS):
    """Level 1 at 0 XP, one more for every xp_per_level."""
    return 1 + int(total_xp // factors["xp_per_level"])
