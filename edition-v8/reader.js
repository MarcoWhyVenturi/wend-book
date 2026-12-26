"use strict";
(() => {
const m=window.WEND_BOOK_PRINT;
if(!m)return;
const words={
ru:{home:"Вэнд",music:"Музыка",effects:"Звук страниц",previous:"Назад",next:"Далее",zoom:"Увеличить",fit:"Общий вид",left:"Левая",right:"Правая",source:"Разворот",prologue:"Пролог",part:"часть",missing:"Этот разворот пока не готов",error:"Не удалось открыть разворот",sound:"Не удалось включить звук"},
uk:{home:"Венд",music:"Музика",effects:"Звук сторінок",previous:"Назад",next:"Далі",zoom:"Збільшити",fit:"Загальний вигляд",left:"Ліва",right:"Права",source:"Розворот",prologue:"Пролог",part:"частина",missing:"Цей розворот іще не готовий",error:"Не вдалося відкрити розворот",sound:"Не вдалося ввімкнути звук"},
en:{home:"Wend",music:"Music",effects:"Page sounds",previous:"Previous",next:"Next",zoom:"Zoom in",fit:"Fit",left:"Left",right:"Right",source:"Spread",prologue:"Prologue",part:"part",missing:"This spread is not ready yet",error:"Could not open this spread",sound:"Could not start sound"}
};
const extra={
ru:{reading:"Книга на столе",languages:"Язык книги",navigation:"Листание книги",audio:"Настройки звука",volume:"Громкость музыки",audioWait:"Коснись страницы, чтобы включить музыку",loading:"Загружаем разворот…"},
uk:{reading:"Книга на столі",languages:"Мова книги",navigation:"Гортання книги",audio:"Налаштування звуку",volume:"Гучність музики",audioWait:"Торкнися сторінки, щоб увімкнути музику",loading:"Завантажуємо розворот…"},
en:{reading:"Book on the desk",languages:"Book language",navigation:"Page navigation",audio:"Audio controls",volume:"Music volume",audioWait:"Tap the page to start the music",loading:"Loading spread…"}
};
for(const l of Object.keys(words))Object.assign(words[l],extra[l]);
const by=id=>document.getElementById(id);
const get=k=>{try{return localStorage.getItem("wend.print."+k)}catch(_){return null}};
const save=(k,v)=>{try{localStorage.setItem("wend.print."+k,v)}catch(_){}};
const allowed=value=>Object.prototype.hasOwnProperty.call(words,value);
const zoomBox=by("viewport"),img=by("printed"),select=by("source");

// Discourage direct copying from the flattened book only. Navigation and browser UI stay accessible.
const protectedPlate=by("plate");
img.draggable=false;
const inPlate=node=>!!node&&(node===protectedPlate||protectedPlate.contains(node));
for(const type of ["dragstart","contextmenu","selectstart"]) {
  protectedPlate.addEventListener(type,event=>event.preventDefault());
}
for(const type of ["copy","cut"]) {
  document.addEventListener(type,event=>{
    const selected=window.getSelection();
    if(inPlate(event.target)||(selected&&!selected.isCollapsed&&
      (inPlate(selected.anchorNode)||inPlate(selected.focusNode))))event.preventDefault();
  });
}

const still=matchMedia("(prefers-reduced-motion: reduce)");

let previousFrame=null, frameLang="", frameNumber=-1, activeTurn=null;
function finishTurn(){
 const turn=activeTurn;if(!turn)return;
 cancelAnimationFrame(turn.raf);turn.canvas.remove();activeTurn=null;
}
// Topmost parchment only. The spread's surrounding pixels include the
// compressed page stack, leather binding and fittings; those never turn.
const leafSilhouette={
 "-1":"M 544 247 C 690 244 1045 238 1267 238 C 1361 238 1410 245 1443 263 L 1443 1563 C 1414 1547 1370 1545 1260 1546 L 536 1549 Q 497 1549 497 1516 L 517 282 Q 520 249 544 247 Z",
 "1":"M 1443 263 C 1482 241 1530 240 1663 241 L 2340 247 Q 2364 247 2368 278 L 2408 1512 Q 2413 1547 2384 1549 L 1600 1547 C 1515 1546 1471 1549 1443 1563 Z"
};
function leafPath(side,pw,ph,x=0,y=0){
 const shape=new Path2D();
 const tr=new DOMMatrix([pw/2880,0,0,ph/1920,x,y]);
 shape.addPath(new Path2D(leafSilhouette[side]),tr);
 return shape;
}
function turnPaper(oldImage,newImage,dir){
 finishTurn();
 if(still.matches||!oldImage?.naturalWidth||!newImage?.naturalWidth||document.hidden)return;
 const plate=by("plate"),rect=img.getBoundingClientRect(),w=rect.width,h=rect.height;
 if(w<100||h<100)return;
 const mobile=zoomed, canvas=document.createElement("canvas");
 canvas.className="turn-paper";canvas.dataset.direction=dir>0?"forward":"back";
 canvas.setAttribute("aria-hidden","true");
 const d=Math.min(devicePixelRatio||1,1.6,1900/w);
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 const g=canvas.getContext("2d");if(!g)return;
 g.scale(canvas.width/w,canvas.height/h);
 plate.append(canvas);
 const bounds={left:491/2880,spine:1443/2880,right:2416/2880,top:234/1920,bottom:1566/1920};
 const x0=bounds.left*w,x1=bounds.spine*w,x2=bounds.right*w,y0=bounds.top*h,y1=bounds.bottom*h,hh=y1-y0;
 const leafSide=mobile?(readingSide===0?-1:1):dir;
 const pivot=mobile?(dir>0?(leafSide<0?x0:x1):(leafSide<0?x1:x2)):x1;
 const wing=dir, reverseSide=mobile?leafSide:-leafSide;
 const stationarySide=-leafSide;
 const sourceA=leafSide<0?x0:x1,sourceW=leafSide<0?x1-x0:x2-x1;
 const destA=reverseSide<0?x0:x1,destW=reverseSide<0?x1-x0:x2-x1;
 const contours={"-1":leafPath(-1,w,h),"1":leafPath(1,w,h)};
 const shadeContours=new Path2D();
 if(mobile)shadeContours.addPath(contours[leafSide]);
 else { shadeContours.addPath(contours[-1]); shadeContours.addPath(contours[1]); }
 function texture(im,side,a,span){
   const tex=document.createElement("canvas");
   tex.width=Math.max(1,Math.round(span*d));tex.height=Math.max(1,Math.round(hh*d));
   const t=tex.getContext("2d");
   t.scale(tex.width/span,tex.height/hh);
   t.clip(leafPath(side,w,h,-a,-y0));
   t.drawImage(im,a/w*im.naturalWidth,bounds.top*im.naturalHeight,span/w*im.naturalWidth,(bounds.bottom-bounds.top)*im.naturalHeight,0,0,span,hh);
   return tex;
 }
 // Paint the old parchment immediately so the DOM/navigation can respond,
 // then prepare the turn textures on the next frame. No frame/metal is copied.
 g.save();g.clip(shadeContours);g.drawImage(oldImage,0,0,w,h);g.restore();
 let frontTexture=null,backTexture=null,start=0;
 const duration=mobile?570:745,parts=56;
 const shadeCache=new Map();
 function tinted(face,amount){
   // Equivalent to brightness(), but shade the opaque texture once per
   // discrete value instead of invoking a costly full-canvas filter per strip.
   const level=Math.round(amount/.045);
   if(level<=0)return face;
   let variants=shadeCache.get(face);if(!variants){variants=new Map();shadeCache.set(face,variants);}
   if(variants.has(level))return variants.get(level);
   const tex=document.createElement("canvas");tex.width=face.width;tex.height=face.height;
   const t=tex.getContext("2d");t.drawImage(face,0,0);t.globalCompositeOperation="source-atop";
   t.fillStyle="rgba(0,0,0,"+Math.min(.45,level*.045)+")";t.fillRect(0,0,tex.width,tex.height);
   variants.set(level,tex);return tex;
 }
 function paint(now){
   if(still.matches||document.hidden||!canvas.isConnected){finishTurn();return;}
   const t=Math.min(1,(now-start)/duration);
   if(t>=1){finishTurn();return;}
   const eased=t*t*(3-2*t), angle=eased*(mobile?Math.PI*.79:Math.PI);
   const swell=Math.sin(t*Math.PI), folded=(mobile?.44:.68)*swell;
   g.clearRect(0,0,w,h);
   // Keep the stationary sheet unchanged until the back of the turning leaf covers it.
   if(!mobile){
     g.save();g.clip(contours[stationarySide]);g.drawImage(oldImage,0,0,w,h);g.restore();
   }
   const shadeWidth=sourceW*(.36+.34*swell);
   g.save();g.clip(shadeContours);{
     const shadeX=pivot+wing*Math.cos(angle)*sourceW*.44;
     const shadow=g.createLinearGradient(shadeX-shadeWidth/2,0,shadeX+shadeWidth/2,0);
     shadow.addColorStop(0,"rgba(20,10,4,0)");
     shadow.addColorStop(.50,"rgba(25,12,4,"+(swell*(mobile?.24:.33))+")");
     shadow.addColorStop(1,"rgba(20,10,4,0)");
     g.fillStyle=shadow;g.fillRect(shadeX-shadeWidth/2,y0,shadeWidth,hh);
   }g.restore();
   let x=pivot,z=0;
   const perspective=Math.max(w*.92,360),sheetW=sourceW+(destW-sourceW)*eased;
   function project(px,pz,u){
     const zoom=perspective/(perspective-pz*.28);
     return {x:pivot+(px-pivot)*zoom,y:y0-(hh*(zoom-1))*.31-9*swell*u,h:hh*zoom};
   }
   const strips=[];
   for(let i=0;i<parts;i++){
     const u=i/parts,v=(i+1)/parts, tangent=angle+folded*Math.pow((u+v)/2,1.35);
     const addX=wing*Math.cos(tangent)*sheetW/parts, addZ=Math.sin(tangent)*sheetW/parts;
     const a=project(x,z,u),b=project(x+addX,z+addZ,v), front=Math.cos(tangent)>=0;
     strips.push({u,v,a,b,front,depth:z+addZ*.5,tangent});x+=addX;z+=addZ;
   }
   strips.sort((a,b)=>a.depth-b.depth);
   for(const q of strips){
     const {u,v,a,b,front,tangent}=q,face=front?frontTexture:backTexture;
     const direction=front?wing:-wing, sa=direction>0?u:1-u, sb=direction>0?v:1-v;
     const screenA=a.x,screenB=b.x,dx=screenB-screenA;
     if(Math.abs(dx)<.07)continue;
     const pageShade=front ? .08+.28*Math.pow(Math.sin(tangent),2):.04+.36*Math.pow(Math.sin(tangent),2);
     const currentHeight=(a.h+b.h)/2;
     g.save();
     const sign=Math.sign(dx), padL=u===0?0:1.12, padR=v===1?0:1.12;
     g.beginPath();g.moveTo(a.x-sign*padL,a.y);g.lineTo(b.x+sign*padR,b.y);g.lineTo(b.x+sign*padR,b.y+b.h);g.lineTo(a.x-sign*padL,a.y+a.h);g.closePath();g.clip();
     g.transform(sb>sa?dx:-dx,sb>sa?b.y-a.y:a.y-b.y,0,currentHeight,sb>sa?a.x:b.x,sb>sa?a.y:b.y);
     const lo=Math.min(sa,sb),hi=Math.max(sa,sb),step=hi-lo;
     const overL=Math.min(.70,(sb>sa?padL:padR)/Math.abs(dx),lo/step);
     const overR=Math.min(.70,(sb>sa?padR:padL)/Math.abs(dx),(1-hi)/step);
     // Tint only the opaque parchment. A rectangular fill would reintroduce
     // the surrounding stack in the transparent corners of the texture.
     const shaded=tinted(face,pageShade*swell);
     g.drawImage(shaded,(lo-overL*step)*face.width,0,step*(1+overL+overR)*face.width,face.height,-overL,0,1+overL+overR,1);
     g.restore();
   }
   activeTurn.raf=requestAnimationFrame(paint);
 }
 activeTurn={canvas,raf:0};
 activeTurn.raf=requestAnimationFrame(()=>{
   if(activeTurn?.canvas!==canvas||still.matches||document.hidden||!canvas.isConnected)return;
   frontTexture=texture(oldImage,leafSide,sourceA,sourceW);
   backTexture=texture(newImage,reverseSide,destA,destW);
   start=performance.now();paint(start+1);
 });
}
still.addEventListener("change",finishTurn);
window.addEventListener("resize",finishTurn,{passive:true});
document.addEventListener("visibilitychange",()=>{if(document.hidden)finishTurn();});


const music=new Audio("./audio/reading-theme-v9.wav"),effects=new Audio("./audio/turning-page.mp3");
music.loop=true;music.preload="none";effects.preload="none";effects.volume=.51;
let lang=allowed(get("lang"))?get("lang"):"ru",slot=null,playing=false, musicWanted=get("music")==="1", audioBlocked=false, fx=get("fx")!=="0",zoomed=false,request=0,displayed="",readingSide=0;
const volumeControl=by("music-volume"),volumePanel=by("volume-panel"),volumeKnob=document.querySelector(".volume-knob"),volumeValue=by("volume-reading");
function setVolume(value){const parsed=Number(value);const amount=value==null||value===""||!Number.isFinite(parsed)?.40:Math.max(0,Math.min(1,parsed));music.volume=amount;volumeControl.value=String(amount);volumeValue.textContent=Math.round(amount*100)+"%";}
setVolume(get("musicVolume"));
volumeControl.addEventListener("input",()=>{setVolume(volumeControl.value);save("musicVolume",volumeControl.value);});
window.addEventListener("pointerdown",e=>{if(volumeKnob.open&&!volumeKnob.contains(e.target))volumeKnob.open=false;},{capture:true});
volumeKnob.addEventListener("keydown",e=>{if(e.key==="Escape"&&volumeKnob.open){e.preventDefault();e.stopPropagation();volumeKnob.open=false;by("volume-toggle").focus();}});
music.addEventListener("error",()=>{if(!music.dataset.fallback){music.dataset.fallback="1";music.src="./audio/reading-theme.wav";setTimeout(()=>{if(musicWanted)resumeMusic();},20);}});
const query=(row,l)=>"#/epilogue/"+row.source+"?lang="+l+(row.part>1?"&part="+row.part:"");
const readRoute=()=>{
 const s=location.hash.slice(1).split("?");
 const source=Number((s[0].match(/^\/epilogue\/(\d+)$/)||[])[1]??(!s[0]&&m.prologue?0:1));
 const q=new URLSearchParams(s[1]||"");
 return {source,part:Math.max(1,Number(q.get("part")||1)),lang:allowed(q.get("lang"))?q.get("lang"):lang};
};
const ready=l=>m.pages[l]||[];
function setAudio(){
 by("music").setAttribute("aria-pressed",String(playing));
 by("music").toggleAttribute("data-pending",musicWanted&&!playing);
 by("effects").setAttribute("aria-pressed",String(fx));
}
function setZoom(next){
 zoomed=next;document.body.classList.toggle("zoomed",zoomed);
 if(!zoomed){zoomBox.scrollLeft=0;zoomBox.scrollTop=0;}
}
// Keep routing and rendered images in one committed transaction. A slow image
// must never advance the displayed page number or expose the following link.
const imageCache=new Map();
const imageKey=row=>row.file+"?v="+(row.plateRevision||20);
let pendingHash="",committedHash="",prefetchVersion=0;
function dropImage(key){
 const e=imageCache.get(key);if(!e)return;
 imageCache.delete(key);
 if(!e.ready){clearTimeout(e.timer);e.image.removeAttribute("src");e.reject?.(new Error("cancelled"));}
}
function requireImage(row,priority="high"){
 const key=imageKey(row),cached=imageCache.get(key);
 if(cached){if(priority==="high")cached.image.fetchPriority="high";return cached;}
 const image=new Image();image.decoding="async";image.fetchPriority=priority;
 let rejectPending;
 const entry={image,ready:false,timer:0,reject:null,promise:null};
 const timeout=new Promise((_,reject)=>{rejectPending=reject;entry.timer=setTimeout(()=>reject(new Error("spread timeout")),45000)});
 entry.reject=rejectPending;
 imageCache.set(key,entry);image.src=key;
 entry.promise=Promise.race([image.decode(),timeout]).then(()=>{
   clearTimeout(entry.timer);entry.ready=true;entry.reject=null;return image;
 }).catch(err=>{
   clearTimeout(entry.timer);if(imageCache.get(key)===entry)imageCache.delete(key);
   image.removeAttribute("src");throw err;
 });
 return entry;
}
function retainImages(rows){
 const keep=new Set(rows.filter(Boolean).map(imageKey));
 for(const k of imageCache.keys())if(!keep.has(k))dropImage(k);
}
function preloadNeighbors(all,i){
 const generation=++prefetchVersion;
 // Only current and two neighbors, never the whole book. Next goes first.
 retainImages([all[i],all[i+1],all[i-1]]);
 if(navigator.connection?.saveData||document.hidden)return;
 const next=all[i+1],prev=all[i-1];
 if(next)requireImage(next,"low").promise.catch(()=>{}).finally(()=>{
   if(generation===prefetchVersion&&!pendingHash&&prev)requireImage(prev,"low").promise.catch(()=>{});
 });
 else if(prev)requireImage(prev,"low").promise.catch(()=>{});
}
function loading(next,targetLang=lang){
 const status=by("status"),nav=document.querySelector(".desk-bottom");
 nav.setAttribute("aria-busy",String(next));zoomBox.setAttribute("aria-busy",String(next));
 if(next){
   document.querySelector(".desk").setAttribute("data-reading-load","");
   status.setAttribute("data-reading-load","");status.textContent=words[targetLang].loading;
 }else{
   document.querySelector(".desk").removeAttribute("data-reading-load");
   status.removeAttribute("data-reading-load");
   status.textContent=audioBlocked?words[lang].audioWait:"";
 }
}
function publishSlot(row,newLang,all,i){
 slot=row;lang=newLang;save("lang",lang);document.documentElement.lang=lang;
 document.title=words[lang].home;
 for(const el of document.querySelectorAll("[data-label]")){
   if(el.dataset.labelMode==="aria"){const label=words[lang][el.dataset.label];el.setAttribute("aria-label",label);if(el.matches("a,button,summary"))el.title=label;}
   else el.textContent=words[lang][el.dataset.label];
 }
 for(const e of document.querySelectorAll("[data-lang]"))e.setAttribute("aria-current",String(e.dataset.lang===lang));
 for(const [el,other] of [[by("before"),all[i-1]],[by("after"),all[i+1]]]){
   el.setAttribute("aria-disabled",String(!other));el.tabIndex=other?0:-1;
   el.href=other?query(other,lang):query(slot,lang);
 }
 const label=(slot.source===0?words[lang].prologue:words[lang].source+" "+slot.source)+(slot.parts>1?" · "+words[lang].part+" "+slot.part+"/"+slot.parts:"");
 by("location").textContent=label;
 img.alt=(slot.title?slot.title+". ":"")+label+([...(slot.artwork||[]),...(slot.notes||[])].length?". "+[...(slot.artwork||[]),...(slot.notes||[])].join(". "):"");
 select.replaceChildren(...all.filter((o,j)=>j===0||o.source!==all[j-1].source).map(o=>{
   const item=document.createElement("option");item.value=query(o,lang);item.textContent=o.source===0?(o.title||words[lang].prologue):o.source+(o.title?". "+o.title:"");item.selected=o.source===slot.source;return item;
 }));
 setAudio();setZoom(zoomed);
}
async function assign(withSound=false){
 const r=readRoute(),targetLang=r.lang,all=ready(targetLang),local=all.filter(o=>o.source===r.source);
 const row=local[Math.min(Math.max(0,Math.trunc(r.part)-1),Math.max(0,local.length-1))]||local[0]||all[0];
 if(!row){pendingHash="";loading(false);by("status").textContent=words[targetLang].missing;return;}
 const canonical=query(row,targetLang),i=all.indexOf(row);
 if(location.hash!==canonical)history.replaceState(null,"",canonical);
 if(pendingHash===canonical)return;
 const n=++request;++prefetchVersion;
 if(committedHash===canonical&&displayed===row.file){
   pendingHash="";publishSlot(row,targetLang,all,i);loading(false);preloadNeighbors(all,i);return;
 }
 pendingHash=canonical;
 finishTurn();
 // Explicit route changes may interrupt an earlier load. Discard unrelated
 // in-flight prefetches so they cannot steal bandwidth or commit stale pages.
 retainImages([slot,row,all[i+1],all[i-1]]);
 const entry=requireImage(row,"high");
 if(!entry.ready)loading(true,targetLang);
 try{
   const display=await entry.promise;
   if(n!==request)return;
   const moving=previousFrame&&frameLang===targetLang&&Math.abs(i-frameNumber)===1;
   const oldFrame=previousFrame,dir=Math.sign(i-frameNumber);
   displayed=row.file;img.src=display.src;previousFrame=display;frameLang=targetLang;frameNumber=i;
   committedHash=canonical;pendingHash="";publishSlot(row,targetLang,all,i);loading(false);
   if(withSound&&fx){effects.currentTime=0;effects.play().catch(()=>{});}
   if(moving)turnPaper(oldFrame,display,dir);
   if(zoomed)requestAnimationFrame(()=>focusLeaf(readingSide,"instant"));
   preloadNeighbors(all,i);
 }catch(e){
   if(n!==request)return;
   pendingHash="";loading(false);
   // Preserve the actually displayed route and retryable next/previous link.
   if(committedHash){history.replaceState(null,"",committedHash);const rows=ready(lang);publishSlot(slot,lang,rows,rows.indexOf(slot));}
   by("status").textContent=words[targetLang].error;
 }
}
document.querySelectorAll("[data-lang]").forEach(btn=>btn.onclick=()=>{
 const newLang=btn.dataset.lang;
 const match=ready(newLang).filter(r=>r.source===slot?.source);const row=match[Math.min((slot?.part||1)-1,Math.max(0,match.length-1))]||ready(newLang)[0];
 if(row)goTo(query(row,newLang),true,false);
});
function goTo(hash,interrupt=false,withSound=true){
 // While fetching a cold page, do not queue repeated stale arrows or skip
 // unseen spreads. The live status and pressed controls acknowledge the wait.
 if(!hash||hash==="#"||pendingHash&&!interrupt||hash===pendingHash)return;
 if(hash===committedHash&&!pendingHash)return;
 if(location.hash!==hash)history.pushState(null,"",hash);
 assign(withSound);
}
for(const a of [by("before"),by("after")])a.addEventListener("click",e=>{
 if(e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||a.getAttribute("aria-disabled")==="true")return;
 e.preventDefault();goTo(a.hash);
});
select.onchange=()=>goTo(select.value,true);
function focusLeaf(which,behavior="smooth"){
 readingSide=which;document.body.dataset.leaf=which===0?"left":"right";const box=img.getBoundingClientRect(),q=slot?.focus?.[which];
 const center=q?.x??(which===0?.296:.705);
 const top=q?Math.max(0,box.height*(q.top-.047)):box.width*.041;
 by("left").setAttribute("aria-pressed",String(which===0));
 by("right").setAttribute("aria-pressed",String(which===1));
 zoomBox.scrollTo({left:Math.max(0,box.width*center-zoomBox.clientWidth/2),top,behavior:still.matches?"instant":behavior});
}
by("left").onclick=()=>focusLeaf(0);
by("right").onclick=()=>focusLeaf(1);
let audioAttempt=null;
async function resumeMusic(){
 if(!musicWanted||!music.paused||audioAttempt)return;
 audioAttempt=music.play();
 try{
   await audioAttempt;
   if(!musicWanted){music.pause();return;}
   playing=true;audioBlocked=false;
   if(!pendingHash&&by("status").textContent===words[lang].audioWait)by("status").textContent="";
 }catch(err){
   playing=false;
   if(musicWanted){
     audioBlocked=err?.name==="NotAllowedError";
     if(!pendingHash)by("status").textContent=words[lang][audioBlocked?"audioWait":"sound"];
   }
 }finally{audioAttempt=null;setAudio();}
}
by("music").onclick=()=>{
 if(playing||audioAttempt){musicWanted=false;music.pause();save("music","0");playing=false;audioBlocked=false;if(!pendingHash)by("status").textContent="";setAudio();}
 else {musicWanted=true;save("music","1");resumeMusic();}
};
function unlock(e){if(musicWanted&&!playing&&!e.target?.closest?.("#music"))resumeMusic();}
window.addEventListener("pointerdown",unlock,{capture:true,passive:true});
window.addEventListener("keydown",unlock,{capture:true});
window.addEventListener("pagehide",()=>{music.pause();playing=false;setAudio();});
window.addEventListener("pageshow",e=>{if(!e.persisted)return;musicWanted=get("music")==="1";fx=get("fx")!=="0";setVolume(get("musicVolume"));setAudio();resumeMusic();});
by("effects").onclick=()=>{fx=!fx;save("fx",fx?"1":"0");setAudio()};
window.addEventListener("keydown",e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.target.closest("select,button,a"))return;
 if(zoomed&&(e.key==="ArrowLeft"||e.key==="ArrowRight"))return;
 const link=e.key==="ArrowLeft"||e.key==="PageUp"?by("before"):e.key==="ArrowRight"||e.key==="PageDown"?by("after"):null;
 if(link&&link.getAttribute("aria-disabled")==="false"){e.preventDefault();goTo(link.hash);}
});
window.addEventListener("hashchange",()=>assign());
const leafView=matchMedia("(max-width:800px), (max-width:990px) and (max-height:520px)");
zoomed=leafView.matches;
function alignLeaf(){if(zoomed&&img.naturalWidth)requestAnimationFrame(()=>focusLeaf(readingSide,"instant"))}
leafView.addEventListener("change",()=>{setZoom(leafView.matches);alignLeaf()});
window.addEventListener("resize",alignLeaf,{passive:true});
assign();resumeMusic();
})();

