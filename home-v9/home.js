
"use strict";
(()=>{
 const text={
 ru:{title:"Вэнд",subtitle:"Эпоха сражений и королей",read:"Читать книгу",chronicle:"Иллюстрированная хроника",hook:"После второй Смуты корона Объединения обрела новую хозяйку. Но в мире, где память лжет, а боги ищут новые тела, даже мир может стать началом войны.",byline:"Автор Marco Venturi",music:"Музыка",fire:"Факелы",volume:"Громкость",volAlt:"Громкость музыки",languages:"Язык",audio:"Звук",tap:"Нажми, чтобы включить звук"},
 uk:{title:"Венд",subtitle:"Епоха битв і королів",read:"Читати книгу",chronicle:"Ілюстрована хроніка",hook:"Після другої Смути корона Об’єднання дісталася новій володарці. Та у світі, де пам’ять бреше, а боги шукають нові тіла, навіть мир може стати початком війни.",byline:"Автор Marco Venturi",music:"Музика",fire:"Смолоскипи",volume:"Гучність",volAlt:"Гучність музики",languages:"Мова",audio:"Звук",tap:"Натисни, щоб увімкнути звук"},
 en:{title:"Wend",subtitle:"The Age of Battles and Kings",read:"Read the book",chronicle:"An illustrated chronicle",hook:"After the Second Smuta, the Union has a new queen. But in a world where memory lies and gods seek new vessels, even peace can be the beginning of another war.",byline:"By Marco Venturi",music:"Music",fire:"Torches",volume:"Volume",volAlt:"Music volume",languages:"Language",audio:"Audio",tap:"Click to enable audio"}
 };
 const $=id=>document.getElementById(id), key=(s)=>"wend.print."+s;
 const get=(k)=>{try{return localStorage.getItem(key(k))}catch(_){return null}};
 const put=(k,v)=>{try{localStorage.setItem(key(k),v)}catch(_){}};
 const langs=["ru","uk","en"];
 let lang=get("lang");if(!langs.includes(lang))lang="ru";
 const params=new URLSearchParams(location.search), fromQuery=params.get("lang");if(langs.includes(fromQuery))lang=fromQuery;
 const settings={music:get("music")!=="0",fire:get("fx")!=="0"};
 if(get("music")===null)put("music","1");
 if(get("fx")===null)put("fx","1");
 const audio={music:new Audio(document.body.dataset.music),fire:new Audio(document.body.dataset.fire)};
 const volume=$("music-volume"),button=$("audio-start"),read=$("read"),readPath=read.getAttribute("href");
 const raw=get("musicVolume"), v=raw!==null&&Number.isFinite(+raw)?Math.min(1,Math.max(0,+raw)):.40;
 audio.music.volume=v;volume.value=String(Math.round(v*100));audio.fire.volume=.51;
 for(const player of Object.values(audio)){player.preload="none";player.loop=true;}
 const statuses={music:"pending",fire:"pending"}, sequence={music:0,fire:0};
 const root=new URL("./",document.currentScript.src);
 const marks={ru:document.querySelector(".wordmark")};
 for(const l of ["uk","en"]){
   const im=new Image(); im.className="wordmark"; im.hidden=true; im.dataset.wordmark=l;
   im.width=1446;im.height=483;im.decoding="sync"; im.src=new URL("wordmark-"+l+".webp",root);
   im.addEventListener("error",()=>{im.dataset.missing="1";if(l===lang)labels();},{once:true});
   marks[l]=im;
 }
 marks.ru.dataset.wordmark="ru";
 marks.ru.addEventListener("error",()=>{marks.ru.dataset.missing="1";if(lang==="ru")labels();},{once:true});
 function labels(){
  const t=text[lang];
  document.documentElement.lang=lang;document.title=t.title+": "+t.subtitle;
  document.querySelector('meta[name="description"]').content=t.hook+" "+t.chronicle+". "+t.byline+".";
  for(const k of ["chronicle","hook","byline"])$(k).textContent=t[k];
  $("subtitle").textContent=t.subtitle;$("title-text").textContent=t.title;
  const front=marks[lang];front.alt=t.title.toLocaleUpperCase(lang);
  if(!front.isConnected)$('title').prepend(front);
  for(const [variant,im] of Object.entries(marks))im.hidden=variant!==lang||front.dataset.missing==="1";
  $('title-text').hidden=front.dataset.missing!=="1";
  for(const k of ["read","music","fire","volume"])$(k+"-label").textContent=t[k];
  $("languages").setAttribute("aria-label",t.languages);$("audio-controls").setAttribute("aria-label",t.audio);volume.setAttribute("aria-label",t.volAlt);
  button.textContent=t.tap;
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.lang===lang)));
  read.href=readPath+"#/epilogue/0?lang="+lang;
 }
 function reflect(){
  const blocked=Object.keys(audio).some(k=>settings[k]&&statuses[k]==="blocked");
  button.hidden=!blocked;
  for(const b of document.querySelectorAll("[data-track]")){const k=b.dataset.track;b.setAttribute("aria-pressed",String(settings[k]));b.dataset.playing=String(!audio[k].paused);}
 }
 function attempt(k){
  if(!settings[k]||!audio[k].paused)return;
  const stamp=++sequence[k];
  audio[k].play().then(()=>{if(stamp===sequence[k])statuses[k]="playing";reflect();},(e)=>{if(stamp===sequence[k])statuses[k]=e?.name==="NotAllowedError"?"blocked":"error";reflect();});
 }
 function tryAll(){for(const k of Object.keys(audio))attempt(k);}
 function toggle(k){
  if(settings[k]&&statuses[k]==="blocked"){attempt(k);return;}
  settings[k]=!settings[k];put(k==="fire"?"fx":k,settings[k]?"1":"0");
  if(settings[k])attempt(k);else{++sequence[k];audio[k].pause();statuses[k]="pending";}
  reflect();
 }
 volume.addEventListener("input",()=>{audio.music.volume=Number(volume.value)/100;put("musicVolume",String(audio.music.volume));});
 document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>{lang=b.dataset.lang;put("lang",lang);labels();}));
 document.querySelectorAll("[data-track]").forEach(b=>b.addEventListener("click",()=>toggle(b.dataset.track)));
 button.addEventListener("click",tryAll);
 for(const event of ["pointerdown","keydown"])addEventListener(event,e=>{if(e.isTrusted&&!e.target?.closest?.("[data-track]"))tryAll();},{passive:true});
 addEventListener("pagehide",()=>{for(const player of Object.values(audio))player.pause();});
 addEventListener("pageshow",tryAll);
 addEventListener("storage",e=>{
  if(e.key===key("lang")&&langs.includes(e.newValue)){lang=e.newValue;labels();}
  if(e.key===key("musicVolume")&&e.newValue!==null&&Number.isFinite(Number(e.newValue))){audio.music.volume=Math.min(1,Math.max(0,Number(e.newValue)));volume.value=String(Math.round(audio.music.volume*100));}
  if(e.key===key("music")||e.key===key("fx")){const k=e.key===key("fx")?"fire":"music";settings[k]=e.newValue!=="0";if(settings[k])attempt(k);else audio[k].pause();reflect();}
 });
 const legacy=/^#\/epilogue(?:\/(?:0|[1-9]|1[0-9]|2[0-6]))?(?:\?[^#]*)?$/.test(location.hash);
 if(legacy){location.replace(new URL(readPath+location.hash.replace(/^#\/epilogue(?=$|\?)/,"#/epilogue/1"),location.href).href);return;}
 labels();reflect();tryAll();
})();

