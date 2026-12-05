"""Writes data/zones.geojson: one zone per GTA city, each linked to its StatCan population centre.

Run from the backend folder:  python make_zones.py

The outlines are hand-drawn approximations of the city limits (shared corners, no gaps), good enough
for a demo map. They are not official boundaries: swap in StatCan's census subdivision file to make
them exact.

population_centre is the row in data/statcan_greenness_38100149.csv that holds the city's greenness.
StatCan measures greenness by population centre (one built-up area), not by city, so the cities that
make up the Toronto population centre all share its value. Which centre a city falls in is our
inference from the 2016 population totals (Toronto centre 5.43 million, Hamilton 693,362, Oshawa
309,759), not a StatCan list.
"""
import json
from pathlib import Path

# Shared corners, [lng, lat]
LAKE_ETOBICOKE = [-79.548, 43.590]
TOR_W = [-79.595, 43.645]
TOR_NW = [-79.640, 43.750]
STEELES_JANE = [-79.520, 43.776]
STEELES_YONGE = [-79.420, 43.798]
STEELES_KENNEDY = [-79.320, 43.818]
TOR_NE = [-79.170, 43.855]
LAKE_ROUGE = [-79.120, 43.790]
YONGE_HWY7 = [-79.430, 43.810]
VAU_RH_N = [-79.460, 43.880]
RH_MK = [-79.400, 43.820]
RH_MK_N = [-79.380, 43.850]
RH_MK_NN = [-79.350, 43.920]
MIS_BRA = [-79.720, 43.665]
MIS_BRA_W = [-79.800, 43.630]
MIS_MIL = [-79.760, 43.600]
MIS_OAK = [-79.700, 43.550]
LAKE_MIS_OAK = [-79.633, 43.497]
OAK_MIL = [-79.800, 43.470]
LAKE_OAK_BUR = [-79.765, 43.385]
BUR_MIL = [-79.900, 43.430]
HAM_MIL = [-80.020, 43.400]
BUR_HAM_N = [-79.930, 43.340]
BUR_HAM = [-79.860, 43.300]
LAKE_BUR_HAM = [-79.800, 43.290]
BRA_VAU_N = [-79.700, 43.855]
LAKE_PIC_AJA = [-79.045, 43.820]
PIC_AJA_N = [-79.030, 43.900]
LAKE_AJA_WHI = [-78.960, 43.845]
AJA_WHI_N = [-78.980, 43.910]
LAKE_WHI_OSH = [-78.890, 43.860]
WHI_OSH_N = [-78.900, 43.950]

CITIES = [  # name, StatCan population centre, outline
    ("Oakville", "Toronto, Ontario",
     [LAKE_MIS_OAK, MIS_OAK, OAK_MIL, LAKE_OAK_BUR, [-79.700, 43.420], [-79.668, 43.443]]),
    ("Toronto", "Toronto, Ontario",
     [LAKE_ETOBICOKE, TOR_W, TOR_NW, STEELES_JANE, STEELES_YONGE, STEELES_KENNEDY, TOR_NE, LAKE_ROUGE,
      [-79.200, 43.725], [-79.300, 43.665], [-79.380, 43.630], [-79.450, 43.632], [-79.500, 43.600]]),
    ("Mississauga", "Toronto, Ontario",
     [LAKE_ETOBICOKE, [-79.580, 43.550], LAKE_MIS_OAK, MIS_OAK, MIS_MIL, MIS_BRA_W, MIS_BRA, TOR_NW, TOR_W]),
    ("Brampton", "Toronto, Ontario",
     [TOR_NW, MIS_BRA, MIS_BRA_W, [-79.890, 43.700], [-79.790, 43.790], BRA_VAU_N]),
    ("Vaughan", "Toronto, Ontario",
     [TOR_NW, BRA_VAU_N, [-79.600, 43.920], VAU_RH_N, YONGE_HWY7, STEELES_YONGE, STEELES_JANE]),
    ("Richmond Hill", "Toronto, Ontario",
     [YONGE_HWY7, VAU_RH_N, [-79.440, 43.980], [-79.360, 43.970], RH_MK_NN, RH_MK_N, RH_MK]),
    ("Markham", "Toronto, Ontario",
     [STEELES_YONGE, YONGE_HWY7, RH_MK, RH_MK_N, RH_MK_NN, [-79.180, 43.950], TOR_NE, STEELES_KENNEDY]),
    ("Pickering", "Toronto, Ontario",
     [TOR_NE, LAKE_ROUGE, [-79.070, 43.810], LAKE_PIC_AJA, PIC_AJA_N, [-79.100, 43.970], [-79.180, 43.950]]),
    ("Ajax", "Toronto, Ontario",
     [LAKE_PIC_AJA, [-79.000, 43.830], LAKE_AJA_WHI, AJA_WHI_N, PIC_AJA_N]),
    ("Whitby", "Oshawa, Ontario",
     [LAKE_AJA_WHI, [-78.920, 43.852], LAKE_WHI_OSH, WHI_OSH_N, [-78.970, 43.980], AJA_WHI_N]),
    ("Oshawa", "Oshawa, Ontario",
     [LAKE_WHI_OSH, [-78.820, 43.870], [-78.800, 43.875], [-78.810, 43.980], WHI_OSH_N]),
    ("Milton", "Milton, Ontario",
     [MIS_OAK, MIS_MIL, [-80.000, 43.570], [-80.050, 43.450], HAM_MIL, BUR_MIL, OAK_MIL]),
    ("Burlington", "Hamilton, Ontario",
     [LAKE_OAK_BUR, OAK_MIL, BUR_MIL, BUR_HAM_N, BUR_HAM, LAKE_BUR_HAM, [-79.780, 43.330]]),
    ("Hamilton", "Hamilton, Ontario",
     [LAKE_BUR_HAM, BUR_HAM, BUR_HAM_N, BUR_MIL, HAM_MIL, [-80.250, 43.350], [-80.200, 43.150],
      [-79.950, 43.120], [-79.630, 43.200], [-79.750, 43.250]]),
]


def build():
    features = [{
        "type": "Feature",
        "properties": {"name": name, "population_centre": centre},
        "geometry": {"type": "Polygon", "coordinates": [ring + [ring[0]]]},
    } for name, centre, ring in CITIES]
    return {"type": "FeatureCollection", "features": features}


if __name__ == "__main__":
    out = Path(__file__).resolve().parent.parent / "data" / "zones.geojson"
    out.write_text(json.dumps(build(), indent=1) + "\n")
    print(f"Wrote {len(CITIES)} city zones to {out}")
