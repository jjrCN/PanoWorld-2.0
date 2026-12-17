"use strict";
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const motion=matchMedia("(prefers-reduced-motion: reduce)");
const nav=$("#links"),menu=$("#menu");
function toggleMenu(value){nav.classList.toggle("open",value);menu.setAttribute("aria-expanded",value);updateNav()}
function updateNav(){
 $("#head").classList.toggle("stuck",scrollY>20||nav.classList.contains("open"));
 const visible=all("main section").filter(s=>s.getBoundingClientRect().top<innerHeight*.33).pop();
 for(const a of nav.querySelectorAll("a"))a.classList.toggle("active",a.hash==="#"+visible?.id)
}
menu.onclick=()=>toggleMenu(!nav.classList.contains("open"));
$("#head").addEventListener("click",e=>{if(e.target.closest("a"))toggleMenu(false)});
addEventListener("keydown",e=>{if(e.key==="Escape")toggleMenu(false)});
addEventListener("scroll",updateNav,{passive:true});updateNav();
const movie=$("#movie"), play=$("#play");
// Keep all chapter times on the original V12 timeline.
const filmStart=Number($("#chapters button").dataset.time);
function watch(time=filmStart){
 movie.currentTime=time;
 movie.play().catch(()=>{play.hidden=false});
}
$("#watch").onclick=()=>watch();
play.onclick=()=>watch();
movie.onplay=()=>{
 // Native play and replay may reset the playhead to zero.
 if(movie.currentTime<filmStart)movie.currentTime=filmStart;
 play.hidden=true
};
movie.onended=()=>{play.hidden=false};
const cues=all("#chapters button");
for(const c of cues)c.onclick=()=>{watch(+c.dataset.time);if(movie.getBoundingClientRect().top<0)movie.scrollIntoView({block:"center"})}
function markChapter(){
 const current=cues.filter(c=>+c.dataset.time<=movie.currentTime).pop()||cues[0];
 for(const c of cues)c.setAttribute("aria-current",current===c)
}
movie.ontimeupdate=markChapter;markChapter();
const orbit=$(".orbit"),angle=$("#angle"),turn=$("#spinToggle");
// One decoded frame holds the three matched renders. Split it only at display time.
const spins=all(".spin"),panels=spins.map(el=>el.getContext("2d"));
const reel=document.createElement("video"),count=359,rate=40;
reel.muted=true;reel.playsInline=true;reel.loop=true;reel.preload="auto";
let running=!motion.matches,inView=false,loaded=false,pending=null,callback=0;
const nativeFrames=typeof reel.requestVideoFrameCallback==="function";
function showAngle(n){
 angle.value=n;$("#deg").textContent=Math.round(n*360/count)+"°"
}
function paintOrbit(time){
 if(reel.readyState<2||reel.seeking)return;
 for(let i=0;i<3;i++)panels[i].drawImage(reel,600*i,0,600,494,0,0,600,494);
 if(pending===null)showAngle(Math.floor(time*rate+.0001)%count)
}
function nextFrame(){
 if(callback||reel.paused||!inView||document.hidden)return;
 const tick=(_,meta)=>{callback=0;paintOrbit(meta?.mediaTime??reel.currentTime);nextFrame()};
 callback=nativeFrames?reel.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
}
function updateOrbit(){
 const play=running&&inView&&!document.hidden;
 turn.textContent=running?"Pause":"Play";
 turn.setAttribute("aria-label",turn.textContent+" rotation");
 if(!play){
  reel.pause();
  if(callback){
   if(nativeFrames)reel.cancelVideoFrameCallback(callback);else cancelAnimationFrame(callback);
   callback=0
  }
 }else{
  reel.play().then(nextFrame).catch(err=>{
   if(err.name!=="AbortError"){running=false;updateOrbit()}
  })
 }
}
function preloadOrbit(){
 if(loaded)return;
 loaded=true;reel.src="orbit-359.mp4"
}
function seekOrbit(){
 if(pending===null||reel.readyState<1||reel.seeking)return;
 const t=(pending+.1)/rate;pending=null;reel.currentTime=t
}
function orient(n){
 preloadOrbit();pending=((Math.round(n)%count)+count)%count;showAngle(pending);seekOrbit()
}
function pause(){running=false;updateOrbit()}
reel.onplaying=nextFrame;
reel.onloadedmetadata=seekOrbit;
reel.onloadeddata=()=>paintOrbit(reel.currentTime);
reel.onseeked=()=>{if(pending!==null)seekOrbit();else paintOrbit(reel.currentTime)};
reel.onerror=()=>{pause();turn.title="Reload rotation";loaded=false};
turn.onclick=()=>{preloadOrbit();running=!running;updateOrbit()};
angle.oninput=()=>{pause();orient(+angle.value)};
const warm=new IntersectionObserver(([e])=>{if(e.isIntersecting){preloadOrbit();warm.disconnect()}},{rootMargin:"450px"});
warm.observe(orbit);
new IntersectionObserver(([e])=>{
 inView=e.isIntersecting;
 if(inView)preloadOrbit();
 updateOrbit()
}).observe(orbit);
document.addEventListener("visibilitychange",updateOrbit);
motion.addEventListener("change",()=>{running=!motion.matches;updateOrbit()});
function drag(el,fn,start=()=>{}){
 let x,y;
 el.onpointerdown=e=>{if(!e.isPrimary)return;el.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY;start()};
 el.onpointermove=e=>{if(!el.hasPointerCapture(e.pointerId))return;fn(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY}
}
let pos;drag(orbit,dx=>orient(pos+=dx*count/Math.max(460,orbit.clientWidth*.72)),()=>{pause();pos=+angle.value});
const descriptions={
 teaser:"The reconstruction network runs twice. First it recovers a source asset. Then it reconstructs each new panorama sequence as a separate asset.",
 inverse:"Predicted Gaussian centers anchor features in a multiscale voxel pyramid. Room queries exchange geometric information with building and content queries.",
 diversity:"The same style reference guides four independent branches. From L0 to L3, the geometry ranges from a complete white model to a new layout. The bottom row shows the geometry recovered after generation.",
 comparison:"Input-view renderings, room polygons and oriented 3D boxes. The crops show where fine details and small objects are difficult to recover.",
 rounds:"Successive rounds use different style references. Dashed orange outlines show the recovered structure against the original blue annotations. Round 0 is the initial reconstruction."
};
for(const group of all(".switches")){
 const figure=group.nextElementSibling, buttons=[...group.children];
 for(const b of buttons)b.onclick=()=>{
  const name=b.dataset.fig;
  for(const option of buttons)option.setAttribute("aria-pressed",option===b);
  figure.querySelector("a").href=figure.querySelector("img").src=name+".webp";
  figure.querySelector("img").alt=descriptions[name];
  figure.querySelector("figcaption").textContent=descriptions[name]
 };
 buttons[0].click()
}
function program(gl,vs,fs){
 const pr=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(pr,sh)
 }
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 gl.useProgram(pr);return pr
}
function positions(gl,pr,data,count){
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(pr,"a");gl.vertexAttribPointer(a,count,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
}
function resize(gl,el){
 const r=Math.min(devicePixelRatio,1.65);
 el.width=Math.round(el.clientWidth*r);el.height=Math.round(el.clientHeight*r);gl.viewport(0,0,el.width,el.height)
}
function tour(){
 const names=["Nordic","Natural wood","Cream","New Chinese","French","Modern","American"];
 const el=$("#pano"),gl=el.getContext("webgl",{alpha:false,antialias:false}),rad=Math.PI/180;
 let current=0,loaded=false,yaw=-144,pitch=-5,draw,upload;
 if(gl){
 const pr=program(gl,'attribute vec2 a;varying vec2 pos;void main(){pos=a;gl_Position=vec4(a,0.,1.);}',
 'precision highp float; varying vec2 pos; uniform vec3 view; uniform sampler2D img;void main(){vec3 p=vec3(pos*vec2(view.z,1.)*.68,1.);float c=cos(view.y),s=sin(view.y);p.yz=mat2(c,-s,s,c)*p.yz;vec2 uv=vec2(.5+(atan(p.x,p.z)+view.x)/6.28318531,.5-asin(normalize(p).y)/3.14159265);gl_FragColor=texture2D(img,uv);}');
 positions(gl,pr,[-1,-1,3,-1,-1,3],2);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const u=gl.getUniformLocation(pr,"view");
 draw=()=>{if(loaded){gl.uniform3f(u,yaw*rad,pitch*rad,el.width/el.height);gl.drawArrays(gl.TRIANGLES,0,3)}};
 upload=img=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)};
 new ResizeObserver(()=>{resize(gl,el);draw()}).observe(el);
 }else{
 el.style.backgroundSize="auto 200%";el.style.backgroundRepeat="repeat-x";
 upload=img=>el.style.backgroundImage="url("+img.src+")";
 draw=()=>{el.style.backgroundPosition=(el.clientWidth/2-(.5+yaw/360)*4*el.clientHeight)+"px "+(50-pitch/90*100)+"%"}
 }
 function move(dx,dy){$(".hint").hidden=true;yaw-=dx;pitch=Math.min(72,Math.max(-72,pitch+dy));draw()}
 drag(el,(x,y)=>move(x*80/el.clientHeight,y*80/el.clientHeight));
 el.onkeydown=e=>{const step={ArrowUp:[0,4],ArrowDown:[0,-4],ArrowLeft:[5,0],ArrowRight:[-5,0]}[e.key];if(step){e.preventDefault();move(...step)}};
 $("#reset").onclick=()=>{yaw=-144;pitch=-5;draw()};
 function choose(i){
  current=i;const im=new Image();
  im.onload=()=>{if(current!==i)return;upload(im);loaded=true;draw();$("#styleName").textContent=names[i];all("#styles button").forEach((b,n)=>b.setAttribute("aria-pressed",i===n))};
  im.onerror=()=>{$("#styleName").textContent="View unavailable"};
  im.src="living-"+(i+2)+".webp"
 }
 names.forEach((name,i)=>{let b=document.createElement("button");b.textContent=name;b.onclick=()=>choose(i);$("#styles").append(b)});
 choose(0)
}
const tourLoad=new IntersectionObserver(([e])=>{if(e.isIntersecting){tourLoad.disconnect();tour()}},{rootMargin:"450px"});
tourLoad.observe($("#viewer"));
// A decorative sphere of samples from the generated panorama. No depth is inferred.
async function cloud(){
 const hero=$("#hero"),el=$("#dust"),gl=el.getContext("webgl",{alpha:true,antialias:false});
 if(!gl)return;
 const response=await fetch("homes/0-hero.bin");
 if(!response.ok)return;
 const xyz=new Int16Array(await response.arrayBuffer());
 const n=Math.min(xyz.length/3,innerWidth<750?33000:57000),data=new Float32Array(n*4);
 for(let k=0;k<n;k++){
  for(let j=0;j<3;j++)data[4*k+j]=xyz[3*k+j]/1000;
  data[4*k+3]=((k*16807)%65537)/65537
 }
 const pr=program(gl,`
 attribute vec4 a;
 uniform vec4 params;
 uniform vec3 pointer;
 varying vec4 tint;
 void main(){
  float t=params.x,ar=params.y,r=a.w;
  vec2 metric=vec2(ar,1.);
  float join=smoothstep(.15+r*.9,3.55+r*1.05,t);
  float angle=-.26+.065*t-.095*pointer.x;
  float pitch=.72+.08*sin(t*.19)+.06*pointer.y;
  vec2 dir=vec2(cos(angle),sin(angle));
  vec2 home=vec2(dot(a.xy,dir),dot(a.xy,vec2(-dir.y,dir.x))*sin(pitch)+a.z*cos(pitch));
  home*=min(.154*ar,.196)/metric;
  float seed=fract(sin(dot(a.xy,vec2(1.39,8.14)))*4127.31);
  float phi=seed*6.283+t*.13;
  vec2 scatter=vec2(cos(phi),sin(phi))*sqrt(r)*1.46;
  vec2 p=mix(scatter,home,join);
  p+=vec2(-scatter.y,scatter.x)*join*(1.-join);
  vec2 d=(p-pointer.xy)*metric;
  float field=pointer.z*exp(-dot(d,d)*10.);
  p+=(d*.50+vec2(-d.y,d.x)*.30)*field/metric;
  float rim=smoothstep(.28,.88,length(p*vec2(1.30,1.05)));
  float light=.60+.4*smoothstep(-1.,.76,a.z);
  vec3 col=mix(vec3(.19,.69,1.),vec3(.67,.56,1.),smoothstep(-1.,.12,p.x+.10*seed));
  col=mix(col,vec3(1.,.48,.32),smoothstep(-.20,.82,p.x+.16*seed));
  col=mix(col,vec3(1.,.89,.7),.7*smoothstep(.9,1.,seed));
  tint=vec4(col,light*(.029+.74*rim)*(1.+.72*field));
  gl_PointSize=params.z*(1.55+1.2*seed+2.6*pow(r,32.)+field);
  gl_Position=vec4(p,0.,1.);
 }`,`
 precision mediump float;varying vec4 tint;
 void main(){float t=length(gl_PointCoord-.5);gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.14,.5,t)));}`);
 positions(gl,pr,data,4);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=gl.getUniformLocation(pr,"params"),p=gl.getUniformLocation(pr,"pointer");
 let x=0,y=0,a=0,tx=0,ty=0,ta=0,run=false,id,last=0,t=0;
 function paint(){
 gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform4f(u,motion.matches?7:t,el.width/el.height,el.width/el.clientWidth,0);
 gl.uniform3f(p,x,y,a);gl.drawArrays(gl.POINTS,0,data.length/4)
 }
 function step(now){
  if(!run||motion.matches||document.hidden)return;
  id=requestAnimationFrame(step);
  if(now-last<15)return;
  t+=Math.min(.06,(now-last)/1000);last=now;
  x+=(tx-x)*.105;y+=(ty-y)*.105;a+=(ta-a)*.12;paint()
 }
 function start(){cancelAnimationFrame(id);paint();step(performance.now())}
 new ResizeObserver(()=>{resize(gl,el);paint()}).observe(hero);
 new IntersectionObserver(([e])=>{run=e.isIntersecting;start()}).observe(hero);
 document.addEventListener("visibilitychange",start);motion.addEventListener("change",start);
 const point=e=>{const b=hero.getBoundingClientRect();tx=e.clientX/b.width*2-1;ty=1-(e.clientY-b.top)/b.height*2;ta=1};
 hero.addEventListener("pointermove",point,{passive:true});hero.addEventListener("pointerdown",point,{passive:true});
 const leave=()=>tx=ty=ta=0;
 hero.addEventListener("pointerleave",leave);hero.addEventListener("pointercancel",leave);
 hero.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 hero.classList.add("lit")
}
cloud().catch(console.warn);

const copyBib=$("#copy-bib"),bibtex=$("#bibtex"),copyHelp=$("#copy-help");
let copyReset;
copyBib.onclick=async()=>{
 const label=copyBib.querySelector("span");
 clearTimeout(copyReset);
 copyHelp.textContent="";
 try{
  await navigator.clipboard.writeText(bibtex.textContent);
  label.textContent="Copied!";
 }catch{
  const range=document.createRange();
  range.selectNodeContents(bibtex);
  const selection=window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  let copied=false;
  try{copied=document.execCommand("copy")}catch{}
  if(copied){
   selection.removeAllRanges();
   label.textContent="Copied!";
  }else{
   label.textContent="Copy BibTeX";
   copyHelp.textContent="The citation is selected. Use your device’s Copy command.";
  }
 }
 copyReset=setTimeout(()=>{label.textContent="Copy BibTeX"},2200);
};
