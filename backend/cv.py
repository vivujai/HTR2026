"""Webcam scan: read a transit pass or refill receipt and turn it into an action.

Steps: clean the photo with OpenCV, read the text with Tesseract OCR,
then match keywords. The photo is never saved: only the parsed fields are kept.
Needs the free Tesseract program installed (see README).
"""
import re

import cv2
import numpy as np
import pytesseract

TRANSIT_WORDS = {
    "go_train": [r"\bGO\s*TRANSIT\b", r"\bGO\s*TRAIN\b", r"\bGO\b"],
    "bus": [r"\bPRESTO\b", r"\bOAKVILLE\s*TRANSIT\b"],
}
REFILL_WORDS = [r"\bREFILL", r"\bBULK\b", r"\bZERO\s*WASTE\b"]


def clean_image(image_bytes):
    """JPEG/PNG bytes -> black-and-white image that OCR reads well."""
    img = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise ValueError("Could not read the image")
    if img.shape[1] < 1000:  # small webcam frames: enlarge so letters are big enough
        img = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    return cv2.adaptiveThreshold(img, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                 cv2.THRESH_BINARY, 31, 15)


def read_text(image_bytes):
    return pytesseract.image_to_string(clean_image(image_bytes))


def parse_receipt(text):
    """Find the action, date and amount in OCR text. Returns None if no keyword matched."""
    upper = text.upper()
    action = None
    if any(re.search(w, upper) for w in REFILL_WORDS):
        action = "refill"
    for mode in ("bus", "go_train"):  # Oakville Transit / PRESTO first: "GO" alone is weaker
        if action is None and any(re.search(w, upper) for w in TRANSIT_WORDS[mode]):
            action = mode
    if action is None:
        return None
    date = re.search(r"(20\d\d)[-/.](\d\d)[-/.](\d\d)", text)
    amount = re.search(r"\$\s?(\d+[.,]\d\d)", text)
    return {
        "action": action,
        "date": "-".join(date.groups()) if date else None,
        "amount": float(amount.group(1).replace(",", ".")) if amount else None,
    }


def scan(image_bytes):
    text = read_text(image_bytes)
    return {"parsed": parse_receipt(text), "text": text}
