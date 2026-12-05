import pytest

import impact

F = {
    "gasoline_kg_co2_per_l": 2.0,
    "car_l_per_100km": 10.0,      # car = 0.2 kg per km
    "bus_kg_co2e_per_pkm": 0.05,
    "go_train_fraction_of_car": 0.1,
    "bike_walk_kg_co2e_per_km": 0.0,
    "refill_kg_co2e_avoided": 0.07,
    "errand_km": 3.0,
    "zone_weekly_target_kg": 20.0,
    "cooling_c_per_10pct_canopy": 0.3,
    "stormwater_l_per_m2_canopy": 66,
}


def test_car_per_km():
    assert impact.car_kg_per_km(F) == pytest.approx(0.2)


def test_bus_trip():
    # 6 km by car = 1.2 kg, by bus = 0.3 kg, saved 0.9 kg
    assert impact.kg_avoided("bus", 6, F) == pytest.approx(0.9)


def test_bike_and_walk_save_full_car_trip():
    assert impact.kg_avoided("bike", 5, F) == pytest.approx(1.0)
    assert impact.kg_avoided("walk", 1, F) == pytest.approx(0.2)


def test_go_train_saves_90_percent():
    assert impact.kg_avoided("go_train", 10, F) == pytest.approx(1.8)


def test_car_trip_saves_nothing():
    assert impact.kg_avoided("car", 10, F) == 0


def test_habits():
    assert impact.kg_avoided("refill", 0, F) == pytest.approx(0.07)
    assert impact.kg_avoided("errand", 0, F) == pytest.approx(0.6)


def test_same_input_same_output():
    assert impact.kg_avoided("bus", 6) == impact.kg_avoided("bus", 6)


def test_real_factors_load_and_bus_beats_car():
    assert impact.kg_avoided("bus", 6) > 0


def test_bad_input():
    with pytest.raises(ValueError):
        impact.kg_avoided("rocket", 5, F)
    with pytest.raises(ValueError):
        impact.kg_avoided("bus", -1, F)


def test_green_index():
    assert impact.green_index(0, F) == 0
    assert impact.green_index(10, F) == 50
    assert impact.green_index(999, F) == 100


def test_zone_estimates():
    assert impact.cooling_c(30, F) == pytest.approx(0.9)
    assert impact.stormwater_l(1000, F) == 66000
