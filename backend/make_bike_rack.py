"""Make a simple CAD-style bike rack model (3 inverted-U hoops on two rails) as a .glb file.

Placeholder for the team's own Onshape or Tinkercad model: export that as
frontend/models/bike_rack.glb and it replaces this one, no code change needed.

Needs trimesh (only for this script):  pip install trimesh
Run from the backend folder:  python make_bike_rack.py
All sizes are in metres.
"""
from pathlib import Path

import numpy as np
import trimesh

OUT = Path(__file__).resolve().parent.parent / "frontend" / "models" / "bike_rack.glb"

TUBE = 0.025    # tube radius (50 mm steel tube)
HEIGHT = 0.8    # height of the straight legs
WIDTH = 0.6     # distance between the two legs of one hoop
SPACING = 0.8   # distance between hoops
HOOPS = 3


def tube(a, b):
    """A round tube from point a to point b."""
    return trimesh.creation.cylinder(radius=TUBE, segment=[a, b], sections=16)


def hoop(x):
    """One inverted-U hoop at position x: two legs joined by a half-circle."""
    r = WIDTH / 2
    parts = [tube([x, 0, -r], [x, HEIGHT, -r]), tube([x, 0, r], [x, HEIGHT, r])]
    angles = np.linspace(np.pi, 0, 13)
    arc = [[x, HEIGHT + r * np.sin(t), r * np.cos(t)] for t in angles]
    parts += [tube(a, b) for a, b in zip(arc, arc[1:])]
    return parts


def bike_rack():
    parts = []
    for i in range(HOOPS):
        parts += hoop(i * SPACING)
    length = (HOOPS - 1) * SPACING
    for z in (-WIDTH / 2, WIDTH / 2):  # rails along the ground
        parts.append(tube([-0.2, TUBE, z], [length + 0.2, TUBE, z]))
    rack = trimesh.util.concatenate(parts)
    rack.apply_translation([-length / 2, 0, 0])  # centre it
    return rack


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    bike_rack().export(OUT)
    print(f"Wrote {OUT}")
