import shutil
from pathlib import Path

import pytest

import cv
from make_sample_receipts import RECEIPTS

SAMPLES = Path(__file__).resolve().parent.parent / "data" / "sample_receipts"


def test_parse_transit_and_refill():
    assert cv.parse_receipt("PRESTO card\n2026-12-05\nFare $3.30") == {
        "action": "bus", "date": "2026-12-05", "amount": 3.30}
    assert cv.parse_receipt("GO Transit fare paid")["action"] == "go_train"
    assert cv.parse_receipt("Green Jar Refill Shop\nTotal $ 12.50")["amount"] == 12.50
    assert cv.parse_receipt("Grocery store\nMilk $4.99") is None


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract not installed")
def test_at_least_4_of_5_sample_receipts_parse():
    ok = 0
    for name, expected_action, _lines in RECEIPTS:
        parsed = cv.scan((SAMPLES / name).read_bytes())["parsed"]
        ok += bool(parsed and parsed["action"] == expected_action)
    assert ok >= 4
