import pytest

import impact
from simulate import what_if_more_bus


def test_zero_percent_changes_nothing():
    r = what_if_more_bus(10, [6, 6], 0)
    assert r["after_kg"] == r["before_kg"] == 10


def test_twenty_percent_more_bus_trips():
    one_trip = impact.kg_avoided("bus", 6)
    r = what_if_more_bus(10, [6] * 5, 20)  # 20% of 5 trips = 1 extra trip
    assert r["extra_kg"] == pytest.approx(one_trip, abs=0.01)
