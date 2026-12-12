// 카드 레이더 재고 스냅샷 수집기.
// 화면(card-radar.js)이 쓰는 endpoint/parseRetail/liveQueries를 그대로 불러 와서,
// 전국 격자 중 일부 구간(--points N)만 돌아가며 조회하고 data/card-radar-stock-snapshot.json에 합쳐 쓴다.
// 무료 운영 원칙: GitHub Actions 예약 실행 + 정적 JSON. 외부 서버 비용 없음.
// 외부 조회 서비스에 부담을 주지 않도록 제공사별로 순차 호출하고, 연속 실패하면 그 제공사는 이번 실행에서 멈춘다.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {GRID} from "./radar-stock-grid.mjs";

export const SNAPSHOT_PATH=new URL("../data/card-radar-stock-snapshot.json",import.meta.url);
export const MAX_ITEM_AGE_MS=12*3600*1000; // 화면 표시 허용 시간과 같아야 한다.
const PROVIDERS=["cu","seveneleven","gs25","emart24"];
const KEYWORDS_PER_POINT=Number(process.env.RADAR_KEYWORDS||14);

function loadRadar(){
  const src=readFileSync(new URL("../card-radar.js",import.meta.url),"utf8");
  const hooked=src.replace(/\}\)\(\);\s*$/,
    "globalThis.__radarCollect={state,endpoint,parseRetail,liveQueries};})();");
  if(hooked===src)throw Error("RADAR_SCRIPT_CONTRACT_CHANGED");
  const context={document:{readyState:"loading",addEventListener(){}},
    window:{},navigator:{},URL,URLSearchParams,Date,Math,console};
  runInNewContext(hooked,context,{filename:"card-radar.js"});
  return context.__radarCollect;
}

const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const identity=(item)=>String(item.retailerSku||"").trim()?
  "sku:"+String(item.retailerSku).toLowerCase():
  "name:"+String(item.name||"").normalize("NFKC").toLowerCase().replace(/\s+/g,"");
const storeKey=(s)=>(s.retailerId||s.chain||"")+"|"+s.id;

export function mergeReadings(previous,readings,now){
  const stores=new Map();
  for(const s of previous.stores||[]){
    const items=(s.items||[]).filter(i=>now-Date.parse(i.checkedAt)<MAX_ITEM_AGE_MS&&i.quantity>0);
    if(items.length)stores.set(storeKey(s),{...s,items});
  }
  for(const r of readings){
    const key=storeKey(r.store);
    const item=r.store.items[0];
    let target=stores.get(key);
    if(!target){
      if(item.quantity<=0)continue; // 재고 없는 매장은 파일에 싣지 않는다(용량·정직성).
      target={id:r.store.id,retailerId:r.store.retailerId,chain:r.store.chain,
        name:r.store.name,address:r.store.address,kind:r.store.kind,
        lat:r.store.lat,lng:r.store.lng,items:[]};
      stores.set(key,target);
    }
    const idx=target.items.findIndex(i=>identity(i)===identity(item));
    const clean={code:item.code,name:item.name,quantity:item.quantity,
      retailerSku:item.retailerSku||"",checkedAt:item.checkedAt,provider:item.provider,
      packageUnit:item.packageUnit};
    if(item.quantity<=0){ // 이번 조회에서 0이면 이전 재고 표시를 지운다.
      if(idx>=0)target.items.splice(idx,1);
      if(!target.items.length)stores.delete(key);
      continue;
    }
    if(idx>=0)target.items[idx]=clean;else target.items.push(clean);
  }
  return [...stores.values()].sort((a,b)=>storeKey(a).localeCompare(storeKey(b)));
}

async function main(){
  const pointCount=Number((process.argv.find(a=>a.startsWith("--points="))||"--points=14").split("=")[1]);
  const radar=loadRadar();
  const {state,endpoint,parseRetail,liveQueries}=radar;
  state.radiusKm=10;state.pack="";
  const keywords=liveQueries().slice(0,KEYWORDS_PER_POINT);
  const previous=existsSync(SNAPSHOT_PATH)?JSON.parse(readFileSync(SNAPSHOT_PATH,"utf8")):{};
  let cursor=Number.isInteger(previous.cursor)?previous.cursor%GRID.length:0;
  const points=[];
  for(let i=0;i<Math.min(pointCount,GRID.length);i++)points.push(GRID[(cursor+i)%GRID.length]);
  cursor=(cursor+points.length)%GRID.length;
  const readings=[];
  const outcome={};
  const started=Date.now();
  async function runProvider(provider){
    let consecutiveFailures=0,broken=false;
    outcome[provider]={ok:0,fail:0,skipped:0};
    for(const point of points){
      for(const keyword of keywords){
        if(broken){outcome[provider].skipped++;continue;}
        // 단일 스레드이므로 state를 바꿔도 같은 제공사 안에서는 안전하다. 제공사끼리는 순차 실행한다.
        state.center={lat:point.lat,lng:point.lng};
        const url=endpoint(provider,keyword,point.area);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),12000);
        try{
          const res=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});
          if(!res.ok)throw new Error("HTTP "+res.status);
          const payload=await res.json();
          const rows=parseRetail(provider,payload,new Date().toISOString(),keyword);
          for(const store of rows)readings.push({store});
          outcome[provider].ok++;consecutiveFailures=0;
        }catch(error){
          outcome[provider].fail++;consecutiveFailures++;
          // emart24의 "PLU 코드를 찾을 수 없음"처럼 상품 하나만 실패하는 경우가 있어,
          // 이번 실행에서 성공이 한 번도 없고 연속 8회 실패했을 때만 그 제공사를 멈춘다.
          if(consecutiveFailures>=8&&outcome[provider].ok===0)broken=true;
        }finally{clearTimeout(timer);}
        await sleep(250);
      }
    }
  }
  // 제공사별 상태(state.center)가 겹치지 않도록 한 번에 한 제공사씩 순차 실행한다.
  for(const provider of PROVIDERS)await runProvider(provider);
  const now=Date.now();
  const stores=mergeReadings(previous,readings,now);
  const totalOk=Object.values(outcome).reduce((n,o)=>n+o.ok,0);
  const snapshot={schemaVersion:1,
    source:{kind:"public-aggregator",note:"공개 재고 조회 응답을 주기적으로 수집한 결과입니다. 판매처 원본 갱신 시각은 알 수 없고 실제 매장 재고와 다를 수 있습니다."},
    generatedAt:new Date(now).toISOString(),
    maxAgeHours:MAX_ITEM_AGE_MS/3600000,
    cursor,gridSize:GRID.length,
    lastRun:{points:points.map(p=>p.id),keywords:keywords.length,outcome,
      seconds:Math.round((Date.now()-started)/1000)},
    stores};
  if(totalOk===0){
    console.error("모든 조회가 실패해 스냅샷을 갱신하지 않습니다.",JSON.stringify(outcome));
    process.exitCode=0; // 일시적 장애로 워크플로를 실패 처리하지 않는다(이전 스냅샷 유지).
    return;
  }
  mkdirSync(new URL("../data/",import.meta.url),{recursive:true});
  writeFileSync(SNAPSHOT_PATH,JSON.stringify(snapshot)+"\n");
  console.log(JSON.stringify({points:snapshot.lastRun.points,outcome,stores:stores.length}));
}
if(/collect-radar-stock\.mjs$/.test(process.argv[1]||""))await main();
