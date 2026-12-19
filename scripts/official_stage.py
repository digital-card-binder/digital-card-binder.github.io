"""Append only, in the disposable Actions checkout, before the existing catalog build."""
import sys
from datetime import datetime
from pathlib import Path
from official_series import CACHE, OUT, ROOT, KST, read, save, digest


def stage(name, product, cards, decisions, release):
    code = cards[0]["code"]
    key = code.lower()
    series = read("data/series.json")
    existing = series + read("data/series-legacy.json")
    if any(g["code"].lower() == key or product in g.get("sourceProducts", []) for g in existing):
        raise ValueError("existing set")
    ids = {c.get("code","").lower() for g in existing for c in g["cards"]}
    rarity = read("data/rarity-printed.json")
    if any(k.lower() == key for k in rarity["sets"]):
        raise ValueError("existing rarity data")
    rarity["sets"][code] = {}
    group = dict(code=code, title=f"{name} ({len(cards)}/{cards[0]['number'][4:]})",
                 displayName=name, era="M", release=release, koRelease=release[:7], sourceProducts=[product], cards=[])
    art = read("data/art-themes.json")
    crying = read("data/art-themes-crying.json")
    themes = {g["code"]:g for g in art["groups"]+[crying["group"]]}
    fossil = read("data/fossil.json")
    fg = dict(code="FOSSIL-"+code, series="MEGA", set=code, name=name, cards=[])
    trainer = read("data/trainer-pokemon.json")
    changed = set()
    for index,c in enumerate(cards,1):
        number = c["number"]
        short = number[:3]
        path = Path("assets/verified-cards/mega") / key / f"{code}_{short}.webp"
        cid = key+"_"+number
        blob = (CACHE/(c["uid"]+".webp")).read_bytes()
        if digest(blob) != c["sha256"] or path.exists() or cid in ids:
            raise ValueError("existing identity or changed source image")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(blob)
        card = dict(code=cid, image="/"+path.as_posix(), owned=False, status="구함",
                    name=c["name"], order=index, source=ROOT+"/cards/detail/"+c["uid"],
                    illustrator=c["illustrator"], rarity=c["rarity"])
        group["cards"].append(card)
        rarity["sets"][code][short] = c["rarity"]
        for theme, finding in decisions[number].items():
            if finding is False:
                continue
            changed.add(theme)
            item = dict(card, set=code, setName=name, cardNumber=number, series="MEGA",
                        evidence=finding["evidence"], category=finding.get("category",theme))
            if theme == "fossil":
                category = finding["category"]
                item.update(meta=code+"-"+short, accountIndex=len(fg["cards"]))
                fg["cards"].append(item)
                fossil["categoryCounts"][category] += 1
                fossil["seriesCounts"]["MEGA"] += 1
                fossil["total"] += 1
            elif theme == "trainer-pokemon":
                target = next(g for g in trainer["groups"] if g["name"] == finding["pokemonName"])
                item.update(personName=finding["personName"], pokemonName=target["name"],
                            accountIndex=1+max((x["accountIndex"] for x in target["cards"]),default=-1),
                            personType=finding["personType"], order=len(target["cards"])+1)
                target["cards"].append(item)
                trainer["catalogCount"] += 1
            else:
                themes[theme]["cards"].append(item)
    if fg["cards"]:
        fossil["groups"].append(fg)
        save("data/fossil.json",fossil)
    if "trainer-pokemon" in changed:
        save("data/trainer-pokemon.json",trainer)
    if "crying" in changed:
        save("data/art-themes-crying.json",crying,True)
    if changed.intersection(themes.keys()-{"crying"}):
        save("data/art-themes.json",art)
    save("data/series.json",series+[group],True)
    save("data/rarity-printed.json",rarity)
    today = datetime.now(KST).date().isoformat()
    registry_path = "data/audits/theme-series-review-status.json"
    registry = read(registry_path)
    required = registry["policy"]["themes"]
    if any(not set(required).issubset(decisions[c["number"]]) for c in cards):
        raise ValueError("incomplete visual review")
    audit_path = f"data/audits/theme-{key}-strict-audit.json"
    summary = dict(status="complete", automationVersion=1, reviewedCardCount=len(cards), reviewedThemes=required,
                   checkedAt=today, evidenceFile=audit_path)
    registry["reviews"][key] = summary
    registry["updatedAt"] = today
    save(audit_path,dict(summary,decisions=decisions,setCode=code,rarities=[c["rarity"] for c in cards]),True)
    save(registry_path,registry,True)
    save(OUT/"draft.json",dict(id=f"{key}-{today.replace('-','')}", date=today,
         category="업데이트", title=f"🃏 시리즈 도감에 「{name}」 추가!", summary="",
         details=[f"📍 위치: 시리즈 도감 → MEGA → {name}",
                  f"한국판 「{name}」 카드 {len(cards)}장을 수록 번호 순서로 확인할 수 있어요."]),True)


def verify(code):
    from audit_new_series_downstream import audit
    result = audit(code)
    checks = result["checks"]
    if result["status"] != "ok" or checks["artists"]["count"] != result["canonicalCount"]:
        raise ValueError(result)
    # The supplement appends a space and the rarity to its stored IDs.
    ar = {c["code"].split()[0].lower() for g in read("data/ar-supplement.json")
          if g["code"].lower() == code.lower() for c in g["cards"]}
    if set(checks["ar"]["missing"]) - ar:
        raise ValueError("AR coverage incomplete")
    national = read("data/national-cards.json")
    included = {c[2] for values in national["pokemon"].values() for c in values
                if national["sets"][c[1]][0].lower() == code.lower()}
    report = next(r for r in read(OUT/"report.json") if r.get("code")==code)
    groups = read("data/art-themes.json")["groups"]+[read("data/art-themes-crying.json")["group"]]
    targets = {g["code"]:g["cards"] for g in groups}
    for key in ("trainer-pokemon","fossil"):
        targets[key] = [c for g in read(f"data/{key}.json")["groups"] for c in g["cards"]]
    for key, entries in targets.items():
        expected = {code.lower()+"_"+n for n,d in report["decisions"].items() if d[key] is not False}
        actual = [c.get("code") for c in entries if c.get("set","").lower()==code.lower()]
        if len(actual) != len(expected) or set(actual) != expected:
            raise ValueError("theme mismatch "+key)
    for c in report["cards"]:
        if c["tab"] == 1 and code.lower()+"_"+c["number"] not in included:
            raise ValueError("national missing "+c["number"])
    save(OUT/"downstream.json",result,True)


if __name__ == "__main__":
    verify(sys.argv[1])
