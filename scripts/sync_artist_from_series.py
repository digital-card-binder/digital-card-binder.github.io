#!/usr/bin/env python3
"""공식 사이트에 작가가 표기된 시리즈 카드 중 작가도감에 없는 카드를 채운다.

- 기준: data/series.json 카드의 illustrator(공식 카드 상세 페이지 표기)와 data/artist-roster.json.
- 작가가 목록(roster)에 있고, 그 카드(이미지 기준)가 어느 작가 도감에도 없을 때만 추가한다.
- 같은 작가에 같은 (세트, 번호) 카드가 이미 있으면(이미지 주소만 다른 같은 카드) 추가하지 않는다.
- 기존 카드는 지우거나 순서(order)를 바꾸지 않는다(사용자 수집 기록 보호). 새 카드는 뒤 번호로 붙인다.
- 작가 표기가 없는 카드와, 이미 다른 작가로 들어 있는 카드는 건드리지 않고 보고서에만 남긴다.

사용: python scripts/sync_artist_from_series.py [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from sync_artist_dex import display_key, norm_artist, printed_number  # noqa: E402

ARTISTS_PATH = ROOT / "data" / "artists.json"
ROSTER_PATH = ROOT / "data" / "artist-roster.json"
SERIES_PATH = ROOT / "data" / "series.json"
REPORT_PATH = ROOT / "data" / "audits" / "artist-series-fill.json"
OFFICIAL_CARDS_URL = "https://pokemoncard.co.kr/cards"
OFFICIAL_IMAGE_PREFIX = "https://cards.image.pokemonkorea.co.kr/data/"


def image_stem(url: str) -> str:
    name = str(url or "").split("?", 1)[0].rsplit("/", 1)[-1].lower()
    return re.sub(r"\.\w+$", "", name)


def image_set(url: str, fallback: str) -> str:
    parts = str(url or "").split("?", 1)[0].split("/")
    if len(parts) >= 2 and re.fullmatch(r"[A-Za-z0-9+\-]+", parts[-2] or "") and "_" in parts[-1]:
        return parts[-2]
    return fallback


def card_number(code: str, rarity: str) -> str:
    match = re.match(r"^[^_]+_(.+)$", str(code or "").strip())
    text = match.group(1) if match else str(code or "").strip()
    if rarity and not text.endswith(rarity):
        text = f"{text} {rarity}"
    return text


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--set", help="Only append verified credits for this set")
    args = parser.parse_args()

    roster = [str(n).strip() for n in json.loads(ROSTER_PATH.read_text(encoding="utf-8"))["artists"] if str(n).strip()]
    roster_by_norm = {norm_artist(name): name for name in roster}
    payload = json.loads(ARTISTS_PATH.read_text(encoding="utf-8"))
    by_name = {artist["name"]: artist for artist in payload["artists"]}
    series = json.loads(SERIES_PATH.read_text(encoding="utf-8"))
    if args.set:
        series = [g for g in series if g["code"] == args.set]
        if len(series) != 1:
            raise ValueError(args.set)
        for card in series[0]["cards"]:
            artist = card["illustrator"]
            if norm_artist(artist) not in roster_by_norm:
                roster.append(artist)
                roster_by_norm[norm_artist(artist)] = artist
        original = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
        if original["artists"] != roster:
            original["artists"] = roster
            ROSTER_PATH.write_text(json.dumps(original, ensure_ascii=False, indent=2)+"\n", encoding="utf8")

    owner_by_stem: dict[str, str] = {}
    identities: dict[str, set] = defaultdict(set)
    for artist in payload["artists"]:
        for card in artist["cards"]:
            owner_by_stem[image_stem(card["image"])] = artist["name"]
            number = printed_number(card.get("cardNumber"))
            identities[artist["name"]].add((str(card["set"]).casefold(), number))
            
    added: dict[str, list] = defaultdict(list)
    no_illustrator = 0
    unknown_artist: Counter = Counter()
    other_owner: list = []
    unverified: list = []
    # 이미지는 다른 곳이어도, 공식 카드 상세 페이지의 번호·이름·작가를 직접 대조한 카드는 검증된 것으로 본다.
    verified_path = ROOT / "data" / "audits" / "promo-official-illustrator-verified.json"
    verified_cards = set()
    if verified_path.exists():
        for item in json.loads(verified_path.read_text(encoding="utf-8")).get("cards", []):
            verified_cards.add((str(item["set"]), item["order"]))
    for group in series:
        for card in group.get("cards", []):
            illustrator = str(card.get("illustrator") or "").strip()
            image = str(card.get("image") or "").strip()
            if not illustrator:
                no_illustrator += 1
                continue
            name = roster_by_norm.get(norm_artist(illustrator))
            if not name:
                unknown_artist[illustrator] += 1
                continue
            stem = image_stem(image)
            if not stem or not image:
                continue
            owner = owner_by_stem.get(stem)
            if owner:
                if norm_artist(owner) != norm_artist(name):
                    other_owner.append({"set": group["code"], "card": card.get("code"), "name": card.get("name"),
                                        "officialIllustrator": name, "inDexUnder": owner})
                continue
            set_code = image_set(image, str(group["code"]))
            rarity = str(card.get("rarity") or "").strip()
            number = card_number(card.get("code"), rarity)
            identity = (set_code.casefold(), printed_number(number))
            if identity in identities[name]:
                continue
            # 검증 규칙: 공식 이미지이거나 공식 카드 상세(pokemoncard.co.kr) 출처가 있는 카드만 추가한다.
            source = str(card.get("source") or "")
            official_checked = (str(group["code"]), card.get("order")) in verified_cards
            if not (official_checked or image.startswith(OFFICIAL_IMAGE_PREFIX) or "pokemoncard.co.kr" in source or "pokemonkorea.co.kr" in image):
                unverified.append({"set": group["code"], "card": card.get("code"), "name": card.get("name"),
                                   "officialIllustrator": name, "source": source})
                continue
            entry_artist = by_name.get(name)
            if entry_artist is None:
                entry_artist = {"name": name, "cards": []}
                by_name[name] = entry_artist
            entry = {
                "order": len(entry_artist["cards"]) + 1,
                "name": str(card.get("name") or "").strip(),
                "owned": False,
                "set": set_code,
                "rarity": rarity,
                "image": image,
                "imageBw": "",
                # 공식 이미지가 아닌 카드는 공식 카드 검색 주소를 출처로 쓴다(작가 데이터 검증 규칙).
                "source": (str(card.get("source"))
                           if "pokemoncard.co.kr" in str(card.get("source") or "")
                           else OFFICIAL_CARDS_URL),
                "cardNumber": number,
            }
            if not entry["name"]:
                continue
            entry_artist["cards"].append(entry)
            owner_by_stem[stem] = name
            identities[name].add(identity)
            added[name].append({"set": set_code, "cardNumber": number, "name": entry["name"], "series": group["code"]})

    artists = [by_name[name] for name in roster if name in by_name and by_name[name]["cards"]]
    for artist in artists:
        for position, card in enumerate(sorted(artist["cards"], key=display_key), 1):
            card["displayOrder"] = position

    # 안전장치: 기존 카드는 하나도 빠지거나 바뀌면 안 된다.
    before = json.loads(ARTISTS_PATH.read_text(encoding="utf-8"))
    after = {a["name"]: {(c["order"], c["set"], c["cardNumber"], c["name"], c["image"]) for c in a["cards"]} for a in artists}
    for artist in before["artists"]:
        for card in artist["cards"]:
            if (card["order"], card["set"], card["cardNumber"], card["name"], card["image"]) not in after.get(artist["name"], set()):
                raise SystemExit(f"기존 카드가 바뀌었습니다: {artist['name']} {card['set']} {card['cardNumber']}")

    new_artists = [a["name"] for a in artists if a["name"] not in {x["name"] for x in before["artists"]}]
    payload["artists"] = artists
    payload["artistCount"] = len(artists)
    payload["cardCount"] = sum(len(a["cards"]) for a in artists)
    payload["ownedCount"] = 0
    report = {
        "source": "data/series.json illustrator (공식 카드 상세 페이지 표기)",
        "addedCount": sum(len(v) for v in added.values()),
        "addedArtistCount": len(added),
        "newVisibleArtists": new_artists,
        "addedBySeries": dict(Counter(row["series"] for rows in added.values() for row in rows)),
        "noIllustratorSeriesCards": no_illustrator,
        "unknownArtists": dict(unknown_artist),
        "creditedToOtherInDex": other_owner,
        "heldUnverifiedSource": unverified,
        "added": added,
    }
    print(f"added {report['addedCount']} cards to {report['addedArtistCount']} artists; "
          f"new visible artists {new_artists}; total artists {payload['artistCount']} cards {payload['cardCount']}; "
          f"no-illustrator series cards {no_illustrator}; credited-to-other {len(other_owner)}; held-unverified {len(unverified)}; unknown artists {len(unknown_artist)}")
    if args.dry_run:
        return 0
    ARTISTS_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
