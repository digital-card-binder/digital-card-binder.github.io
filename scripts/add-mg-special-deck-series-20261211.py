#!/usr/bin/env python3
"""MEGA 스페셜 덱 세트 「메가장크로다일・메가망나뇽・메가팬텀」(공식 MG, 41장)을 시리즈 도감에 추가한다.
카드 이름·번호·일러스트레이터는 포켓몬코리아 공식 카드 검색(2026-12-11 확인)에서 읽었다.
기존 시리즈와 카드의 저장 키·순서는 건드리지 않고 목록 맨 뒤에만 추가한다. 다시 실행해도 중복 추가하지 않는다."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
path = ROOT / "data" / "series.json"
raw = path.read_text(encoding="utf8")
data = json.loads(raw)
if any(s["code"] == "MG" for s in data):
    print("MG already present"); raise SystemExit(0)

NUMBERED = """리아코|REND
엘리게이|Felicia Chen
메가장크로다일 ex|5ban Graphics
만타인|Shimaris Yukichi
찌로꼬치|OKUBO
꼬치조|Kyoko Umemoto
블리자포스|mashu
오거폰 우물의 가면|rika
에몽가|Tomowaka
멍파치|Ayako Ozaki
펄스멍|Orca
고오스|MARINA Chikazawa
고우스트|Kedamahadaitai Yawarakai
메가팬텀 ex|Ultimateinudog
깜까미|osare
세비퍼|hncl
깨봉이|OKUBO
더스트나|OKUBO
모르페코|kurumitsu
미뇽|HYOGONOSUKE
신뇽|Gemi
메가망나뇽 ex|5ban Graphics
치라미|Ayako Ozaki
치라치노|Ayako Ozaki
토네로스|Nisota Niso
이상한사탕|Studio Bora Inc.
포켓기어3.0|Toyste Beach
포켓몬 교체|Studio Bora Inc.
포켓패드|Studio Bora Inc.
하이퍼볼|Ayaka Yoshida
풍선|Studio Bora Inc.
가이|Teeziro
릴리에의 결심|Atsushi Furusawa
명희의 격려|Atsushi Furusawa
보스의 지령|akagi
빛나|Yuu Nishida
웨이트리스|Cona Nitanda
저지맨|kantaro""".split("\n")
ENERGIES = [("WAT", "기본 물 에너지"), ("LIG", "기본 번개 에너지"), ("DAR", "기본 악 에너지")]
assert len(NUMBERED) == 38
IMG = "https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/MG/MG_{}.png"
SRC = "https://pokemoncard.co.kr/cards/detail/BS2026011{:03d}"
cards = []
for i, line in enumerate(NUMBERED, 1):
    name, illu = line.split("|")
    cards.append({"code": f"mg_{i:03d}/038", "image": IMG.format(f"{i:03d}"), "owned": False, "status": "구함",
                  "name": name, "order": i, "source": SRC.format(i), "illustrator": illu})
for j, (tok, name) in enumerate(ENERGIES):
    cards.append({"code": f"mg_{tok}", "image": IMG.format(tok), "owned": False, "status": "구함",
                  "name": name, "order": 39 + j, "source": SRC.format(39 + j)})
series = {
    "code": "MG",
    "title": "스페셜 덱 세트 MEGA 「메가장크로다일・메가망나뇽・메가팬텀」 (41장)",
    "displayName": "스페셜 덱 세트 MEGA 「메가장크로다일・메가망나뇽・메가팬텀」",
    "era": "M",
    "release": "",
    "sourceProducts": ["MEGA 스페셜 덱 세트 MEGA 「메가장크로다일・메가망나뇽・메가팬텀」"],
    "cards": cards,
}
data.append(series)
path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""), encoding="utf8")
print("added MG", len(cards))
