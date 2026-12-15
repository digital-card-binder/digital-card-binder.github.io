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
const rows=[], blocked=[], files={}, digest={}, targets=new Set(), raw=new Set();
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const cached=new Map();
function add(src,file,key,card={},set=''){
  if(!src||typeof src!=='string'||src.length>2048||!/\.(webp|png|jpe?g|gif|avif|svg)(?:[?#]|$)/i.test(src))return;
  if(!/^(https?:\/\/|(?:\.?\/)?assets\/(?:cards|packs)\/)/i.test(src))return;
  if(!cached.has(src))cached.set(src,new URL(router.resolve(src),origin));
  const u=cached.get(src);
  const record={file,key,set,code:card.code||card.id||'',number:card.number||'',name:card.name||card.nameKo||'',src,url:u.href};
  if(u.pathname.endsWith('card-image-unavailable.svg')){
    blocked.push(record);return;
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
    const obj=JSON.parse(s);walk(obj,file);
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
    if(file!=='card-image-cdn.js')for(const m of read(file).matchAll(/["'(\x60]((?:\.?\/)?assets\/(?:cards|packs)\/[^"'\x60(){}$\s]+|https:\/\/[^'"\x60(){}$\s]+\.(?:png|webp|jpe?g|avif)(?:\?[^'"\x60()\s]*)?)["')\x60]/gi))
      add(m[1],file,m.index);
  }
}
const manifest=JSON.parse(read('tmp/card-images/manifest.json'));
const runtime=targets.size;
for(const a of manifest.assets)targets.add('https://dcb-card-images-'+a.project+'-2026.pages.dev/'+a.relativePath);
const local=tracked.filter(f=>/^assets\/(?:cards|packs)\/.*\.(?:webp|png|jpe?g|gif|avif|svg)$/i.test(f));
for(const f of local)targets.add(new URL(router.resolve('/'+f),origin).href);
const summary={cards,groups,seriesHash:hash(JSON.stringify(ids)),references:rows.length,uniqueSource:raw.size,runtime,blocked:blocked.length,review:review.length,manifest:manifest.assets.length,local:local.length,targets:targets.size,files};
save('summary.json',summary);save('targets.json',[...targets].sort());save('references.json',rows);
save('review.json',review);save('blocked.json',blocked);save('digest.json',digest);
console.log('INVENTORY',JSON.stringify(summary));
