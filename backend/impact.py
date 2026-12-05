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


def green_index(zone_kg_this_week, factors=FACTORS):
    """0 to 100 score for a zone: kg avoided in 7 days vs the weekly target."""
    score = zone_kg_this_week / factors["zone_weekly_target_kg"] * 100
    return round(min(100, max(0, score)))


def cooling_c(green_pct, factors=FACTORS):
    """Estimated air cooling (deg C) from a zone's green cover (the factor is for tree canopy, so this runs high)."""
    return round(green_pct / 10 * factors["cooling_c_per_10pct_canopy"], 2)


def stormwater_l(green_m2, factors=FACTORS):
    """Estimated litres of rain caught by green cover (per rainfall season; factor is for tree canopy, see factors.csv)."""
    return round(green_m2 * factors["stormwater_l_per_m2_canopy"])
