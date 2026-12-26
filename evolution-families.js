"use strict";
(function (root) {
  const clean = value => String(value ?? "").normalize("NFKC").trim();
  const compact = value => clean(value).replace(/\s+/g, "").toLowerCase();
  const eraOrder = ["ORIGIN","ADV","DP","BW","XY","SM","S","SV","M","MEGA"];
  const numberOf = value => Number(String(value).match(/(?:^|_)(\d+)(?:\/|$)/)?.[1] || 0);
  const suffix = /^(?:[-–]?(?:ex|gx|v(?:max|star|-union)?|break|legend|lv\.?\d*|lv\.?x|[xyscgl]|gl|fb|sp|\*|☆|◇|δ|\(프리즘스타\)|\[다이맥스\]|\[거다이맥스\]|\[오리진폼\]|no\.|플라스마단|붉은달|모래땅도롱|슈레도롱|초목도롱|노말폼|디펜스폼|스피드폼|어택폼|[xy]))*$/i;
  const prohibited = /소울링크|에너지$|인형$|도감|셀카봉|자전거|메모리|로봇|포인터|캡$|의탐색$|의용소|체육관|흉내내기아가씨/;
  const prefix = /^(?:(?:.*?의)|알로라|가라르|히스이|팔데아|메가|m|찬란한|빛나는|어둠의|빛의|보스놀이|델타종|일격|연격|명탐정|지우|공중날기|파도타기|앙쥬|나쁜|통째로삼켜진|로켓단의)*$/i;
  function build(data, modern, legacy, exclusions, rarityMap={}) {
    if (data?.version !== 1 || data.species.length !== 1025) throw Error("진화 계보 데이터가 올바르지 않습니다.");
    const species = new Map(data.species.map(([number,name,en]) => [number,{number,name,en}]));
    const byName = data.species.map(([id,name]) => [id,compact(name)]).sort((a,b)=>b[1].length-a[1].length);
    const nameToId = new Map(byName.map(([id,name])=>[name,id]));
    const groups = [];
    const memberGroups = new Map();
    for (const [id, members] of data.families) {
      const parents = new Map(members);
      const depth = n => parents.get(n) ? 1 + depth(parents.get(n)) : 0;
      const order = members.map(([n])=>({...species.get(n),depth:depth(n),parent:parents.get(n)})).sort((a,b)=>a.depth-b.depth||a.number-b.number);
      const group = {code:"family-"+id,name:species.get(id).name+" 계열",number:id,members:order,cards:[],description:order.map(x=>x.name).join(" · "),badge:"진화 계열"};
      groups.push(group);
      for(const member of order) memberGroups.set(member.number,group);
    }
    function cardSpecies(card) {
      const title = compact(card.name);
      if (!title || prohibited.test(title)) return [];
      const matched = new Set();
      // A card naming several Pokémon belongs to each corresponding family.
      for(let part of title.split(/[&＋+・·]/)) {
        part=part.replace(/\(δ종\)|\(델타종\)|\[델타종\]/g,"").replace(/갤럭시단$|로켓단$|마그마단$|스컬단$|아쿠아단$|플라스마단$|플레어단$/,"");
        let selected = false;
        for(const [id,name] of byName) {
          const at=part.lastIndexOf(name);
          if(at<0)continue;
          const before=part.slice(0,at),after=part.slice(at+name.length);
          if(prefix.test(before)&&suffix.test(after)) {matched.add(id);selected=true;break;}
        }
        // Explicit verified Pokémon names cover unusual legacy spellings.
        if(!selected && title === compact(card.name) && !matched.size) {
          const explicit = nameToId.get(compact(card.pokemonName));
          if(explicit)matched.add(explicit);
        }
      }
      return [...matched];
    }
    const dedup = new Set();
    const omitted = new Set((exclusions?.exclusions||[]).map(x=>compact(x.setCode)+"::"+compact(x.cardCode)));
    const raritySets=new Map(Object.entries(rarityMap.sets||{}).map(([k,v])=>[compact(k).replace(/\+/g,"plus"),v]));
    const sets = new Map();
    for(const group of [...modern,...legacy])sets.set(compact(group.code),group);
    for(const [setIndex,group] of [...sets.values()].entries()) {
      for(const item of group.cards||[]) {
        const code=clean(item.code||item.meta);
        if(!code)continue;
        const key=compact(group.code)+"::"+compact(code);
        if(omitted.has(key)||dedup.has(key))continue;
        dedup.add(key);
        const matches=cardSpecies(item);
        const targets=new Map();
        for(const id of matches) {
          const g=memberGroups.get(id);
          if(!g)continue;
          const member=g.members.find(x=>x.number===id);
          if(!targets.has(g))targets.set(g,[]);
          targets.get(g).push(member);
        }
        const image=clean(item.originalImage||item.image);
        const unavailable=/\/cards\/jp\/|\/jp\/|JP 참고|일본판 참고/i.test(image+" "+clean(item.imageReferenceNote));
        for(const [g,members] of targets) {
          const member=members.sort((a,b)=>a.depth-b.depth||a.number-b.number)[0];
          g.cards.push({code,set:clean(group.code),setName:clean(group.displayName||group.title),series:group.era||(/^sv/i.test(group.code)?"SV":/^m/i.test(group.code)?"M":""),cardNumber:clean(item.cardNumber||code.slice(code.indexOf("_")+1)),name:clean(item.name||item.pokemonName),image:unavailable?"":image,originalImage:unavailable?"":image,rarity:clean(item.rarity||raritySets.get(compact(group.code).replace(/\+/g,"plus"))?.[String(numberOf(code)).padStart(3,"0")]),owned:false,category:member.name,memberId:member.number,memberIds:members.map(x=>x.number),stage:member.depth,release:clean(group.koRelease||group.release),setIndex,cardOrder:Number(item.order)||numberOf(code),meta:clean(group.code)+"|"+code,accountIndex:0,unavailable});
        }
      }
    }
    function eraRank(card) { const i=eraOrder.indexOf(card.series); return i<0?99:i; }
    for(const group of groups) {
      group.cards.sort((a,b)=>a.stage-b.stage||a.memberId-b.memberId||eraRank(a)-eraRank(b)||Number(!a.release)-Number(!b.release)||a.release.localeCompare(b.release)||(a.series==="XY"&&b.series==="XY"&&!a.release&&!b.release?b.setIndex-a.setIndex:a.setIndex-b.setIndex)||a.cardOrder-b.cardOrder||a.code.localeCompare(b.code));
      group.cover=group.cards.find(c=>c.memberId===group.number&&c.image)?.image||group.cards.find(c=>c.image)?.image||"";
    }
    return {groups,source:data.source,sources:[{name:"진화 관계 데이터",url:data.source,note:"PokeAPI 종별 진화 관계"}],cardCount:groups.reduce((n,g)=>n+g.cards.length,0),uniqueCount:new Set(groups.flatMap(g=>g.cards.map(c=>c.meta))).size};
  }
  function matchesGroup(group, query) {
    const q=compact(query).replace(/^#/,"");
    return !q||group.members.some(m=>compact(m.name).includes(q)||compact(m.en).includes(q)||(/^\d+$/.test(q)&&Number(q)===m.number));
  }
  async function load() {
    const read=async path=>{const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error(path+" "+r.status);return r.json();};
    const [data,modern,legacy,exclusions,rarityMap]=await Promise.all(["evolution-families.json","series-lite.json","series-legacy.json","series-collection-exclusions.json","rarity-map.json"].map(name=>read("./data/"+name)));
    return build(data,modern,legacy,exclusions,rarityMap);
  }
  root.DcbEvolutionFamilies=Object.freeze({build,load,matchesGroup});
})(typeof window!=="undefined"?window:globalThis);
