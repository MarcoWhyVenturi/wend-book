"""Small offline regression suite for the integrity checker."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
from check_reader import Invalid, Reader, parse_manifest, route_assets


def fixture():
    return {"languages": ["ru", "uk", "en"], "sourceTotal": 1, "revision": 33,
            "pages": {lang: [{"source": 1, "part": 1, "parts": 1,
                "file": f"spreads/{lang}/01.webp", "plateRevision": 29,
                "focus": [{"x": .3, "top": .1}, {"x": .7, "top": .1}]}]
                for lang in ("ru", "uk", "en")}}


class IntegrityTests(unittest.TestCase):
    def test_manifest_parity(self):
        data = fixture()
        self.assertEqual(parse_manifest("window.WEND_BOOK_PRINT=" + json.dumps(data) + ";"), data)

    def test_malformed_wrapper(self):
        with self.assertRaises(Invalid):
            parse_manifest("alert('not data')")

    def test_valid_routes(self):
        self.assertEqual(len(route_assets(fixture())), 3)

    def test_prologue_routes(self):
        data = fixture()
        data["prologue"] = True
        for lang, rows in data["pages"].items():
            row = copy.deepcopy(rows[0])
            row["source"] = 0
            row["file"] = f"spreads/{lang}/prologue.webp"
            rows.insert(0, row)
        self.assertEqual(len(route_assets(data)), 6)

        broken = copy.deepcopy(data)
        broken["pages"]["uk"].pop(0)
        with self.assertRaises(Invalid):
            route_assets(broken)

        broken = copy.deepcopy(data)
        broken["pages"]["en"].reverse()
        with self.assertRaises(Invalid):
            route_assets(broken)

        broken = copy.deepcopy(data)
        broken["prologue"] = "true"
        with self.assertRaises(Invalid):
            route_assets(broken)

    def test_missing_source(self):
        data = fixture()
        data["sourceTotal"] = 2
        with self.assertRaises(Invalid):
            route_assets(data)

    def test_subdivision_mismatch(self):
        data = fixture()
        data["pages"]["en"][0]["parts"] = 2
        with self.assertRaises(Invalid):
            route_assets(data)

    def test_unsafe_paths(self):
        for path in ("../bad.webp", "spreads/ru/01.webp", "spreads/en/../../bad.webp"):
            data = fixture()
            data["pages"]["en"][0]["file"] = path
            with self.subTest(path=path), self.assertRaises(Invalid):
                route_assets(data)

    def test_repeated_route(self):
        data = fixture()
        data["pages"]["en"][0]["parts"] = 2
        row = copy.deepcopy(data["pages"]["en"][0])
        row["part"] = 2
        data["pages"]["en"].append(row)
        with self.assertRaises(Invalid):
            route_assets(data)

    def test_invalid_focus(self):
        data = fixture()
        data["pages"]["en"][0]["focus"][0]["x"] = 1.2
        with self.assertRaises(Invalid):
            route_assets(data)

    def test_local_art_header(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "edition-v8/spreads/en/01.webp"
            path.parent.mkdir(parents=True)
            reader = Reader(root=directory)
            with self.assertRaises(Invalid):
                reader.check_asset(("edition-v8/spreads/en/01.webp", 29))
            path.write_bytes(b"not a webp file")
            with self.assertRaises(Invalid):
                reader.check_asset(("edition-v8/spreads/en/01.webp", 29))
            path.write_bytes(b"RIFF" + b"\x00" * 4 + b"WEBPVP8X")
            reader.check_asset(("edition-v8/spreads/en/01.webp", 29))


if __name__ == "__main__":
    unittest.main()
