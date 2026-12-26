#!/usr/bin/env python3
"""Read-only integrity check for the current static reader; Python 3.10+ stdlib only."""
import argparse
import concurrent.futures
import json
import re
import sys
import subprocess
import time
from pathlib import Path, PurePosixPath
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import Request, urlopen

LANGUAGES = ("ru", "uk", "en")
ENTRYPOINTS = ("index.html", "edition-v8/index.html", "edition-v8/reader.html")
SCRIPTS = ("home-v9/home.js", "home-v9/home.css", "edition-v8/reader.js",
           "edition-v8/reader.css", "edition-v8/reader-flame.js",
           "royal-ui/home.css", "royal-ui/reader.css")
MEDIA = ("home-v9/map.webp", "home-v9/wordmark.webp", "home-v9/wordmark-uk.webp",
         "home-v9/wordmark-en.webp", "home-v9/torches-v32.webp",
         "edition-v8/carved-writing-desk.webp",
         "edition-v8/book-silhouette.svg")
MIME = {".html": ("text/html",), ".js": ("application/javascript", "text/javascript"),
        ".css": ("text/css",), ".webp": ("image/webp",),
        ".png": ("image/png",), ".svg": ("image/svg+xml",), ".jpg": ("image/jpeg",)}


class Invalid(ValueError):
    """Unexpected reader manifest or missing artifact."""


def require(condition, message):
    if not condition:
        raise Invalid(message)


def parse_manifest(script):
    match = re.fullmatch(r"\s*window\.WEND_BOOK_PRINT\s*=\s*(\{.*\})\s*;?\s*", script,
                         flags=re.DOTALL)
    require(match is not None, "manifest.js is not the expected JSON assignment")
    return json.loads(match.group(1))


def route_assets(manifest):
    """Validate ordered, contiguous route groups. Return (relative URL, revision) pairs."""
    require(manifest.get("languages") == list(LANGUAGES), "unexpected languages")
    total = manifest.get("sourceTotal")
    require(type(total) is int and total > 0, "invalid sourceTotal")
    revision = manifest.get("revision")
    require(type(revision) is int and revision > 0, "invalid revision")
    has_prologue = manifest.get("prologue", False)
    require(type(has_prologue) is bool, "invalid prologue flag")
    pages = manifest.get("pages")
    require(isinstance(pages, dict) and set(pages) == set(LANGUAGES), "invalid page languages")
    assets = []
    seen = set()
    for lang in LANGUAGES:
        rows = pages[lang]
        require(isinstance(rows, list) and bool(rows), f"{lang}: empty page data")
        expected = []
        for source in range(0 if has_prologue else 1, total + 1):
            group = [row for row in rows if row.get("source") == source]
            require(bool(group), f"{lang}: absent source {source}")
            if source == 0:
                require(len(group) == 1, f"{lang}: prologue must be a single spread")
            for part, row in enumerate(group, 1):
                label = f"{lang}/{source}.{part}"
                require(row.get("part") == part and row.get("parts") == len(group),
                        f"{label}: invalid subdivision")
                file = row.get("file")
                require(isinstance(file, str) and
                        re.fullmatch(rf"spreads/{lang}/[A-Za-z0-9_.-]+\.webp", file) is not None
                        and all(p not in (".", "..") for p in PurePosixPath(file).parts),
                        f"{label}: unsafe or unexpected image path")
                require(file not in seen, f"{label}: duplicate route image {file}")
                seen.add(file)
                rev = row.get("plateRevision", 20)
                require(type(rev) is int and 0 < rev <= revision, f"{label}: invalid plate revision")
                focus = row.get("focus")
                require(isinstance(focus, list) and len(focus) == 2 and all(
                    isinstance(p, dict) and all(type(p.get(k)) in (int, float) and
                    0 <= p[k] <= 1 for k in ("x", "top")) for p in focus),
                    f"{label}: invalid leaf anchors")
                assets.append(("edition-v8/" + file, rev))
                expected.append(row)
        require(rows == expected, f"{lang}: out-of-order or extra route")
    return assets


