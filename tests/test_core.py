import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
from openmandi import parse, read, export_excel, bag_value, fetch_page

ROWS, _ = read("examples/prices.csv")
R = ROWS[0]


class TestCore(unittest.TestCase):
    def test_read(self):
        self.assertEqual(len(ROWS), 4)
        self.assertEqual(R["arrival_date"], "2026-12-18")

    def test_invalid(self):
        rows, issues = parse([dict(R, arrival_date="30/02/2026"), dict(R, modal_price=0),
                              dict(R, max_price=1), R])
        self.assertEqual(rows, [R])
        self.assertEqual([i["record"] for i in issues], [1, 2, 3])

    def test_conflict(self):
        rows, issues = parse(dict(records=[R, R, dict(R, modal_price=6340), dict(R, grade="A")]))
        self.assertEqual(len(rows), 2)
        self.assertIn("Conflicting", issues[1]["reason"])

    def test_bags(self):
        self.assertEqual(bag_value(6470, 35), 2264.5)
        self.assertEqual(bag_value(5930, 85), 5040.5)
        with self.assertRaises(ValueError):
            bag_value(35, -1)

    def test_round_lot_once(self):
        self.assertEqual(bag_value(5000.11, 50), 2500.06)
        self.assertEqual(bag_value(5000.11, 50, 2), 5000.11)
        with self.assertRaises(ValueError):
            bag_value(100, 35, 0.5)

    def test_mock(self):
        with patch("openmandi.build_opener") as mock:
            mock.return_value.open.return_value.__enter__.return_value.read.return_value = b'{"records":[],"total":0}'
            self.assertEqual(fetch_page("example", market="Tharad")["received"], 0)

    def test_excel(self):
        try:
            from openpyxl import load_workbook
        except ImportError:
            self.skipTest("Install the excel extra")
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "clean.xlsx"
            export_excel(path, [dict(R, market="=1+1")])
            book = load_workbook(path)
            self.assertEqual(book["Prices"]["C2"].data_type, "s")
            self.assertEqual(book["Prices"]["I2"].value, 6350)
            book.close()
