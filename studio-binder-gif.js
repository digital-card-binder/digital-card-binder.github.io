"use strict";

// Local, dependency-free animated GIF export. No upload or server-side conversion.
(function (root) {
  const MAX_BYTES = 48 * 1024 * 1024;
  const MAX_WIDTH = 840;
  const MAX_HEIGHT = 760;
  const HOLD = 300; // GIF delay is in hundredths of a second.
  const TURN_FRAMES = 8;
  const pause = () => new Promise(resolve => setTimeout(resolve, 0));
  const check = signal => { if (signal?.aborted) throw new DOMException("취소됨", "AbortError"); };
  const colorKey = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

  // Adaptive 256-color palette, using weighted median cut on 5-bit RGB bins.
  function quantize(rgba) {
    const counts = new Uint32Array(32768);
    for (let i = 0; i < rgba.length; i += 4) counts[colorKey(rgba[i], rgba[i+1], rgba[i+2])]++;
    const colors = [];
    for (let key = 0; key < counts.length; key++) {
      if (counts[key]) colors.push([((key >> 10) & 31)*8+4, ((key >> 5)&31)*8+4, (key&31)*8+4, counts[key], key]);
    }
    function box(items) {
      const mins = [255,255,255], maxs = [0,0,0];
      let count = 0;
      for (const c of items) {
        count += c[3];
        for (let k = 0; k < 3; k++) { mins[k] = Math.min(mins[k],c[k]); maxs[k] = Math.max(maxs[k],c[k]); }
      }
      const ranges = maxs.map((v,k) => v-mins[k]);
      const axis = ranges.indexOf(Math.max(...ranges));
      return {items, count, axis, score: items.length > 1 ? ranges[axis] * Math.sqrt(count) : -1};
    }
    const boxes = [box(colors)];
    while (boxes.length < 256) {
      let best = 0;
      for (let i=1;i<boxes.length;i++) if (boxes[i].score > boxes[best].score) best=i;
      if (boxes[best].score < 0) break;
      const {items, count, axis} = boxes[best];
      items.sort((a,b)=>a[axis]-b[axis]);
      let split=0, sum=0;
      while (split < items.length-1 && sum < count/2) sum += items[split++][3];
      boxes.splice(best,1,box(items.slice(0,split)),box(items.slice(split)));
    }
    const palette = new Uint8Array(768), map = new Uint8Array(32768);
    boxes.forEach(({items,count},index)=>{
      for (let k=0;k<3;k++) palette[index*3+k]=Math.round(items.reduce((sum,c)=>sum+c[k]*c[3],0)/count);
    });
    // Map occupied bins to nearest palette color, rather than just their median-cut box.
    for (const c of colors) {
      let best=0, distance=Infinity;
      for(let j=0;j<boxes.length;j++){
        const o=j*3, dr=c[0]-palette[o], dg=c[1]-palette[o+1], db=c[2]-palette[o+2];
        const d=dr*dr+dg*dg+db*db;
        if(d<distance){distance=d;best=j;}
      }
      map[c[4]]=best;
    }
    const indices = new Uint8Array(rgba.length/4);
    for(let i=0,j=0;i<rgba.length;i+=4,j++) indices[j]=map[colorKey(rgba[i],rgba[i+1],rgba[i+2])];
    return {palette,indices};
  }

  // GIF LZW: codes are packed least-significant-bit first, in 255-byte sub-blocks.
  function lzw(indices) {
    const bytes = [];
    let bits=0, bitCount=0, width=9, next=258;
    const dict = new Map();
    const emit = code => {
      bits |= code << bitCount; bitCount += width;
      while(bitCount>=8){bytes.push(bits&255);bits>>>=8;bitCount-=8;}
    };
    emit(256);
    let prefix=indices[0];
    for(let i=1;i<indices.length;i++){
      const symbol=indices[i], key=prefix*256+symbol, found=dict.get(key);
      if(found!==undefined){prefix=found;continue;}
      emit(prefix);
      if(next<4096){
        dict.set(key,next++);
        if(next>(1<<width)&&width<12)width++;
      }else{
        emit(256);dict.clear();width=9;next=258;
      }
      prefix=symbol;
    }
    emit(prefix);
    if(next===(1<<width)&&width<12)width++;
    emit(257);
    if(bitCount)bytes.push(bits&255);
    return Uint8Array.from(bytes);
  }

  function createEncoder(width,height) {
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>65535||height>65535)throw new Error("GIF 크기를 확인해 주세요.");
    const word=n=>[n&255,(n>>8)&255];
    const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
    const parts=[];
    let size=0,frames=0,finished=false;
    const push = data => {
      const part=data instanceof Uint8Array?data:Uint8Array.from(data);
      size+=part.length;
      if(size>MAX_BYTES)throw new Error("GIF 용량이 너무 큽니다. 페이지가 적은 바인더로 다시 시도해 주세요.");
      parts.push(part);
    };
    push([...ascii("GIF89a"),...word(width),...word(height),0x70,0,0]);
    push([0x21,0xff,11,...ascii("NETSCAPE2.0"),3,1,0,0,0]);
    return {
      add(rgba,delay) {
        if(finished||rgba.length!==width*height*4)throw new Error("GIF 프레임 크기가 올바르지 않습니다.");
        const {palette,indices}=quantize(rgba);
        const compressed=lzw(indices);
        const duration=Math.max(1,Math.min(65535,Math.round(delay)));
        push([0x21,0xf9,4,4,...word(duration),0,0]);
        push([0x2c,0,0,0,0,...word(width),...word(height),0x87]);
        push(palette);push([8]);
        for(let i=0;i<compressed.length;i+=255){
          const block=compressed.subarray(i,i+255);
          push([block.length]);push(block);
        }
        push([0]);frames++;
      },
      finish(){
        if(finished||!frames)throw new Error("GIF에 저장할 페이지가 없습니다.");
        push([0x3b]);finished=true;
        return new Blob(parts,{type:"image/gif"});
      }
    };
  }

  function makeCanvas(width,height){
    const canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=height;
    return canvas;
  }

  function layout(ratios){
    const ratio=Math.min(...ratios);
    const leafWidth=Math.max(1,Math.floor(Math.min((MAX_WIDTH-24)/2,(MAX_HEIGHT-24)*ratio)));
    const leafHeight=Math.max(1,Math.round(leafWidth/ratio));
    return {leafWidth,leafHeight,width:leafWidth*2+24,height:leafHeight+24,pad:12};
  }

  // Each leaf is rendered at a common physical size, preserving each page's aspect ratio.
  function leafCanvas(page,width,height){
    const canvas=makeCanvas(width,height),ctx=canvas.getContext("2d",{alpha:false});
    ctx.fillStyle="#e8eef4";ctx.fillRect(0,0,width,height);
    if(page){
      const scale=Math.min(width/page.width,height/page.height);
      const w=page.width*scale,h=page.height*scale;
      ctx.drawImage(page,(width-w)/2,(height-h)/2,w,h);
    }
    return canvas;
  }

  function drawSpread(ctx,plan,oldPair,newPair,progress){
    const {leafWidth:w,leafHeight:h,pad:p,width,height}=plan,center=p+w;
    ctx.fillStyle="#24364e";ctx.fillRect(0,0,width,height);
    const turning=Boolean(newPair);
    ctx.drawImage(oldPair[0],p,p,w,h);
    ctx.drawImage(turning?newPair[1]:oldPair[1],center,p,w,h);
    if(turning){
      const angle=progress*Math.PI,cos=Math.cos(angle);
      const page=cos>=0?oldPair[1]:newPair[0];
      const projected=Math.max(1,Math.round(Math.abs(cos)*w));
      const x=cos>=0?center:center-projected;
      // Draw narrow columns with perspective and a slight bow along the turning edge.
      for(let dx=0;dx<projected;dx+=2){
        const dw=Math.min(2,projected-dx), u=dx/projected;
        const outer=cos>=0?u:1-u;
        const lift=Math.sin(angle)*outer*9;
        ctx.drawImage(page,u*w,0,dw/projected*w,h,x+dx,p+lift,dw,h-2*lift);
      }
      const shade=ctx.createLinearGradient(x,p,x+projected,p);
      const alpha=.12+.28*Math.sin(angle);
      shade.addColorStop(0,cos>=0?"rgba(20,34,57,.05)":`rgba(20,34,57,${alpha})`);
      shade.addColorStop(1,cos>=0?`rgba(20,34,57,${alpha})`:"rgba(20,34,57,.05)");
      ctx.fillStyle=shade;ctx.fillRect(x,p,projected,h);
    }
    ctx.fillStyle="#142239";ctx.fillRect(center-1,p,2,h);
  }

  async function exportBinder({ratios,renderPage,onProgress=()=>{},signal}){
    if(!ratios.length||ratios.some(r=>!Number.isFinite(r)||r<=0))throw new Error("저장할 페이지를 확인해 주세요.");
    const plan=layout(ratios);
    const canvas=makeCanvas(plan.width,plan.height),ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
    const encoder=createEncoder(plan.width,plan.height);
    const makePair=async index=>{
      const pair=[];
      for(let i=index;i<index+2;i++){
        check(signal);
        if(i<ratios.length){
          onProgress(`페이지 준비 중 · ${i+1}/${ratios.length}`);
          const page=await renderPage(i);
          check(signal);
          pair.push(leafCanvas(page,plan.leafWidth,plan.leafHeight));
          page.width=page.height=1;
        }else pair.push(leafCanvas(null,plan.leafWidth,plan.leafHeight));
      }
      return pair;
    };
    const add=async (pair,next,progress,delay)=>{
      check(signal);
      drawSpread(ctx,plan,pair,next,progress);
      encoder.add(ctx.getImageData(0,0,plan.width,plan.height).data,delay);
      await pause();
    };
    let pair=await makePair(0);
    await add(pair,null,0,HOLD);
    for(let i=2;i<ratios.length;i+=2){
      const next=await makePair(i);
      onProgress(`책장 넘김 만드는 중 · ${Math.floor(i/2)+1}/${Math.ceil(ratios.length/2)}`);
      for(let f=1;f<=TURN_FRAMES;f++)await add(pair,next,f/(TURN_FRAMES+1),8);
      await add(next,null,0,HOLD);
      pair.forEach(page=>{page.width=page.height=1;});
      pair=next;
    }
    check(signal);
    return encoder.finish();
  }

  root.StudioBinderGif=Object.freeze({createEncoder,exportBinder,layout});
})(typeof window==="undefined"?globalThis:window);