class Reader:
    def __init__(self, root=None, url=None, git_ref=None):
        self.root = Path(root).resolve() if root else None
        self.url = url.rstrip("/") + "/" if url else None
        self.git_ref = git_ref
        self.git_paths = set()
        if git_ref:
            paths = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", "-z", git_ref])
            self.git_paths = set(paths.decode("utf-8").split("\0"))
        if self.url:
            parsed = urlsplit(self.url)
            require(parsed.scheme in ("http", "https") and bool(parsed.netloc),
                    "URL must be HTTP(S)")
            require(not parsed.query and not parsed.fragment and not parsed.username,
                    "URL must be an uncredentialed root")

    def local(self, path):
        target = (self.root / path).resolve()
        require(target.is_relative_to(self.root), f"unsafe local path: {path}")
        return target

    def remote(self, path, method="GET", revision=None):
        address = urljoin(self.url, quote(path, safe="/"))
        if revision is not None:
            address += f"?v={revision}"
        for attempt in range(3):
            try:
                return urlopen(Request(address, method=method, headers={
                    "User-Agent": "WendReaderIntegrity/1.0"}), timeout=30)
            except HTTPError as e:
                if e.code < 500 and e.code not in (408, 429):
                    raise
                if attempt == 2:
                    raise
            except (URLError, TimeoutError):
                if attempt == 2:
                    raise
            time.sleep(0.5 * (attempt + 1))

    def text(self, path):
        if self.root:
            return self.local(path).read_text(encoding="utf-8")
        if self.git_ref:
            return subprocess.check_output(["git", "show", f"{self.git_ref}:{path}"]).decode("utf-8")
        with self.remote(path) as response:
            return response.read(2_000_001).decode("utf-8")

    def check_asset(self, item):
        path, revision = item
        if self.git_ref:
            require(path in self.git_paths, f"missing Git tree path: {path}")
            return
        if self.root:
            file = self.local(path)
            require(file.is_file() and file.stat().st_size > 0, f"missing/empty file: {path}")
            if path.startswith("edition-v8/spreads/"):
                with file.open("rb") as image:
                    header = image.read(16)
                require(header[:4] == b"RIFF" and header[8:12] == b"WEBP",
                        f"invalid WebP header: {path}")
        else:
            # HEAD only: never download the book's artwork or audio for a health check.
            with self.remote(path, "HEAD", revision) as response:
                require(response.status == 200, f"{path}: HTTP {response.status}")
                allowed = MIME.get(Path(path).suffix)
                if allowed:
                    require(response.headers.get_content_type() in allowed,
                            f"{path}: unexpected content-type {response.headers.get_content_type()}")
                size = response.headers.get("Content-Length")
                require(size is None or int(size) > 0, f"{path}: empty response")


def check(reader, jobs):
    manifest = json.loads(reader.text("edition-v8/manifest.json"))
    require(parse_manifest(reader.text("edition-v8/manifest.js")) == manifest,
            "manifest.json differs from runtime manifest.js")
    routes = route_assets(manifest)
    revision = manifest["revision"]
    assets = list(routes) + [(p, None) for p in ENTRYPOINTS + SCRIPTS + MEDIA]
    css = reader.text("edition-v8/reader.css")
    coin = re.search(r'url\(["\']?\./(coins-[A-Za-z0-9_.-]+\.png)["\']?\)', css)
    require(coin is not None, "coin overlay reference missing")
    assets.append(("edition-v8/" + coin.group(1), None))
    if manifest.get("shareLandingPages") is True:
        assets.extend((p, None) for p in ("en/index.html", "uk/index.html",
            "share/wend-en-v34.jpg", "share/wend-ru-v34.jpg", "share/wend-uk-v34.jpg"))
    failures = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as executor:
        future_map = {executor.submit(reader.check_asset, asset): asset for asset in assets}
        for future in concurrent.futures.as_completed(future_map):
            try:
                future.result()
            except (Invalid, OSError, ValueError) as error:
                failures.append(f"{future_map[future][0]}: {error}")
    counts = ", ".join(f"{lang}={len(manifest['pages'][lang])}" for lang in LANGUAGES)
    print(f"Reader revision {revision}; {len(routes)} routes ({counts}); "
          f"{len(assets)-len(routes)} supporting files.")
    if failures:
        for error in sorted(failures):
            print("FAIL:", error, file=sys.stderr)
        raise Invalid(f"{len(failures)} missing or invalid assets")
    print(f"PASS: manifest parity and {len(assets)} asset checks.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--root", help="local current reader checkout")
    target.add_argument("--url", help="public/preview site root; HEAD for assets")
    target.add_argument("--git-ref", help="Git revision in this repository; inspect tree paths without downloading media")
    parser.add_argument("--jobs", type=int, default=6, help="concurrent checks (1–12)")
    args = parser.parse_args()
    if not 1 <= args.jobs <= 12:
        parser.error("--jobs must be between 1 and 12")
    try:
        check(Reader(args.root, args.url, args.git_ref), args.jobs)
    except (Invalid, OSError, ValueError, TypeError, KeyError, subprocess.CalledProcessError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
