#!/usr/bin/env python3
"""희귀도 통합 맵(data/rarity-map.json) 생성.

직접 인쇄 판독 우선, 혼합 추정 자료는 보수적으로 처리한다.
읽기 전용 희귀도 입력 + series.json 으로 새 파일 1개와 커버리지 리포트를 만든다. 기존 데이터는 수정하지 않는다.
"""
import argparse, json, re
from collections import Counter
from pathlib import Path

parser = argparse.ArgumentParser(description="Build rarity map without touching source catalogs")
parser.add_argument("--check", action="store_true", help="Compare generated map and audit without writing")
args = parser.parse_args()

official = json.load(open("data/rarity-official.json", encoding="utf-8"))["sets"]
dogam = json.load(open("data/rarity-dogam-newsets.json", encoding="utf-8"))["sets"]
printed = json.load(open("data/rarity-printed.json", encoding="utf-8"))["sets"]
ruled = json.load(open("data/rarity-rule-assigned.json", encoding="utf-8"))["sets"]
series = json.load(open("data/series.json", encoding="utf-8"))

# The printed file combines direct readings and inferred holo/Japanese values.
# Only non-mixed sets may override a contradictory scraped or secondary value.
# Mixed sets remain conservative until per-card evidence is available.
MIXED_PRINTED_SETS = {"sv8a", "m2a", "sv4a", "s4a", "sm8b", "sm12a"}
INVALID = {None, "", "N", "—", "-", "미확인", "미구분", "표기 없음"}
merged = {k: dict(v) for k, v in official.items()}
printed_conflicts = []
dogam_cards = 0
for code, by_rarity in dogam.items():
    for rarity, nums in by_rarity.items():
        for n in nums:
            if rarity not in INVALID and merged.setdefault(code, {}).get(n) in INVALID:
                merged[code][n] = rarity
                dogam_cards += 1

printed_cards = 0
for code, by_num in printed.items():
    for n, rarity in by_num.items():
        cur = merged.setdefault(code, {}).get(n)
        # 공식 자료의 "N"(표기 없음)은 광택/일본 R仕様 대조로 분류한 R·C 값으로 세분화한다.
        if rarity in INVALID:
            continue
        direct = code.lower() not in MIXED_PRINTED_SETS
        if cur not in INVALID and cur != rarity:
            printed_conflicts.append({"set": code, "number": n, "previous": cur, "printed": rarity, "directSet": direct})
        if cur in INVALID or direct:
            merged[code][n] = rarity
            printed_cards += 1

ruled_cards = 0
for code, by_num in ruled.items():
    for n, rarity in by_num.items():
        cur = merged.setdefault(code, {}).get(n)
        if rarity not in INVALID and cur in INVALID:
            merged[code][n] = rarity
            ruled_cards += 1

# 트레이너스(서포트·아이템·도구·스타디움)와 특수 에너지는 규칙 기반 기본값 C가 아니라 U로 둔다.
# 포켓몬 이름이 들어 있지 않고 "기본 ○ 에너지"가 아닌 카드만 대상이며, 공식·인쇄 표기로 확정된 값은 건드리지 않는다.
_dex = json.load(open("data/pokedex.json", encoding="utf-8"))
_dex = _dex if isinstance(_dex, list) else (_dex.get("pokemon") or _dex.get("records") or [])
POKEMON_NAMES = sorted({r["nameKo"] for r in _dex if isinstance(r, dict) and r.get("nameKo")}, key=len, reverse=True)
trainer_to_u = 0
for g in series:
    rule_set = ruled.get(g["code"], {})
    for c in g["cards"]:
        m = re.match(r".+_(\d+)", c["code"])
        if not m:
            continue
        n = m.group(1).zfill(3)
        name = c.get("name", "")
        if rule_set.get(n) != "C" or merged.get(g["code"], {}).get(n) != "C":
            continue
        if "기본" in name and "에너지" in name:
            continue
        if "에너지" in name or not any(p in name for p in POKEMON_NAMES):
            merged[g["code"]][n] = "U"
            trainer_to_u += 1
