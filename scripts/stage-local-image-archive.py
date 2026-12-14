#!/usr/bin/env python3
"""Stage owned repository images into a separate Cloudflare archive, without external downloads."""
import hashlib
import json
import shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "tmp/card-images/local-archive"
FOLDERS = ("assets/cards", "assets/packs")
EXTENSIONS = {".webp", ".png", ".jpg", ".jpeg", ".gif", ".avif", ".svg"}
LIMIT = 20000

def main():
    files = sorted({p for folder in FOLDERS for p in (ROOT / folder).rglob("*")
                    if p.is_file() and p.suffix.lower() in EXTENSIONS})
    if not files:
        raise RuntimeError("No repository image assets found")
    if len(files) + 3 > LIMIT:
        raise RuntimeError("Local image archive exceeds Pages file limit; allocate another shard")
    records = []
    for source in files:
        if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise RuntimeError(f"Unsafe image path: {source}")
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

if __name__ == "__main__":
    main()
