"""Make 5 clean sample receipts (PNG) for testing the scan. Print them for the demo.

Run from the backend folder:  python make_sample_receipts.py
These are made-up sample receipts for testing, not real ones.
Re-run it on demo day so the PRESTO receipt is dated today.
"""
from datetime import date, timedelta
from pathlib import Path

import cv2
import numpy as np

OUT = Path(__file__).resolve().parent.parent / "data" / "sample_receipts"

def day(days_ago):
    return (date.today() - timedelta(days=days_ago)).isoformat()


# file name, action it should parse to, lines of text (dates are relative to today)
RECEIPTS = [
    ("presto_bus.png", "bus", ["PRESTO", "Oakville Transit", "SAMPLE RECEIPT", day(0) + "  08:02", "Fare paid $3.30"]),
    ("go_train.png", "go_train", ["GO Transit", "Oakville GO to Union", "SAMPLE RECEIPT", day(0) + "  07:41", "Fare $8.66"]),
    ("oakville_transit.png", "bus", ["Oakville Transit", "Route 5 Dundas", "SAMPLE RECEIPT", day(2), "Cash fare $4.25"]),
    ("refill_shop.png", "refill", ["Green Jar Refill Shop", "Dish soap refill 500 mL", "SAMPLE RECEIPT", day(3), "Total $6.40"]),
    ("bulk_store.png", "refill", ["Zero Waste Bulk Store", "Oats, own container", "SAMPLE RECEIPT", day(4), "Total $5.15"]),
]


def make(lines):
    img = np.full((80 + 60 * len(lines), 900), 255, np.uint8)
    for i, line in enumerate(lines):
        cv2.putText(img, line, (40, 80 + 60 * i), cv2.FONT_HERSHEY_DUPLEX, 1.3, 0, 2, cv2.LINE_AA)
    return img


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, _action, lines in RECEIPTS:
        cv2.imwrite(str(OUT / name), make(lines))
    print(f"Wrote {len(RECEIPTS)} sample receipts to {OUT}")
