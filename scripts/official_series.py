"""Read the Korean search site's public tabs. Only reviewed, complete sets reach staging."""
import hashlib
import html
import io
import json
import os
import re
import time
from datetime import datetime, timezone, timedelta
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, Request, HTTPRedirectHandler

ROOT = "https://pokemoncard.co.kr"
CACHE = Path(os.getenv("RUNNER_TEMP", "..")) / "kr-series-cache"
OUT = CACHE.parent / "kr-series-report"
REVIEWS = Path(".github/series-reviews")
RARITIES = set("C U R RR RRR AR SAR SR UR HR MUR BWR ACE MA SSR".split())
KST = timezone(timedelta(hours=9))


def read(path, default=None):
    p = Path(path)
    return json.loads(p.read_text(encoding="utf8")) if p.exists() else default


def save(path, value, pretty=False):
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2 if pretty else None,
                            separators=None if pretty else (",", ":")) + "\n", encoding="utf8")


def digest(data):
    return hashlib.sha256(data).hexdigest()


class KoreanOnly(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.startswith(ROOT + "/"):
            raise ValueError("unexpected origin")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


client = build_opener(KoreanOnly(), HTTPCookieProcessor(CookieJar()))


def fetch(path, form=None):
    headers = {"User-Agent": "Mozilla/5.0 digital-card-binder/2", "Referer": ROOT + "/cards"}
    if form:
        headers.update({"X-Requested-With": "XMLHttpRequest", "Origin": ROOT})
    for attempt in range(3):
        time.sleep(0.22 + attempt)
        try:
            req = Request(ROOT + path, urlencode(form).encode() if form else None, headers)
            with client.open(req, timeout=20) as res:
                return res.read(8_000_000)
        except OSError:
            if attempt == 2:
                raise


def options(page):
    return [html.unescape(x) for x in re.findall(r'<option value="([^"]*「[^"]+」[^"]*)"', page)]


def listing(product, request=fetch):
    rows = {}
    for tab in (1, 2, 3):
        for page in range(50):
            form = dict(action="get_more_cards", GoodsName=product, limit=page,
                        CardTypeNum=tab, CardType="", order="ASC", orderby="CardNum")
            if tab == 1:
                form.update(CardMonType="", Weakness="", Resistance="", TechErg="",
                            ability_label1="", hp="0,380", retreat="0,5")
            data = json.loads(request("/v2/ajax2_dev2", form))
            batch = data["result"]
            if not data["status"] or int(data["count"]) != len(batch) or int(data["limit"]) != page+1:
                raise ValueError("invalid pagination")
            if not batch:
                break
            for row in batch.values() if isinstance(batch, dict) else batch:
                uid = row["CardNum"]
                if uid in rows or not re.fullmatch(r"[A-Za-z0-9_-]+", uid):
                    raise ValueError("invalid or duplicate card id")
                rows[uid] = [tab, row["feature_image"].split("?")[0]]
        else:
            raise ValueError("pagination overflow")
    return rows


def gaps(rows):
    # Search filters omit some cards. Probe only gaps inside a confirmed
    # contiguous product-ID namespace. Detail must independently match.
    prefixes = set()
    for uid, (_, path) in rows.items():
        m = re.fullmatch(r"(BS\d{7})(\d{3})", uid)
        if not m or not path.endswith("_"+m[2]+".png"):
            return {}
        prefixes.add((m[1], path[:-7]))
    if len(prefixes) != 1:
        return {}
    prefix, stem = prefixes.pop()
    last = max(int(uid[-3:]) for uid in rows)
    if last-len(rows) > 40:
        return {}
    return {prefix+f"{i:03}":[0, stem+f"{i:03}.png"] for i in range(1,last+1)
            if prefix+f"{i:03}" not in rows}


def parse_detail(page, product, uid, row):
    def match(pattern):
        m = re.search(pattern, page, re.S)
        if not m:
            raise ValueError("missing " + pattern[:25])
        return html.unescape(m[1]).strip()
    if product not in [html.unescape(t) for t in re.findall(r'class="search_href">([^<]+)', page)]:
        raise ValueError("product mismatch")
    img = match(r'<img src="([^"?]+)[^"]*" class="feature_image"')
    m = re.fullmatch(r"/public-assets/home/data/cards.image_www/data/wmimages/MEGA/(M\d+[a-zA-Z]?)/([a-zA-Z0-9_]+)\.webp", img)
    number = match(r'class="p_num">(\d{3}/\d{3})')
    if not m or m[2] != m[1]+"_"+number[:3] or row[1] != f"wmimages/MEGA/{m[1]}/{m[2]}.png":
        raise ValueError("image and number mismatch or extra print")
    name = match(r'class="card-hp title">([^<]+)')
    artist = match(r'class="illustrator">일러스트<br\s*/?>([^<]+)')
    rarity = match(r'id="no_wrap_by_admin">([^<]*)')
    if not re.search("[가-힣]", name) or not artist or rarity not in RARITIES:
        raise ValueError("name, illustrator or rarity unverified")
    return dict(uid=uid, name=name, illustrator=artist, rarity=rarity, number=number,
                code=m[1], path=img, tab=row[0])


def pixels(blob):
    from PIL import Image
    with Image.open(io.BytesIO(blob)) as im:
        if im.format != "WEBP" or not (360 <= im.width <= 2400 and 1.3 < im.height/im.width < 1.5):
            raise ValueError("invalid card image")
        rgb = im.convert("RGB")
        if max(b-a for a,b in rgb.getextrema()) < 80:
            raise ValueError("blank image")
        # Ignore only the footer with the set/collector number, never compare
        # by card name or by a lossy perceptual similarity threshold.
        region = rgb.crop((0,0,rgb.width,rgb.height*92//100))
        return digest(str(region.size).encode()+region.tobytes())


def audited_pixels():
    audit = read("data/audits/theme-m6a-strict-audit.json")
    if audit["status"] != "complete":
        return {}
    refs = {}
    for path in Path("assets/cards/mega/m6a").glob("*.webp"):
        ident = path.stem.upper()
        if not re.fullmatch(r"M6A_\d{3}", ident) or not 1 <= int(ident[-3:]) <= audit["reviewedCardCount"]:
            continue
        try:
            key = pixels(path.read_bytes())
        except (OSError,ValueError):
            continue
        result = {theme: ({"evidence":f"한국판 {ident} 상단 92% 픽셀 일치"} if ident in ids else False)
                  for theme,ids in audit["verifiedThemeCards"].items() if theme in audit["reviewedThemes"]}
        if refs.setdefault(key,result) != result:
            refs[key] = {}
    return refs


def collect(product, rows, force=False):
    cards, pending = [], {}
    for uid, row in rows.items():
        meta = CACHE / (uid+".json")
        image = CACHE / (uid+".webp")
        try:
            old = read(meta, {})
            if (not force and old.get("key") == [product, row]
                    and time.time()-old.get("checked",0) < 7*86400
                    and image.exists() and digest(image.read_bytes()) == old["card"]["sha256"]):
                cards.append(old["card"])
                continue
            c = parse_detail(fetch("/cards/detail/"+uid).decode(), product, uid, row)
            blob = fetch(c["path"])
            c.update(sha256=digest(blob), pixels=pixels(blob))
            save(meta, {"key":[product, row], "card":c, "checked":int(time.time())})
            image.write_bytes(blob)
            cards.append(c)
        except (ValueError, OSError) as exc:
            pending[uid] = str(exc)
    return sorted(cards, key=lambda c:c["number"]), pending


def validate(cards, total, expected=None):
    if not cards or len(cards) != total or len({c["code"] for c in cards}) != 1:
        raise ValueError("set or count incomplete")
    if expected and cards[0]["code"] != expected:
        raise ValueError("unexpected set code")
    base = int(cards[0]["number"][4:])
    if not 0 < base <= total or [c["number"] for c in cards] != [f"{i:03}/{base:03}" for i in range(1,total+1)]:
        raise ValueError("number gap, duplicate print or denominator mismatch")
    if len({c["pixels"] for c in cards}) != total:
        raise ValueError("duplicate images")


def themes():
    return [g["code"] for g in read("data/art-themes.json")["groups"]] + [
        "crying", "trainer-pokemon", "fossil", "people", "world"]


def assess(cards, review, references):
    pending, decisions = {}, {}
    keys = themes()
    for c in cards:
        number = c["number"]
        entry = review.get("cards", {}).get(number, {})
        missing = []
        if entry.get("sha256") != c["sha256"] or entry.get("printed") != [c[k] for k in ("name","number","rarity","illustrator")]:
            missing.append("printed")
        if entry.get("printVariants") != []:
            missing.append("printVariants")
        verdict = dict(references.get(c["pixels"], {}))
        if entry.get("sha256") == c["sha256"]:
            verdict.update({k:v for k,v in entry.get("themes", {}).items() if k in keys})
        for key in keys:
            v = verdict.get(key)
            if v is False:
                continue
            if not isinstance(v, dict) or not v.get("evidence") or key in ("people","world"):
                missing.append(key)
        if missing:
            pending[number] = missing
        decisions[number] = verdict
    return pending, decisions


def examine(name, choices, references):
    matches = [x for x in choices if "「"+name+"」" in x]
    report = {"product":name, "status":"waiting"}
    if len(matches) != 1:
        return dict(report, reason="공식 카드검색 상품 미공개 또는 중복")
    product = matches[0]
    rows = listing(product)
    if not rows:
        return dict(report, reason="공식 목록 대기")
    rows.update(gaps(rows))
    cards, errors = collect(product, rows)
    report.update(count=len(rows), cards=cards, unresolved=errors)
    if not cards:
        return dict(report, reason=f"상세 정보·이미지 확인 대기 {len(errors)}건")
    code = cards[0]["code"]
    review = read(REVIEWS / (code+".json"), {})
    if not references:
        references.update(audited_pixels())
    missing, decisions = assess(cards, review, references)
    report["review"] = missing
    report["decisions"] = decisions
    if missing:
        save(OUT/(code+".review-template.json"),dict(product=product,total=None,release=None,cards={
            c["number"]:dict(sha256=c["sha256"], printed=None, printVariants=None,
                             themes={t:decisions[c["number"]].get(t) for t in themes()})
            for c in cards}),True)
    if errors:
        return dict(report, reason=f"상세 정보·이미지 확인 대기 {len(errors)}건")
    try:
        validate(cards, len(rows), "M7" if name == "파동시커" else None)
    except ValueError as exc:
        return dict(report, reason=str(exc))
    if missing or review.get("total") != len(rows) or review.get("product") != product:
        return dict(report, reason=f"전체 수량·인쇄·테마 검수 대기 {len(missing)}장")
    if datetime.now(KST).date() < datetime.strptime(review["release"], "%Y-%m-%d").date():
        return dict(report, reason="발매 대기")
    fresh, errors = collect(product, rows, True)
    if errors or fresh != cards:
        return dict(report, reason="공식 정보 변경, 다음 실행에서 재검사")
    from official_stage import stage
    stage(name, product, cards, decisions, review["release"])
    watch = read("data/update-watch.json")
    watch["detectedProducts"].remove(name)
    watch["status"] = "attention" if watch["detectedProducts"] else "clear"
    watch["lastChangedAt"] = datetime.now(KST).isoformat()
    save("data/update-watch.json",watch,True)
    return dict(report, status="staged", code=code)


def main():
    watch = read("data/update-watch.json")
    names = watch["detectedProducts"]
    choices = options(fetch("/cards").decode()) if names else []
    if names and not choices:
        raise ValueError("Korean search options unavailable")
    references = {}
    reports = []
    for name in names:
        result = examine(name, choices, references)
        reports.append(result)
        if result["status"] == "staged":
            break
    save(OUT/"report.json", reports, True)
    ready = next((r["code"] for r in reports if r["status"]=="staged"), "")
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"],"a") as f:
            print("code="+ready, file=f)
    print([(r["product"],r.get("reason",r["status"])) for r in reports])


if __name__ == "__main__":
    main()
