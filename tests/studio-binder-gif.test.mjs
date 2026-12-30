import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import "../studio-binder-gif.js";

const {createEncoder, exportBinder, layout}=globalThis.StudioBinderGif;

// Independent GIF parser / LZW decoder exercises dictionary growth and clear codes.
function decode(bytes) {
  const u16=i=>bytes[i]|bytes[i+1]<<8;
  assert.equal(Buffer.from(bytes.subarray(0,6)).toString(),"GIF89a");
  const width=u16(6),height=u16(8),frames=[];
  let p=13,delay=0,loop;
  const blocks=()=>{const parts=[]; for(let n;(n=bytes[p++]);){parts.push(bytes.slice(p,p+n));p+=n;}return Buffer.concat(parts);};
  while(bytes[p]!==0x3b){
    const type=bytes[p++];
    if(type===0x21){
      const label=bytes[p++];
      if(label===0xf9){assert.equal(bytes[p++],4);p++;delay=u16(p);p+=4;}
      else if(label===0xff){const length=bytes[p++];const name=Buffer.from(bytes.slice(p,p+length)).toString();p+=length;const data=blocks();if(name==="NETSCAPE2.0")loop=data[1]|data[2]<<8;}
      else blocks();
      continue;
    }
    assert.equal(type,0x2c);
    p+=4;assert.equal(u16(p),width);assert.equal(u16(p+2),height);p+=4;
    const packed=bytes[p++];assert.equal(packed,0x87);
    const palette=bytes.slice(p,p+768);p+=768;
    const min=bytes[p++];assert.equal(min,8);
    const data=blocks();let bit=0,size=9,next=258,previous=null,dict;
    const reset=()=>{dict=Array.from({length:256},(_,i)=>[i]);size=9;next=258;previous=null;};reset();
    const pixels=new Uint8Array(width*height);let offset=0;
    for(;;){
      assert.ok(bit+size<=data.length*8);
      let code=0;for(let j=0;j<size;j++,bit++)code|=((data[bit>>3]>>(bit&7))&1)<<j;
      if(code===256){reset();continue;}
      if(code===257)break;
      const entry=dict[code]??(code===next&&previous?[...previous,previous[0]]:null);
      assert.ok(entry,"valid GIF dictionary");
      pixels.set(entry,offset);offset+=entry.length;
      if(previous&&next<4096){dict[next++]=[...previous,entry[0]];if(next===(1<<size)&&size<12)size++;}
      previous=entry;
    }
    assert.equal(offset,width*height);
    frames.push({delay,pixels,palette});
  }
  return {width,height,frames,loop};
}

test("GIF89a is independently decodable with adaptive palette, delays and unlimited repeat",async()=>{
  const w=160,h=120,encoder=createEncoder(w,h);
  const a=new Uint8ClampedArray(w*h*4);
  let random=42;
  for(let i=0;i<a.length;i+=4){random=(Math.imul(random,1664525)+1013904223)>>>0;a[i]=random&255;a[i+1]=(random>>>8)&255;a[i+2]=(random>>>16)&255;a[i+3]=255;}
  encoder.add(a,300);
  for(let i=0;i<a.length;i+=4){a[i]=0;a[i+1]=200;a[i+2]=20;}
  encoder.add(a,8);
  const blob=encoder.finish(),result=decode(new Uint8Array(await blob.arrayBuffer()));
  assert.equal(blob.type,"image/gif");assert.deepEqual([result.width,result.height,result.loop],[w,h,0]);
  assert.deepEqual(result.frames.map(f=>f.delay),[300,8]);
  const frame=result.frames[1],rgb=frame.palette.slice(frame.pixels[100]*3,frame.pixels[100]*3+3);
  assert.ok(rgb[0]<8&&Math.abs(rgb[1]-200)<8&&Math.abs(rgb[2]-20)<8);
});

test("three pages export two spreads, eight turn frames, and odd blank page; cancellation works",async()=>{
  const draws=[],reads=[];
  globalThis.document={createElement:()=>{
    const c={width:0,height:0};
    c.getContext=()=>({fillRect(){},drawImage(...args){draws.push(args.length);},createLinearGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(c.width*c.height*4)})});
    return c;
  }};
  const ratios=[.7,.7,.7], plan=layout(ratios);
  const blob=await exportBinder({ratios,renderPage:async i=>{reads.push(i);return {width:70,height:100};}});
  const result=decode(new Uint8Array(await blob.arrayBuffer()));
  assert.deepEqual(reads,[0,1,2]);
  assert.deepEqual([result.width,result.height],[plan.width,plan.height]);
  assert.equal(result.frames.length,10);assert.deepEqual(result.frames.map(f=>f.delay),[300,...Array(8).fill(8),300]);
  assert.ok(draws.includes(9),"turning leaf is drawn in strips");
  const controller=new AbortController();controller.abort();
  await assert.rejects(exportBinder({ratios,signal:controller.signal,renderPage:async()=>{throw Error("must not render");}}),{name:"AbortError"});
  delete globalThis.document;
});

test("studio keeps GIF export local and preserves original public renderer and save flows",()=>{
  const html=readFileSync(new URL("../studio.html",import.meta.url),"utf8");
  const js=readFileSync(new URL("../studio-custom.js",import.meta.url),"utf8");
  assert.match(html,/id="studio-custom-gif-button"/);
  assert.ok(html.indexOf("studio-binder-gif.js")<html.indexOf("studio-custom.js"));
  assert.match(js,/renderPageCanvas\(pages\[index\], \{ gif: true \}\)/);
  assert.match(js,/const canvas = await renderPageCanvas\(page\);/);
  assert.match(js,/gif \? imageUnderlaySlot/);
  assert.match(js,/download\.download =/);
  assert.match(js,/saveButton\.addEventListener\("click", \(\) => void saveCurrentBinder\(\)\)/);
});
