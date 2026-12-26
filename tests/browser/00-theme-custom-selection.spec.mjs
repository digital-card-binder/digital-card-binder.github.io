import { test } from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync('theme-custom-selection.js','utf8');
const custom=fs.readFileSync('custom.js','utf8');
const css=fs.readFileSync('theme-custom-selection.css','utf8');
const raw=fs.readFileSync('custom.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
const sdk={
'firebase-app': 'export const getApps=()=>[{}]; export const getApp=()=>({}); export const initializeApp=()=>({});',
'firebase-auth': 'export const browserLocalPersistence={}; export const setPersistence=async()=>{}; export const onAuthStateChanged=(auth,cb)=>{queueMicrotask(()=>cb(window.mockUser));return ()=>{}}; export const signOut=async()=>{};',
'firebase-firestore': 'export const getFirestore=()=>({}); export const doc=(...p)=>p; export const getDoc=async()=>({exists:()=>true,data:()=>window.mockDoc}); export const serverTimestamp=()=>0; export class FieldPath{constructor(...p){this.parts=p}}; export const runTransaction=async(db,fn)=>fn({get:getDoc,update:(ref,path,next)=>{window.mockDoc.customDexes[path.parts[1]]=next;window.writes++}});'};
const fixture='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+' #art-theme-card-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px} #art-theme-card-grid article>button{width:100%;min-height:120px}</style><div id="art-theme-card-grid"></div><script>'+source+'</script><script>window.clicked=0;for(let i=1;i<=3;i++){const card=document.createElement("article");card.innerHTML="<button>card "+i+"</button>";card.querySelector("button").onclick=()=>window.clicked++;DcbThemeSelection.register(card,{set:"M6a",number:i+"/193",name:["","A","B","C"][i]});document.querySelector("#art-theme-card-grid").append(card);}</script>';
const data=[{code:'M6a',title:'test',cards:[1,2,3].map((i)=>({code:'M6a_00'+i+'/193',name:['','A','B','C'][i],image:'',legacyCodes:i===1?['OLD_001/193']:[]}))}];
const boot='<script>window.POKEMON_DEX_FIREBASE={enabled:true,config:{apiKey:"x",authDomain:"x",projectId:"x"},ownerEmail:"x@y.z"};window.mockUser={uid:"test",email:"x@y.z"};window.DigitalCardBinder={sessionAuth:()=>({}),resolveGoogleRedirect:async()=>{}};window.mockDoc={customDexes:{existing:{id:"existing",title:"Existing",cards:[{key:"M6a::OLD_001/193",owned:true,manual:null}],description:"",createdAt:"2026-01-01",updatedAt:"2026-01-01"}},overrides:{keep:true},wish:{keep:true}};window.writes=0;</script><style>'+css+'</style><script>'+source+'</script><script>'+custom+'</script>';
test('theme selection adds canonical cards without altering ownership, and creates a new dex', async ({ page, baseURL }) => {
 page.setDefaultTimeout(10000); page.on('dialog',d=>d.accept());page.on('pageerror',e=>console.log('PAGEERR',e.message));
 await page.route('**/*',async route=>{
 const url=new URL(route.request().url());
 if(url.hostname==='www.gstatic.com'){let key=url.pathname.split('/').pop().replace('.js','');return route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:sdk[key]||''});}
 if(url.pathname==='/theme-test')return route.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
 if(url.pathname==='/custom.html')return route.fulfill({contentType:'text/html; charset=utf-8',body:raw.replace('</body>',()=>boot+'</body>')});
 if(url.pathname.endsWith('series-lite.json'))return route.fulfill({json:data});
 return route.fulfill({status:404,body:''});});
 console.log('theme bulk test: opening source');
 await page.goto(new URL('theme-test',baseURL).href);
 console.log('theme bulk test: source ready');
 await page.getByRole('button',{name:'카드 선택',exact:true}).click();
 await page.getByRole('button',{name:'card 1',exact:true}).click({timeout:10000});
 assert.equal(await page.evaluate(()=>window.clicked),0);
 await page.getByRole('button',{name:'현재 카드 전체 선택'}).click();
 assert.equal(await page.locator('.theme-select-check:checked').count(),3);
 await page.getByRole('button',{name:'전체 해제'}).click();
 assert.equal(await page.locator('.theme-select-check:checked').count(),0);
 await page.getByRole('button',{name:'현재 카드 전체 선택'}).click();
 console.log('theme bulk test: handoff');
 await page.getByRole('button',{name:'나만의 도감에 추가'}).click();
 await page.locator('#theme-import-dialog[open]').waitFor();
 console.log('theme bulk test: destination ready');
 assert.match(await page.locator('#theme-import-status').innerText(),/추가 가능 2장 · 중복 1장/);
 console.log('theme bulk test: submit');
 await page.locator('#theme-import-submit').click();
 await page.locator('#theme-import-dialog[open]').waitFor({state:'hidden'});
 const doc=await page.evaluate(()=>window.mockDoc);
 assert.equal(doc.customDexes.existing.cards.length,3);
 assert.equal(doc.customDexes.existing.cards[0].owned,true);
 assert.equal(doc.customDexes.existing.cards[1].owned,false);
 assert.equal(doc.overrides.keep,true);assert.equal(doc.wish.keep,true);
 console.log('theme bulk test: opening source');
 await page.goto(new URL('theme-test',baseURL).href);
 console.log('theme bulk test: source ready');
 await page.getByRole('button',{name:'카드 선택',exact:true}).click();
 await page.getByRole('button',{name:'card 2',exact:true}).click({timeout:10000});
 console.log('theme bulk test: handoff');
 await page.getByRole('button',{name:'나만의 도감에 추가'}).click();
 await page.locator('#theme-import-dialog[open]').waitFor();
 console.log('theme bulk test: destination ready');
 await page.locator('#theme-import-dex').selectOption('__new__');
 await page.locator('#theme-import-name').fill('New');
 console.log('theme bulk test: submit');
 await page.locator('#theme-import-submit').click();
 await page.locator('#theme-import-dialog[open]').waitFor({state:'hidden'});
 const created=await page.evaluate(()=>Object.values(window.mockDoc.customDexes).find(d=>d.title==='New'));
 assert.equal(created.cards.length,1);assert.equal(created.cards[0].key,'M6a::M6a_002/193');
});
