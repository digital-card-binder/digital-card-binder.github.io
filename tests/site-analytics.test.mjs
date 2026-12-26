import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../site-analytics.js',import.meta.url),'utf8');
function boot({consent='',path='/collector.html',host='digital-card-binder.github.io',dnt='',gpc=false}={}){
 const listeners={},scripts=[],elements=new Map();let stored=consent;
 function elem(){return {style:{},children:[],setAttribute(){},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},after(){},remove(){},addEventListener(k,fn){this[k]=fn}}}
 const body=elem();
 body.prepend=x=>{elements.set(x.id,x);body.children.unshift(x)};
 const document={readyState:'complete',head:{append(x){scripts.push(x)}},body,cookie:'',getElementById:id=>elements.get(id),querySelector:()=>null,createElement:elem};
 const window={addEventListener:(k,fn)=>listeners[k]=fn};
 const ctx={document,window,navigator:{userAgent:'Android',doNotTrack:dnt,globalPrivacyControl:gpc},location:{hostname:host,protocol:'https:',pathname:path,search:'?id=private',hash:'#private',reload(){}},localStorage:{getItem:()=>stored,setItem:(_k,v)=>stored=v}};
 vm.runInNewContext(source,ctx);
 return {window,scripts,body,listeners,events:()=>Array.from(window.dataLayer||[],x=>Array.from(x))};
}
test('No third-party tag or events before consent or on opt-out',()=>{
 for(const consent of ['', 'no']){const x=boot({consent});x.window.DcbAnalytics.track('scanner_attempt');assert.equal(x.scripts.length,0);assert.equal(x.events().length,0);}
});
test('Consent enables sanitized page view and allowlisted feature events only',()=>{
 const x=boot({consent:'yes'});assert.equal(x.scripts.length,1);assert.match(x.scripts[0].src,/G-1PGEK04S21/);
 x.window.DcbAnalytics.track('scanner_attempt',{email:'test@example.com'});x.window.DcbAnalytics.track('unexpected');
 const events=x.events();assert.equal(events.filter(e=>e[0]==='event').length,2);
 const wire=JSON.stringify(events);assert.ok(!wire.includes('private'));assert.ok(!wire.includes('test@example.com'));
 assert.ok(wire.includes('scanner_attempt'));assert.ok(wire.includes('mobile_web'));assert.ok(wire.includes('"ad_storage":"denied"'));
});
test('Privacy signals, private admin page and localhost never load tag',()=>{
 for(const args of [{dnt:'1'},{gpc:true},{host:'localhost'},{path:'/operations.html'},{path:'/unrecognized.html'}]){
  const x=boot({consent:'yes',...args});assert.equal(x.scripts.length,0);
 }
});
test('Revocation in another tab disables subsequent event tracking',()=>{
 const x=boot({consent:'yes'});x.listeners.storage({key:'dcbAnalyticsConsentV1',newValue:'no'});const n=x.events().length;
 x.window.DcbAnalytics.track('scanner_saved');assert.equal(x.events().length,n);assert.equal(x.window['ga-disable-G-1PGEK04S21'],true);
});
