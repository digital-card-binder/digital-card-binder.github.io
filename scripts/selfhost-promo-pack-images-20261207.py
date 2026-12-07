#!/usr/bin/env python3
"""포켓몬 스토어(공식)에서 이름이 정확히 일치하는 프로모 팩 4종의 상품 이미지를 자체 assets로 저장한다.
이미지는 assets/packs/promo/ 에 WebP로 두고 data/promo-packs.json 의 image 를 자체 주소로 채운다."""
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://digital-card-binder.github.io"
B = "https://shopby-images.cdn-nhncommerce.com/Mall-No-h6Ss/"
SOURCES = {
    "promo-m-g041": B + "20260528/122151.125313088/8800286279754.png",
    "promo-m-g085": B + "20261123/155525.697279539/30thARbundle_PKG_1_%E8%B5%A4%E7%B7%91_KR_02.png",
    "promo-m-g083": B + "20261119/092614.753307599/%EA%B0%9C%EA%B5%B4%EB%8B%8C%EC%9E%90_1000.png",
    "promo-m-g084": B + "20261119/093020.445392037/%EB%8B%98%ED%94%BC%EC%95%84_1000.png",
}
path = ROOT / "data" / "promo-packs.json"
raw = path.read_text(encoding="utf8")
data = json.loads(raw)
packs = data["packs"] if isinstance(data, dict) else data
by_id = {p["id"]: p for p in packs}
out = ROOT / "assets" / "packs" / "promo"
out.mkdir(parents=True, exist_ok=True)
for pid, url in SOURCES.items():
    req = Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.pokemonstore.co.kr/"})
    with urlopen(req, timeout=30) as r:
        im = Image.open(BytesIO(r.read(8_000_000)))
    im.load()
    im = im.convert("RGBA") if im.mode in ("P", "LA") else im
    im.thumbnail((900, 900))
    f = out / f"{pid}.webp"
    im.save(f, "WEBP", quality=88)
    by_id[pid]["image"] = f"{SITE}/assets/packs/promo/{pid}.webp"
    by_id[pid]["imageSource"] = "https://www.pokemonstore.co.kr/"
    print(pid, im.size, f.stat().st_size)
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + ("\n" if raw.endswith("\n") else ""), encoding="utf8")
