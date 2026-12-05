"""What-if simulation: "if X% more students took the bus".

Takes this week's logged bus trips, adds X% more trips of the same
distances, and runs them through the same impact engine.
"""
import impact


def what_if_more_bus(week_total_kg, bus_trip_kms, pct_more):
    """Return weekly CO2e avoided before and after X% more bus trips."""
    extra = sum(impact.kg_avoided("bus", km) for km in bus_trip_kms) * pct_more / 100
    return {
        "pct_more": pct_more,
        "before_kg": round(week_total_kg, 2),
        "after_kg": round(week_total_kg + extra, 2),
        "extra_kg": round(extra, 2),
    }
