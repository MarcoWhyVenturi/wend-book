(() => {
"use strict";
const desk=document.querySelector(".desk-art");
if(!desk)return;
const match=getComputedStyle(desk).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/);
if(!match)return;
const url=new URL(match[1],location.href);
if(!["http:","https:","file:"].includes(url.protocol)||url.origin!==location.origin)return;
const paper=new Image();
paper.src=url.href;
const media=matchMedia("(prefers-reduced-motion: reduce)");
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const smoother=(lo,hi,x)=>{const a=clamp((x-lo)/(hi-lo));return a*a*(3-2*a);};
// Coordinates on the unscaled 1774×887 desk: wick (1529,266).
// This sampling window is strictly inside the lit glass, below the center of the arch.
// The desk bitmap is never warped; only this feathered flame patch is composited.
const box={x:1522,y:229,width:18,height:37};
let canvas,frame,ctx,source,job=0,vis=true,last=-Infinity,epoch=null;
function activate(){
 if(!canvas)return;
 canvas.hidden=media.matches;
 if(canvas.hidden||document.hidden||!vis){cancelAnimationFrame(job);job=0;return}
 if(!job)job=requestAnimationFrame(draw);
}
function draw(now){
 job=0;
 if(!vis||document.hidden||media.matches)return;
 if(epoch===null)epoch=now;
 if(now-last>29){
  last=now; const t=(now-epoch)*.001, n=source.data, o=frame.data;
  // Irregular, modest lateral movement; the base attached to the wick remains still.
  const sway=2.05*Math.sin(t*7.7)+1.04*Math.sin(t*13.8+.93)+.52*Math.sin(t*20.7+2.31);
  const lift=1.8*Math.sin(t*9.8+.4)+.78*Math.sin(t*15.8+2.2);
  const tone=.5*Math.sin(t*8.5)+.29*Math.sin(t*15.7+1.14);
  for(let y=0;y<box.height;y++)for(let x=0;x<box.width;x++){
   const ox=box.x+x,oy=box.y+y,idx=(y*box.width+x)*4;
   const core=clamp(1-Math.pow((ox-1530)/14.2,2));
   const rooted=Math.pow(clamp((265.8-oy)/32),1.18);
   const cap=smoother(230,235,oy);
   const force=core*rooted*cap;
   const sx=clamp(x-sway*force,0,box.width-1),sy=clamp(y+lift*force,0,box.height-1);
   const ix=Math.floor(sx),iy=Math.floor(sy),tx=sx-ix,ty=sy-iy;
   const u=(iy*box.width+ix)*4,v=u+4*(ix<box.width-1?1:0),w=u+(iy<box.height-1?box.width*4:0),z=w+(v-u);
   const mix=(a,b,k)=>a+(b-a)*k;
   const signalled=core*(1-rooted*.35)*smoother(232,244,oy)*(1-smoother(259,266,oy));
   for(let k=0;k<3;k++){
    const value=mix(mix(n[u+k],n[v+k],tx),mix(n[w+k],n[z+k],tx),ty);
    o[idx+k]=value+(tone>0?255-value:value)*tone*signalled*(k===2?.24:.12);
   }
   o[idx+3]=Math.round(255*smoother(0,3,x)*(1-smoother(box.width-4,box.width-1,x))*smoother(0,3,y)*(1-smoother(box.height-5,box.height-1,y)));
  }
  ctx.putImageData(frame,0,0);
  canvas.dataset.frame=String(Math.floor(now));
 }
 job=requestAnimationFrame(draw);
}
paper.decode().then(()=>{
 if(Math.abs(paper.naturalWidth/paper.naturalHeight-2)>.005)return;
 canvas=document.createElement("canvas");
 canvas.className="lamp-flame";canvas.setAttribute("aria-hidden","true");
 canvas.width=box.width;canvas.height=box.height;
 canvas.style.setProperty("--flame-x",box.x/1774*100+"%");
 canvas.style.setProperty("--flame-y",box.y/887*100+"%");
 canvas.style.setProperty("--flame-w",box.width/1774*100+"%");
 canvas.style.setProperty("--flame-h",box.height/887*100+"%");
 ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)return;
 const sc=paper.naturalWidth/1774;
 ctx.drawImage(paper,box.x*sc,box.y*sc,box.width*sc,box.height*sc,0,0,box.width,box.height);
 try{source=ctx.getImageData(0,0,box.width,box.height)}catch(_){return;}
 frame=ctx.createImageData(box.width,box.height);
 canvas.hidden=true; desk.prepend(canvas);
 if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{vis=entry.isIntersecting;activate();}).observe(canvas);
 media.addEventListener("change",activate);
 document.addEventListener("visibilitychange",activate);
 activate();
}).catch(()=>{});
})();
