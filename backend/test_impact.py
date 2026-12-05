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
    "xp_per_kg_co2e": 100,
    "xp_per_level": 500,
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


def test_xp_is_100_per_kg_rounded():
    assert impact.xp(0.9, F) == 90
    assert impact.xp(0.3216, F) == 32
    assert impact.xp(0, F) == 0  # a car trip avoids nothing


def test_one_level_per_500_xp():
    assert impact.level(0, F) == 1
    assert impact.level(499, F) == 1
    assert impact.level(500, F) == 2
    assert impact.level(1250, F) == 3
