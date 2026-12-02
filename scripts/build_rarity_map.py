#!/usr/bin/env python3
"""희귀도 통합 맵(data/rarity-map.json) 생성.

우선순위: 공식 스크랩(data/rarity-official.json) > dogam 신규 세트(data/rarity-dogam-newsets.json) > 카드 이미지 인쇄 표기(data/rarity-printed.json).
읽기 전용 입력 3개 + series.json 으로 새 파일 1개와 커버리지 리포트를 만든다. 기존 데이터는 수정하지 않는다.
"""
import json, re
from collections import Counter
from pathlib import Path

official = json.load(open("data/rarity-official.json", encoding="utf-8"))["sets"]
dogam = json.load(open("data/rarity-dogam-newsets.json", encoding="utf-8"))["sets"]
printed = json.load(open("data/rarity-printed.json", encoding="utf-8"))["sets"]
ruled = json.load(open("data/rarity-rule-assigned.json", encoding="utf-8"))["sets"]
series = json.load(open("data/series.json", encoding="utf-8"))

merged = {k: dict(v) for k, v in official.items()}
dogam_cards = 0
for code, by_rarity in dogam.items():
    for rarity, nums in by_rarity.items():
        for n in nums:
            if n not in merged.setdefault(code, {}):
                merged[code][n] = rarity
                dogam_cards += 1

printed_cards = 0
for code, by_num in printed.items():
    for n, rarity in by_num.items():
        cur = merged.setdefault(code, {}).get(n)
        # 공식 자료의 "N"(표기 없음)은 광택/일본 R仕様 대조로 분류한 R·C 값으로 세분화한다.
        if cur is None or (cur == "N" and rarity in ("R", "C")):
            merged[code][n] = rarity
            printed_cards += 1

ruled_cards = 0
for code, by_num in ruled.items():
    for n, rarity in by_num.items():
        cur = merged.setdefault(code, {}).get(n)
        if cur is None or cur == "N":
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
    for n, v in by_num.items():
        if v == "N":
            by_num[n] = own.get((code, n)) or ("PROMO" if code in PROMO_SETS else "N")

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
        n = m.group(1)
        if n in merged.get(g["code"], {}) or c.get("rarity") not in (None, ""):
            known += 1
        elif int(n) > int(m.group(2)):
            secret_blank[g["code"]] += 1
    cover[g["code"]] = [known, total]

Path("data/rarity-map.json").write_text(json.dumps(
    {"note": "공식 스크랩 우선, 없으면 dogam(신규 세트), 그래도 없으면 카드 이미지 인쇄 표기. 키는 세트코드→3자리 카드번호→희귀도.",
     "sets": merged}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
Path("data/audits/rarity-map-audit.json").write_text(json.dumps(
    {"dogamAddedCards": dogam_cards,
     "printedAddedCards": printed_cards,
     "ruleAssignedCards": ruled_cards,
     "setsWithSecretCardsStillBlank": dict(secret_blank.most_common()),
     "coverageKnownOverTotal": cover}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(merged), sum(len(v) for v in merged.values()), dogam_cards, printed_cards, dict(secret_blank.most_common(12)))