# 이름에 포켓몬 이름이 들어간 트레이너스("로토무자전거", "파이어메모리" 등)는 번호 위치로 보충한다:
# 정규 번호 구간에서 마지막 "순수 포켓몬 이름" 카드보다 뒤에 있는 카드는 트레이너스·에너지 구간이다.
POKEMON_SET = set(POKEMON_NAMES)
def _pure_pokemon(name):
    base = name.strip()
    for _ in range(3):
        base = re.sub(r"\s*(ex|EX|GX|V|VMAX|VSTAR|BREAK|V-UNION|LV\.X|◇|Δ)$", "", base).strip()
    base = re.sub(r"^(M|메가|원시|알로라의?|가라르의?|히스이의?|팔데아의?)\s*", "", base)
    return base in POKEMON_SET
for g in series:
    rule_set = ruled.get(g["code"], {})
    parsed = []
    for c in g["cards"]:
        m = re.match(r".+_(\d+)/(\d+)", c["code"])
        if m:
            parsed.append((int(m.group(1)), int(m.group(2)), c))
    if not parsed:
        continue
    total = parsed[0][1]
    last = max([n for n, _, c in parsed if n <= total and _pure_pokemon(c["name"])] or [0])
    if not last:
        continue
    for n, _, c in parsed:
        key = str(n).zfill(3)
        name = c.get("name", "")
        if not (last < n <= total) or rule_set.get(key) != "C" or merged.get(g["code"], {}).get(key) != "C":
            continue
        if "기본" in name and "에너지" in name:
            continue
        if any(name.startswith(p + " ") for p in POKEMON_NAMES):
            continue
        merged[g["code"]][key] = "U"
        trainer_to_u += 1
print("트레이너스·특수 에너지 C→U:", trainer_to_u)

# 최종 정리: 맵에 남은 "N"은 카드 자체 희귀도가 있으면 그 값으로, 프로모 세트(SV-P/S-P)는 PROMO로 맞춘다.
PROMO_SETS = {"SV-P", "S-P"}
own = {}
for g in series:
    for c in g["cards"]:
        m = re.match(r".+_(\d+)/", c["code"])
        if m and c.get("rarity") not in (None, "", "N", "—"):
            own[(g["code"], m.group(1).zfill(3))] = c["rarity"]
for code, by_num in merged.items():
    for n, v in list(by_num.items()):
        if v in INVALID:
            fallback = own.get((code, n)) or ("PROMO" if code in PROMO_SETS else None)
            if fallback in INVALID:
                del by_num[n]
            else:
                by_num[n] = fallback

cover, secret_blank = {}, Counter()
for g in series:
    if g.get("era") not in ("S", "SM", "SV", "M"):
        continue
    total = known = 0
    for c in g["cards"]:
        m = re.match(r".+_(\d+)/(\d+)", c["code"])
        if not m:
            continue
        total += 1
        n = m.group(1).zfill(3)
        if merged.get(g["code"], {}).get(n) not in INVALID or c.get("rarity") not in INVALID:
            known += 1
        elif int(n) > int(m.group(2)):
            secret_blank[g["code"]] += 1
    cover[g["code"]] = [known, total]

outputs = {
    "data/rarity-map.json": json.dumps(
        {"note": "한국판 직접 인쇄 판독 우선(광택·일본 자료 혼합 세트는 보수적으로 유지), 공식 스크랩, 보조 자료, 규칙 기반 보완. 키는 세트코드→3자리 카드번호→희귀도.",
         "sets": merged}, ensure_ascii=False, separators=(",", ":")) + "\n",
    "data/audits/rarity-map-audit.json": json.dumps(
        {"dogamAddedCards": dogam_cards,
         "printedAddedCards": printed_cards,
         "ruleAssignedCards": ruled_cards,
         "printedSourceConflicts": printed_conflicts,
         "setsWithSecretCardsStillBlank": dict(secret_blank.most_common()),
         "coverageKnownOverTotal": cover}, ensure_ascii=False, indent=2) + "\n",
}
if args.check:
    stale = [name for name, content in outputs.items()
             if not Path(name).exists() or Path(name).read_text(encoding="utf-8") != content]
    if stale:
        raise SystemExit("Rarity outputs out of sync: " + ", ".join(stale))
else:
    for name, content in outputs.items():
        Path(name).write_text(content, encoding="utf-8")
print(len(merged), sum(len(v) for v in merged.values()), dogam_cards, printed_cards, dict(secret_blank.most_common(12)))
