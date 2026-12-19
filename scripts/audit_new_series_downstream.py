#!/usr/bin/env python3
"""Generic read-only audit for newly added series and downstream dex coverage."""
import argparse,json,re,sys
from functools import lru_cache
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
DATA=ROOT/"data"
@lru_cache(maxsize=None)
def read(name): return json.loads((DATA/name).read_text(encoding="utf-8"))
def groups(v,key="groups"): return v if isinstance(v,list) else v.get(key,[])
def norm(v): return str(v or "").strip().lower().replace("+","plus")
def set_code(card): return str(card.get("set") or str(card.get("meta","")).split(" · ")[-1]).strip()
def card_num(card): return str(card.get("cardNumber") or str(card.get("meta","")).split(" · ",1)[0]).split("/")[0].lstrip("0") or "0"
def card_identity(card): return str(card.get("code") or card.get("id") or card.get("meta") or "").strip().lower()
def catalog_entries(index,code):
  g=next((g for g in index["groups"] if norm(g[0])==norm(code)),None)
  return g[4] if g else None
def set_cards(payload,code,key="groups"):
  return [c for g in groups(payload,key) for c in g.get("cards",[]) if norm(set_code(c))==norm(code)]
def audit(code):
  series=read("series.json"); index=read("pokemon-search-index.json")
  sg=next((g for g in series if norm(g.get("code"))==norm(code)),None)
  canonical=sg.get("cards",[]) if sg else []; entries=catalog_entries(index,code)
  out={"set":code,"status":"ok","canonicalCount":len(canonical),"checks":{},"pending":[]}
  if not sg or entries is None:
    out["status"]="error";out["errors"]=["series or search catalog group missing"];return out
  ids=[str(c.get("code","")).lower() for c in canonical]; catids=[str(e[0]).lower() for e in entries]
  out["checks"]["series"]={"count":len(ids),"duplicateIds":[k for k,v in Counter(ids).items() if v>1]}
  out["checks"]["catalog"]={"count":len(catids),"missingCards":sorted(set(ids)-set(catids)),"duplicateIds":[k for k,v in Counter(catids).items() if v>1]}
  pokemon=groups(read("pokemon-collections.json"))+groups(read("pokemon-collections-21-40.json"))
  names={str(g.get("name","")).strip() for g in pokemon}
  expected={(str(e[1]).strip(),str(e[0]).lower().split("_",1)[-1].split("/")[0].lstrip("0") or "0") for e in entries if str(e[1]).strip() in names}
  actual={(str(g.get("name","")).strip(),card_num(c)) for g in pokemon for c in g.get("cards",[]) if norm(set_code(c))==norm(code)}
  dup=Counter((i,card_identity(card)) for i,g in enumerate(pokemon) for card in g.get("cards",[]) if norm(set_code(card))==norm(code))
  out["checks"]["pokemonCollections"]={"expectedNameSlots":len(expected),"actualSetSlots":len(actual),"missing":sorted(expected-actual),"duplicates":[f"{i}:{identity}" for (i,identity),v in dup.items() if identity and v>1]}
  artists=set_cards(read("artists.json"),code,"artists")
  out["checks"]["artists"]={"count":len(artists),"duplicateIds":[k for k,v in Counter(card_identity(c) for c in artists).items() if k and v>1]}
  if any(len(e)>10 and e[10] for e in entries) and not artists: out["pending"].append("artists illustrator metadata needs review")
  ar=groups(read("ar.json"))+groups(read("ar-supplement.json")); ag=next((g for g in ar if norm(g.get("code"))==norm(code)),{})
  arids=[str(c.get("code","")).lower() for c in ag.get("cards",[])]
  ar_expected={str(e[0]).lower() for e in entries if len(e)>9 and str(e[9]).upper() in {"AR","CHR","SAR","CSR","SR","UR","HR","MUR","SSR"}}
  out["checks"]["ar"]={"count":len(arids),"missing":sorted(ar_expected-set(arids)),"duplicateIds":[k for k,v in Counter(arids).items() if v>1]}
  audit_file=DATA/"audits"/f"theme-{norm(code)}-strict-audit.json"
  if not audit_file.exists(): out["pending"].append("artThemes strict audit missing")
  else:
    t=read(Path("audits")/audit_file.name)
    if t.get("status")!="complete" or int(t.get("reviewedCardCount",0))!=len(canonical): out["pending"].append("artThemes strict audit incomplete")
  for name,file in [("trainerPokemon","trainer-pokemon.json"),("fossil","fossil.json")]:
    cards=set_cards(read(file),code); vals=[str(c.get("code") or c.get("meta","")).lower() for c in cards]
    out["checks"][name]={"count":len(vals),"duplicateIds":[k for k,v in Counter(vals).items() if k and v>1]}
  decisions=read(Path("audits")/audit_file.name).get("decisions",{}) if audit_file.exists() else {}
  if decisions:
    reviewed_ar={cid.split()[0] for cid in arids}
    out["checks"]["ar"]["missing"]=sorted(ar_expected-reviewed_ar)
  for name in ("people","world"):
    verified=bool(canonical) and all(decisions.get(c["code"].split("_",1)[-1],{}).get(name) is False for c in canonical)
    out["checks"][name]={"status":"curated","reviewRequired":not verified}
    if not verified: out["pending"].append(name+" curated review required")
  hard=[]
  for name,c in out["checks"].items():
    for field in ("missingCards","missing","duplicates","duplicateIds"):
      if c.get(field) and not (name == "ar" and field == "missing"): hard.append(name+":"+field)
  if hard: out["status"]="error";out["errors"]=hard
  elif out["pending"]: out["status"]="pending-review"
  return out
def main():
  p=argparse.ArgumentParser();p.add_argument("--set",action="append");p.add_argument("--latest",action="store_true");p.add_argument("--strict",action="store_true");p.add_argument("--fail-on-error",action="store_true");p.add_argument("--output");p.add_argument("--check",action="store_true");a=p.parse_args()
  series_codes=[g.get("code") for g in read("series.json")]; codes=a.set or ([series_codes[-1]] if a.latest and series_codes else series_codes); report={"schemaVersion":1,"sets":[audit(c) for c in codes if c]}
  serialized=json.dumps(report,ensure_ascii=False,indent=2)+"\n"
  if a.output:
    target=ROOT/a.output
    if a.check:
      if not target.exists() or target.read_text(encoding="utf-8")!=serialized: return 1
    else:
      target.parent.mkdir(parents=True,exist_ok=True);target.write_text(serialized,encoding="utf-8")
  print(serialized,end="")
  return 1 if (a.strict and any(x["status"]!="ok" for x in report["sets"])) or (a.fail_on_error and any(x["status"]=="error" for x in report["sets"])) else 0
if __name__=="__main__": raise SystemExit(main())
