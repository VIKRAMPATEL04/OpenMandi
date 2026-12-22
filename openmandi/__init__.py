"""OpenMandi. All input prices must be in INR per quintal."""
import csv
import io
import json
import re
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, build_opener

FIELDS = ("state", "district", "market", "commodity", "variety", "grade",
          "arrival_date", "min_price", "modal_price", "max_price")
RESOURCE = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"


def _key(k):
    return re.sub(r"_x0020_|[^a-z0-9]", "", str(k).lower())


def normalize(item):
    if not isinstance(item, dict):
        raise ValueError("Malformed record")
    data = {}
    for k, v in item.items():
        key = _key(k)
        if key in data:
            raise ValueError("Duplicate headers")
        if v is not None and (isinstance(v, bool) or not isinstance(v, (str, int, float))):
            raise ValueError("Invalid field type")
        data[key] = " ".join(str(v).split()) if v is not None else ""
    row = {k: data.get(_key(k), "") for k in FIELDS}
    if not all(row[k] for k in ("market", "state", "commodity")):
        raise ValueError("Missing state, market or commodity")
    if any(len(x) > 150 for x in row.values()):
        raise ValueError("Field too long")
    d = re.sub(r"^(\d\d)[/-](\d\d)[/-](\d{4})$", r"\3-\2-\1", row["arrival_date"])
    try:
        if not re.fullmatch(r"[1-9]\d{3}-\d\d-\d\d", d):
            raise ValueError
        row["arrival_date"] = date.fromisoformat(d).isoformat()
    except ValueError:
        raise ValueError("Invalid date") from None
    for k in FIELDS[-3:]:
        if not re.fullmatch(r"[0-9]+(\.[0-9]+)?", row[k]) or not 0 < float(row[k]) < 1e8:
            raise ValueError("Invalid price")
        row[k] = float(row[k])
    if not row["min_price"] <= row["modal_price"] <= row["max_price"]:
        raise ValueError("Inconsistent price range")
    return row


def parse(data):
    """Return sorted valid records and issues indexed from one, excluding the header."""
    if isinstance(data, str):
        data = data.strip().lstrip("\ufeff")
        if data.startswith(("[", "{")):
            data = json.loads(data)
        else:
            reader = csv.reader(io.StringIO(data), strict=True)
            keys = next(reader, [])
            if len(set(map(_key, keys))) != len(keys):
                raise ValueError("Duplicate headers")
            data = []
            for cells in reader:
                if not any(c.strip() for c in cells):
                    continue
                if len(data) >= 50000:
                    raise ValueError("Maximum 50,000 records")
                data.append(dict(zip(keys, cells)) if len(cells) == len(keys) else None)
    if isinstance(data, dict):
        if str(data.get("status", "ok")).lower() not in ("ok", "200", "success"):
            raise ValueError("Data source returned an error")
        data = data.get("records")
    if not isinstance(data, list) or len(data) > 50000:
        raise ValueError("Expected up to 50,000 records")
    seen, issues = {}, []
    for n, item in enumerate(data, 1):
        try:
            row = normalize(item)
            key = tuple(row[f] for f in FIELDS[:7])
            if key in seen:
                raise ValueError("Duplicate record" if seen[key] == row else
                                 "Conflicting prices for same series and day")
            seen[key] = row
        except ValueError as problem:
            issues.append({"record": n, "reason": str(problem)})
    return sorted(seen.values(), key=lambda row: row["arrival_date"]), issues


def read(path):
    return parse(Path(path).read_text(encoding="utf-8-sig"))


def bag_value(price, kg, bags=1):
    """Gross rupees for a whole lot rounded once to the nearest paisa."""
    if type(bags) is not int or not 1 <= bags <= 9007199254740991:
        raise ValueError("Invalid bag count")
    price, kg = Decimal(str(price)), Decimal(str(kg))
    if not all(x.is_finite() and 0 < x < 100000000 for x in (price, kg)):
        raise ValueError("Expected positive price and kg")
    paise = (price * kg * bags).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    if paise > 9007199254740991:
        raise ValueError("Amount outside supported range")
    return float(paise / 100)


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch_page(api_key, *, state="", market="", commodity="", limit=500, offset=0):
    """One page only. Keys are sent to data.gov.in via HTTPS query parameter."""
    if not api_key.strip() or type(limit) is not int or not 1 <= limit <= 500 or type(offset) is not int or offset < 0:
        raise ValueError("Check key or page size")
    params = {"api-key": api_key.strip(), "format": "json", "limit": limit, "offset": offset}
    for k, v in (("state", state), ("market", market), ("commodity", commodity)):
        if v:
            params[f"filters[{k}]"] = v
    try:
        with build_opener(_NoRedirect).open(RESOURCE + "?" + urlencode(params), timeout=18) as stream:
            body = json.loads(stream.read(10_000_001))
        rows, issues = parse(body)
        return dict(rows=rows, issues=issues, received=len(body["records"]), total=body.get("total"))
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        raise RuntimeError("Cannot read data.gov.in. Check key, filters and connection.") from None


def export_excel(path, rows, issues=()):
    """Optional Excel export. The caller supplies the destination path."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook()
    wb.active.title = "Prices"
    for sheet, fields, records in ((wb.active, FIELDS, rows),
                                   (wb.create_sheet("Issues"), ("record", "reason"), issues)):
        sheet.append(fields)
        sheet.freeze_panes = "A2"
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="07553D")
            sheet.column_dimensions[cell.column_letter].width = 48 if cell.value == "reason" else 20
        for index, row in enumerate(records, 2):
            sheet.append([row[k] for k in fields])
            for cell in (sheet.cell(index, column) for column in range(1, len(fields) + 1)):
                if isinstance(cell.value, str):
                    cell.data_type = "s"
        sheet.auto_filter.ref = sheet.dimensions
    wb.save(path)
