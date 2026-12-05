"""Excel export: every logged action plus the factors and their sources."""
import csv
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Font

import impact


def build_workbook(rows):
    """rows: dicts with day, name, zone, action, km, xp, kg_avoided. Returns .xlsx bytes."""
    wb = Workbook()
    logs = wb.active
    logs.title = "Logs"
    logs.append(["Date", "User", "Zone", "Action", "Distance (km)", "XP earned", "kg CO2e avoided (estimated)"])
    for r in rows:
        logs.append([r["day"], r["name"], r["zone"], r["action"], r["km"], r["xp"], r["kg_avoided"]])

    factors = wb.create_sheet("Factors")
    with open(impact.FACTORS_FILE, newline="", encoding="utf-8") as f:
        for i, row in enumerate(csv.reader(f)):
            factors.append([float(v) if i and j == 1 else v for j, v in enumerate(row)])

    for sheet in (logs, factors):
        for cell in sheet[1]:
            cell.font = Font(bold=True)
        for col in sheet.columns:
            width = max(len(str(c.value or "")) for c in col)
            sheet.column_dimensions[col[0].column_letter].width = min(60, width + 2)
        sheet.freeze_panes = "A2"

    out = BytesIO()
    wb.save(out)
    return out.getvalue()
