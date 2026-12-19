import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, "scripts")
import official_series as k


class Official(unittest.TestCase):
    def test_pending(self):
        with patch.object(k, "listing", side_effect=AssertionError):
            self.assertEqual(k.examine("파동시커", [], {})["status"], "waiting")

    def test_tabs(self):
        def mock(path, form):
            i = form["CardTypeNum"]
            rows = [] if form["limit"] else [{"CardNum":f"BS20260050{i:02}",
                   "feature_image":f"wmimages/MEGA/M6/M6_{i:03}.png?w=400"}]
            return json.dumps(dict(status=True,count=len(rows),result=rows,limit=form["limit"]+1))
        rows = k.listing("fixture",mock)
        self.assertEqual(len(rows),3)
        del rows["BS2026005002"]
        self.assertEqual(k.gaps(rows),{"BS2026005002":[0,"wmimages/MEGA/M6/M6_002.png"]})

    def test_detail(self):
        page = """<img src="/public-assets/home/data/cards.image_www/data/wmimages/MEGA/M6/M6_001.webp?w=512" class="feature_image">
        <span class="p_num">001/076<span id="no_wrap_by_admin"> C </span></span>
        <p class="illustrator">일러스트<br />Satoshi Ito</p>
        <span class="card-hp title">헤라크로스</span><a class="search_href">fixture</a>"""
        def parse(s):
            return k.parse_detail(s,"fixture","BS2026005001",[1,"wmimages/MEGA/M6/M6_001.png"])
        self.assertEqual(parse(page)["rarity"],"C")
        for s in (page.replace(" C "," N "),page.replace("001/","002/"),page.replace("fixture","other"),
                  page.replace("/public-assets","https://example.com/public-assets")):
            with self.assertRaises(ValueError):
                parse(s)

    def test_integrity(self):
        rows = [dict(code="M7",number=f"{i:03}/002",pixels=str(i)) for i in [1,2]]
        k.validate(rows,2,"M7")
        for bad in [rows[:1],rows[::-1],[rows[0]]*2,[rows[0],dict(rows[1],pixels="1")]]:
            with self.assertRaises(ValueError):
                k.validate(bad,2,"M7")

    def test_real_audited_pixels_and_pending(self):
        refs = k.audited_pixels()
        self.assertTrue(refs)
        pixels = next(iter(refs))
        card = dict(number="001/001",sha256="new",pixels=pixels,name="fixture",rarity="C",illustrator="artist")
        pending, verdict = k.assess([card],{},refs)
        self.assertIn("trainer-pokemon",pending["001/001"])
        self.assertIn("sleeping",verdict["001/001"])
        review = {"cards":{"001/001":dict(sha256="new",printed=["fixture","001/001","C","artist"],
                      printVariants=[],themes={t:False for t in k.themes()})}}
        self.assertFalse(k.assess([card],review,{})[0])
        card["sha256"]="changed"
        self.assertIn("printed",k.assess([card],review,{})[0]["001/001"])
