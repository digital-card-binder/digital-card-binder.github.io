#!/usr/bin/env python3
"""30th CELEBRATION 프리미엄 덱 세트 「에브이·블래키」(공식 MF, 49장)를 시리즈 도감에 추가한다.
카드 이름·번호·일러스트레이터는 포켓몬코리아 공식 카드 검색(2026-12-09 발매일 확인)에서 읽었다.
기존 시리즈와 카드의 저장 키·순서는 건드리지 않고 목록 맨 뒤에만 추가한다. 다시 실행해도 중복 추가하지 않는다."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
path = ROOT / "data" / "series.json"
raw = path.read_text(encoding="utf8")
data = json.loads(raw)
if any(s["code"] == "MF" for s in data):
    print("MF already present"); raise SystemExit(0)

NUMBERED = """트로피우스|Minahamu
체리버|Kurata So
체리꼬|takashi shiraishi
식스테일|miki kudo
나인테일|kodama
비크티니|Jiro Sasumo
제라오라|Bun Toujo
일레즌|Shimaris Yukichi
스트린더|Haru Akasaka
뮤츠|Nisota Niso
뮤|Cona Nitanda
마릴|Saya Tsuruta
마릴리|Kagemaru Himeno
에브이 ex|5ban Graphics
크레세리아|KEIICHIRO ITO
큐아링|sui
블래키 ex|Keisuke Azuma
니로우|Kouki Saitou
조로아|Atsuya Uki
조로아크|Shiburingaru
모노두|Gapao
디헤드|IKEDA Saki
삼삼드래|Ryuta Fuse
캥카|Pani Kobayashi
이브이|En Morikura
이브이|Hitoshi Ariga
메테노|ryoma uratsuka
상처약|Ayaka Yoshida
크래시 해머|Ayaka Yoshida
포켓몬 교체|Studio Bora Inc.
포켓몬 캐처|Studio Bora Inc.
포켓패드|Studio Bora Inc.
하이퍼볼|Ayaka Yoshida
가이|Teeziro
릴리에의 결심|Atsushi Furusawa
보스의 지령|akagi
아이리스의 투지|yuu
웅의 스카우트|Teeziro
웨이트리스|Cona Nitanda
저지맨|kantaro
비크티니|satoma
제라오라|HACCAN
에브이 ex|REND
블래키 ex|REND""".split("\n")
ENERGIES = [("GRA", "기본 풀 에너지"), ("FIR", "기본 불꽃 에너지"), ("LIG", "기본 번개 에너지"),
            ("PSY", "기본 초 에너지"), ("DAR", "기본 악 에너지")]
assert len(NUMBERED) == 44
IMG = "https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/MF/MF_{}.png"
SRC = "https://pokemoncard.co.kr/cards/detail/BS2026009{:03d}"
cards = []
for i, line in enumerate(NUMBERED, 1):
    name, illu = line.split("|")
    cards.append({"code": f"mf_{i:03d}/040", "image": IMG.format(f"{i:03d}"), "owned": False, "status": "구함",
                  "name": name, "order": i, "source": SRC.format(19 + i), "illustrator": illu})
for j, (tok, name) in enumerate(ENERGIES):
    cards.append({"code": f"mf_{tok}", "image": IMG.format(tok), "owned": False, "status": "구함",
                  "name": name, "order": 45 + j, "source": SRC.format(64 + j)})
series = {
    "code": "MF",
    "title": "30th CELEBRATION 프리미엄 덱 세트 「에브이·블래키」 (49장)",
    "displayName": "30th CELEBRATION 프리미엄 덱 세트 「에브이·블래키」",
    "era": "M",
    "release": "2026-12-09",
    "sourceProducts": ["MEGA 「30th CELEBRATION 프리미엄 덱 세트 에브이·블래키」"],
    "cards": cards,
}
data.append(series)
path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""), encoding="utf8")
print("added MF", len(cards))
