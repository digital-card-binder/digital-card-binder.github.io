// Public catalog files only. Use exactly the runtime routing and repair rules.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out='tmp/phase4/';
fs.mkdirSync(out,{recursive:true});
const read=p=>fs.readFileSync(p,'utf8');
const save=(p,v)=>fs.writeFileSync(out+p,JSON.stringify(v)+'\n');
const origin='https://digital-card-binder.github.io/';
const window={location:new URL(origin)};
class Element {setAttribute(){}}
vm.runInNewContext(read('card-image-cdn.js'),{window,Element,HTMLImageElement:class extends Element{},URL,URLSearchParams,TextEncoder});
const router=window.DigitalCardBinderImageCdn;
const sources=[], rows=[], blocked=[], files={}, digest={}, targets=new Set(), raw=new Set();
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const cached=new Map(), bases={};
function add(src,file,key,card={},set=''){
  if(typeof src==="string"&&src.startsWith("@/")&&bases[file])src=bases[file]+src.slice(1);
  if(!src||typeof src!=='string'||src.length>2048||!/\.(webp|png|jpe?g|gif|avif|svg)(?:[?#]|$)/i.test(src))return;
  if(!/^(https?:\/\/|(?:\.?\/)?assets\/(?:(?:cards|packs|verified-cards)\/|card-image-unavailable\.svg$))/i.test(src))return;
  if(key.toString().endsWith('/sourceImage') || src.includes('/assets/brand/')){
    sources.push({file,key,src});return;
  }
  const page=/^data\/artists(?:-lite)?\.json$/.test(file)?'/artists.html':'/';
  if (/^data\/(art-themes(-lite)?|national-cards)\.json$/.test(file)) {
    src=router.reviewedSource(Array.isArray(card)?card[2]:card.code,src);
  }
  const keyForPage=page+':'+src;
  if(!cached.has(keyForPage))cached.set(keyForPage,new URL(router.resolve(src,page),origin));
  const u=cached.get(keyForPage);
  const record={file,key,set,code:card.code||card.id||'',number:card.number||'',name:card.name||card.nameKo||'',src,url:u.href};
  if(u.pathname.endsWith('card-image-unavailable.svg')){
    if(new URL(src,origin).href!==u.href)blocked.push(record);
  }
  rows.push(record);targets.add(u.href);raw.add(src);files[file]=(files[file]||0)+1;
}
function walk(obj,file,key='',parent={},set=''){
  if(typeof obj==='string')return add(obj,file,key,parent,set);
  if(!obj||typeof obj!=='object')return;
  if(Array.isArray(obj.cards))set=obj.code||obj.setCode||set;
  for(const [k,v] of Object.entries(obj))walk(v,file,key+'/'+k,obj,set);
}
let cards=0, groups=0;
const ids=[], review=[];
const tracked=execFileSync('git',['ls-files','-z'],{maxBuffer:32e6}).toString().split('\0').filter(Boolean);
for(const file of tracked){
  if(/^data\/[^/]+\.json$/.test(file)||file==='assets/packs/legacy/manifest.json'){
    const s=read(file);digest[file]=hash(s);
    const obj=JSON.parse(s);bases[file]=obj.imageBase;walk(obj,file);
    if(['data/series.json','data/series-legacy.json'].includes(file)){
      groups+=obj.length;
      for(const g of obj)for(const c of g.cards||[]){
        cards++;ids.push([g.code,c.code,c.number,c.name,c.image]);
        const m=String(c.image).match(/_(\d{3,4})\.(png|webp|jpg)/i);
        if((m && /^\d+$/.test(c.number) && +m[1]!==+c.number)||/\/(?:ja|jp|en)\/|pokemon-card\.com|tcgdex/i.test(c.image))
          review.push([g.code,c.code,c.name,c.number,c.image]);
      }
    }
  }else if(/^(?:core\/.*|[^/]+)\.(?:js|html|css)$/.test(file)){
    if(file!=='card-image-cdn.js')for(const m of read(file).matchAll(/["'(\x60]((?:\.?\/)?assets\/(?:cards|packs|verified-cards)\/[^"'\x60(){}$\s]+|https:\/\/[^'"\x60(){}$\s]+\.(?:png|webp|jpe?g|avif)(?:\?[^'"\x60()\s]*)?)["')\x60]/gi))
      add(m[1],file,m.index);
  }
}
const manifest=JSON.parse(read('tmp/card-images/manifest.json'));
// Publish runtime catalog counts separately from raw (including generated) references.
const staticRefs=rows.length, staticUrls=targets.size;
vm.runInNewContext(read('core/catalog/catalog-service.js'),{window,console,fetch:async path=>{
  if(!/^\.\/data\/[\w.-]+\.json$/.test(path))throw Error(path);
  return {ok:true,json:()=>JSON.parse(read(path))};
}});
const catalog=window.DigitalCardBinder.catalog;
const live={}, linkage=[], mismatches=[];
const byCode=new Map();
for(const name of ['series','ar','pokemonCollections','worldGroups']){
  const data=await catalog[name]();
  const entries=[];
  for(const g of data)for(const c of g.cards||[]){
    const source=c.image||'';
    const k=String(c.code||'').toLowerCase();
    const url=source?new URL(router.resolve(source),origin).href:'';
    if(name==='series')byCode.set(k,url);
    else if(k && byCode.has(k) && byCode.get(k)!==url)mismatches.push([name,k,c.name,byCode.get(k),url]);
    entries.push([g.code||g.name,c.code,c.name,c.number,c.accountIndex,source]);
    add(source,'runtime:'+name,entries.length,c,g.code||g.name);
    if(name==='series')linkage.push([g.code,c.code,c.name,c.number,url]);
  }
  live[name]={groups:data.length,cards:entries.length,hash:hash(JSON.stringify(entries))};
}
save('live-series.json',linkage);
save('cross-catalog-review.json',mismatches);
save('catalog-metrics.json',catalog.catalogMetrics);
const runtime=targets.size;
const redirected=[];
for(const a of manifest.assets){
  const direct='https://dcb-card-images-'+a.project+'-2026.pages.dev/'+a.relativePath;
  const destination=new URL(router.resolve(direct),origin).href;
  // Check every resolved URL plus the actual object name on disk. A literal
  // '%' in a stored filename must be escaped when building the HTTP URL.
  targets.add(destination);
  const physical=direct.replaceAll('%','%25');
  targets.add(physical);
  if(destination!==direct)redirected.push({direct,destination,physical});
}
save('archive-aliases.json',redirected);
save('metadata-only.json',sources);
const local=tracked.filter(f=>/^assets\/(?:cards|packs|verified-cards)\/.*\.(?:webp|png|jpe?g|gif|avif|svg)$/i.test(f));
for(const f of local){
  targets.add(new URL(router.resolve('/'+f),origin).href);
  if(f.startsWith('assets/packs/'))targets.add(new URL(f,origin).href);
}
for(const row of rows)if(/^(?:\.\/|\/)assets\/packs\//.test(row.src))targets.add(new URL(row.src,origin).href);
for(const file of tracked.filter(f=>/^(?:firestore.*rules|core\/wish\/wishlist.js|firebase-.*manager.js|custom-public.js|binder-public.js|collector-public-sync.js|core\/account\/firebase-account.js)$/.test(f)))digest[file]=hash(read(file));
const summary={metadata:sources.length,staticRefs,staticUrls,live,crossReview:mismatches.length,cards,groups,seriesHash:hash(JSON.stringify(ids)),references:rows.length,uniqueSource:raw.size,runtime,blocked:blocked.length,review:review.length,manifest:manifest.assets.length,local:local.length,targets:targets.size,files};
save('summary.json',summary);save('targets.json',[...targets].sort());save('references.json',rows);
save('review.json',review);save('blocked.json',blocked);save('digest.json',digest);
console.log('INVENTORY',JSON.stringify(summary));
