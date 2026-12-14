#!/usr/bin/env python3
"""Stage owned repository images into a separate Cloudflare archive, without external downloads."""
import argparse
import hashlib
import json
import shutil
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urlsplit
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "tmp/card-images/local-archive"
FOLDERS = ("assets/cards", "assets/packs")
EXTENSIONS = {".webp", ".png", ".jpg", ".jpeg", ".gif", ".avif", ".svg"}
LIMIT = 20000
BASE = "https://dcb-card-images-local-2026.pages.dev"
MAX_FILE_BYTES = 25 * 1024 * 1024

def main():
    files = sorted({p for folder in FOLDERS for p in (ROOT / folder).rglob("*")
                    if p.is_file() and p.suffix.lower() in EXTENSIONS})
    if not files:
        raise RuntimeError("No repository image assets found")
    if len(files) + 3 > LIMIT:
        raise RuntimeError("Local image archive exceeds Pages file limit; allocate another shard")
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    records = []
    for source in files:
        if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise RuntimeError(f"Unsafe image path: {source}")
        if source.stat().st_size == 0 or source.stat().st_size > MAX_FILE_BYTES:
            raise RuntimeError(f"Invalid Pages image size: {source}")
        if source.suffix.lower() != ".svg":
            with Image.open(source) as image:
                image.verify()
        relative = source.relative_to(ROOT)
        target = OUTPUT / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        records.append({"path": relative.as_posix(), "sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                        "bytes": source.stat().st_size})
    (OUTPUT / "index.html").write_text("<!doctype html><title>Digital Card Binder owned images</title>", encoding="utf-8")
    (OUTPUT / "_headers").write_text("/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=604800\n  X-Content-Type-Options: nosniff\n", encoding="utf-8")
    (OUTPUT / "asset-sources.json").write_text(json.dumps({"schemaVersion": 1, "assets": records}, indent=2), encoding="utf-8")
    print(json.dumps({"files": len(records), "bytes": sum(r["bytes"] for r in records), "remaining": LIMIT-len(records)-3}))

def verify():
    records = json.loads((OUTPUT / "asset-sources.json").read_text(encoding="utf-8"))["assets"]
    def check(record):
        url = BASE + "/" + quote(record["path"], safe="/")
        for attempt in range(4):
            try:
                request = urllib.request.Request(url, headers={"User-Agent": "DigitalCardBinder-ArchiveVerification/1.0", "Cache-Control": "no-cache"})
                with urllib.request.urlopen(request, timeout=25) as response:
                    if urlsplit(response.geturl()).netloc != urlsplit(BASE).netloc:
                        raise RuntimeError("Unexpected redirect")
                    payload = response.read(MAX_FILE_BYTES + 1)
                if len(payload) == record["bytes"] and hashlib.sha256(payload).hexdigest() == record["sha256"]:
                    return None
            except Exception:
                pass
            time.sleep(2 * (attempt + 1))
        return record["path"]
    with ThreadPoolExecutor(max_workers=8) as pool:
        failures = [result for result in pool.map(check, records) if result is not None]
    print(json.dumps({"verified": len(records) - len(failures), "failed": len(failures), "failedPaths": failures[:50]}))
    if failures:
        raise RuntimeError("Archive verification failed; do not switch image addresses")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    verify() if args.verify else main()
