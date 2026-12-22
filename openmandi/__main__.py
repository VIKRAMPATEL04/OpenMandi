"""Convert a local market file to JSON or an Excel workbook."""
import argparse
import json
from pathlib import Path

from . import export_excel, read


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input")
    parser.add_argument("--excel", type=Path)
    args = parser.parse_args()
    rows, issues = read(args.input)
    if args.excel:
        if args.excel.exists() or args.excel.suffix.lower() != ".xlsx":
            parser.error("Choose a new .xlsx filename")
        export_excel(args.excel, rows, issues)
        print(f"{len(rows)} records, {len(issues)} issues")
    else:
        print(json.dumps(dict(rows=rows, issues=issues), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
