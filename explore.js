"use strict";
(()=>{
 const canvas=$("#model"),lab=$("#lab"),status=$("#status"),menu=$("#other"),pair=$("#compare"),spin=$("#spin"),point=$("#pointSize"),fullCloud=$("#fullCloud");
 const methods={da3:"DA3-Giant",s360:"Splatter360",adapt:"AdaptSplat"};
 const layouts={nadir:"NadirFloorNet",room:"DA3-Giant + RoomFormer",poly:"DA3-Giant + PolyRoom",vdetr:"DA3-Giant + V-DETR",spatial:"DA3-Giant + SpatialLM"};
 const palette={rooms:["Rooms","#64efdb"],wall:["Walls","#b197ff"],window:["Windows","#67c7ff"],door:["Doors","#ff859a"],opening:["Openings","#d4dcef"],objects:["Objects","#ffbf65"]};
 const overlay=document.createElement("canvas");
 overlay.style.cssText="position:absolute;inset:0;pointer-events:none;width:100%;height:100%";canvas.after(overlay);
 const ctx=overlay.getContext("2d");
 const small=matchMedia("(max-width:660px)");
 let gl,shader,uniform,active=false,view=new URLSearchParams(location.search).get("view")==="3dgs"?"gs":"points",scene=0,dual=true,method="da3",data=null,revision=0;
 let quality=1,slowFrames=0,fastFrames=0;
 let yaw,pitch,zoom,px,py,playing=!motion.matches,frame=0,last=0,dirty=true;
 const memorized=new Map(),gpu=new Map(),pointers=new Map();
 // Local metres in the web scene frame. These are observation centres, not interpolated paths.
 const viewpoints=[
  [[-3.619,-.710,.21,.16],[-1.685,-.512,.21,1.54],[2.599,2.423,.21,1.1]],
  [[-1.376,-.171,.16,-.68],[-2.476,1.019,.16,-.79],[2.324,1.338,.16,2.15]],
  [[.941,.787,.16,-2.48],[.095,5.36,.16,.61],[-1.997,-3.909,.16,-2.97]]
 ];
 const keysDown=new Set(),guide=$("#guide"),orbitGuide=guide.textContent,orbitLabel=canvas.getAttribute("aria-label");
 let at,heading,tilt,stop=0,travel=0;
 function place(index=0){
  stop=index;
  $("#nextView").title="Viewpoint "+(index+1)+" of "+viewpoints[scene].length;
  const p=viewpoints[scene][index];
  at=p.slice(0,3);heading=p[3];tilt=-.105;travel=0;keysDown.clear();invalidate()
 }
 function move(right,forward,up){
  const x=Math.cos(heading),y=Math.sin(heading),c=Math.cos(tilt);
  at[0]+=right*y+forward*x*c;
  at[1]+=-right*x+forward*y*c;
  at[2]+=forward*Math.sin(tilt)+up
 }
 function step(dt){
  const key=k=>Number(keysDown.has(k));
  const x=key("KeyD")-key("KeyA"),y=key("KeyW")-key("KeyS"),z=key("KeyE")-key("KeyQ");
  const stride=.0015*dt*(key("ShiftLeft")||key("ShiftRight")?3:1)/Math.max(1,Math.hypot(x,y,z));
  const d=travel*(1-Math.exp(-dt/68));
  move(x*stride,y*stride+d,z*stride);
  travel-=d;
  if(Math.abs(travel)<.0005)travel=0
 }
 function reset(){
  place();
  yaw=[-.32,.45,1.22][scene];pitch=.88;zoom=1;px=py=0;invalidate()
 }
 function animate(on){playing=on;spin.textContent=on?"Pause":"Rotate";invalidate()}
 function invalidate(){dirty=true;if(active&&!frame)frame=requestAnimationFrame(draw)}
 function init(){
  gl=canvas.getContext("webgl2",{antialias:false,alpha:false});
  if(!gl)throw Error("WebGL 2 is unavailable. Try a browser with hardware acceleration.");
  shader=program(gl,`#version 300 es
   layout(location=0) in vec3 pos;
   layout(location=1) in vec4 color;
   layout(location=2) in vec3 logs;
   layout(location=3) in vec3 corr;
   uniform vec3 u,v,eye,camera;
   uniform vec2 sz,pan;
   uniform float scale,pointDiameter;
   uniform highp int mode;
   out vec4 tint;
   out vec3 conic,coord;
   out float diameter;
   void main(){
    vec3 p=pos*.001;
    coord=vec3(dot(u,p),dot(v,p),dot(eye,p));
    gl_Position=vec4((coord.xy*scale+pan)*2./sz,-coord.z*.037,1.);
    tint=color;
    gl_PointSize=pointDiameter;
    if(mode!=0)return;
    // Perspective projection and its Jacobian for each world-space covariance.
    vec3 rel=p-camera;
    float depth=-dot(eye,rel);
    if(depth<.045){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 plane=vec2(dot(rel,u),dot(rel,v))/depth;
    vec2 ndc=plane*2.*scale/sz;
    gl_Position=vec4(ndc,0.,1.);
    if(any(greaterThan(abs(ndc),vec2(1.)))){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 jx=u+plane.x*eye,jy=v+plane.y*eye;
    vec3 s=exp(logs*11.-10.);
    s*=min(scale/depth,32./max(s.x,max(s.y,s.z)));
    vec3 k=(2.*corr-1.)*s.xxy*s.yzz;
    mat3 cov=mat3(s.x*s.x,k.x,k.y,k.x,s.y*s.y,k.z,k.y,k.z,s.z*s.z);
    float aa=dot(jx,cov*jx)+.35,cc=dot(jy,cov*jy)+.35,bb=dot(jx,cov*jy);
    bb=clamp(bb,-.999*sqrt(aa*cc),.999*sqrt(aa*cc));
    float det=max(aa*cc-bb*bb,.001);
    conic=vec3(cc,-2.*bb,aa)/det;
    diameter=clamp(5.5*sqrt(max(aa,cc)),2.,192.);
    gl_PointSize=diameter;
   }`,`#version 300 es
   precision highp float;
   in vec4 tint;
   in vec3 conic,coord;
   in float diameter;
   uniform highp int mode;
   out vec4 frag;
   void main(){
    if(mode==3){
     vec3 n=normalize(cross(dFdx(coord),dFdy(coord)));
     float lum=.70+.29*dot(n,normalize(vec3(-.45,.76,.55)));
     frag=vec4(vec3(.985,1.,1.)*lum,1.);return;
    }
    vec2 d=gl_PointCoord-.5;
    if(mode!=0){
     if(dot(d,d)>.25)discard;
     frag=vec4(mode==2?mix(vec3(.067,.102,.14),tint.rgb,.35):tint.rgb,1.);return;
    }
    d*=vec2(diameter,-diameter);
    float q=dot(conic,vec3(d.x*d.x,d.x*d.y,d.y*d.y));
    if(q>7.56)discard;
    frag=vec4(tint.rgb,tint.a*exp(-.5*q));
   }`);
  uniform={};
  for(const k of ["u","v","eye","camera","sz","pan","scale","pointDiameter","mode"])uniform[k]=gl.getUniformLocation(shader,k);
  gl.clearColor(.067,.102,.137,1);gl.enable(gl.SCISSOR_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 }
 function request(path){
  if(!memorized.has(path)){
   const p=fetch("homes/"+path).then(r=>{
    if(!r.ok)throw Error(path);
    return path.includes(".json")?r.json():r.arrayBuffer()
   }).catch(e=>{memorized.delete(path);throw e});
   memorized.set(path,p)
  }
  const p=memorized.get(path);memorized.delete(path);memorized.set(path,p);
  if(memorized.size>9)memorized.delete(memorized.keys().next().value);
  return p
 }
 function model(key,bytes){
  if(gpu.has(key))return gpu.get(key);
  const isCloud=key.endsWith("-depth.bin")||key.endsWith("-points.bin"),mesh=key.endsWith("white.bin"),elem=gl.createBuffer(),buf=gl.createBuffer(),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elem);
  const obj={key,elem,vao,buf,mesh};
  function attr(i,n,t,off){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,i!==0,mesh?6:16,off)}
  if(isCloud){
   // All clouds have identical buffers. Cutaway prefix, then the remaining points.
   const [total,cut]=new Uint32Array(bytes,0,2);
   if(!cut||cut>total||bytes.byteLength!==8+9*total)throw Error("Invalid point cloud");
   obj.n=total;obj.cut=cut;
   gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,false,0,8);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,0,8+total*6);
  }else if(mesh){
   const n=new Uint32Array(bytes,0,1)[0],index=new Uint32Array(bytes,4+4*Math.ceil(1.5*n));
   gl.bufferData(gl.ARRAY_BUFFER,new Int16Array(bytes,4,n*3),gl.STATIC_DRAW);
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW);obj.n=index.length
  }else{
   if(!bytes.byteLength||bytes.byteLength%16)throw Error("Invalid 3DGS buffer");
   gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);obj.n=bytes.byteLength/16;
   attr(1,4,gl.UNSIGNED_BYTE,6);attr(2,3,gl.UNSIGNED_BYTE,10);attr(3,3,gl.UNSIGNED_BYTE,13);
   const worker=obj.worker=new Worker("depth.js");
   worker.postMessage(bytes);
   worker.onmessage=e=>{
    if(gpu.get(key)!==obj)return;
    gl.bindVertexArray(vao);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,e.data,gl.DYNAMIC_DRAW);
    obj.busy=false;obj.ready=true;invalidate()
   };
   worker.onerror=()=>message("Depth sorting unavailable. Reload to retry.")
  }
  if(!isCloud)attr(0,3,gl.SHORT,0);gpu.set(key,obj);return obj
 }
 function message(text){status.textContent=text;status.hidden=!text}
 const muted=new Set();
 function categories(){
  if(view!=="structure")return [];
  if(!dual)return Object.keys(palette);
  return method==="spatial"?Object.keys(palette).slice(1):[method==="vdetr"?"objects":"rooms"]
 }
 async function load(){
  const id=++revision;
  if(!active)return;
  muted.clear();
  const cloud=view==="points"||view==="structure";
  const shared=dual&&view==="structure"&&method==="nadir";
  const suffix=view==="gs"?"-walk.bin":".bin";
  const keys=[scene+"-"+(cloud?"pw-points":view==="white"?"white":"ours")+suffix];
  if(dual&&!shared){
   const right=view==="structure"||method==="da3"?"depth":method+"-points";
   keys.push(scene+"-"+(cloud?right:method)+suffix)
  }

  $("#heightMode").hidden=true;
  message(view==="gs"?"Loading walkthrough…":"Loading home…");
  try{
   const [info,...files]=await Promise.all([request(scene+".json?v=4"),...keys.map(k=>gpu.has(k)?null:request(k))]);
   if(id!==revision)return;
   if(!shader)init();
   for(const [k,o] of gpu)if(!keys.includes(k)){
    o.worker?.terminate();gl.deleteVertexArray(o.vao);gl.deleteBuffer(o.elem);gl.deleteBuffer(o.buf);gpu.delete(k)
   }
   const objects=keys.map((key,i)=>model(key,files[i]));
   if(shared)objects.push(objects[0]);
   data={info,objects,rev:id};
   lab.classList.toggle("dual",dual);
   $("#labels").hidden=!dual;
   $("#labels b+b").textContent=(view==="structure"?layouts:methods)[method];
   $("#legend").innerHTML=categories().map(k=>'<button aria-pressed="true" data-layer="'+k+'"><i style="background:'+palette[k][1]+'"></i>'+palette[k][0]+'</button>').join("");
   $("#heightMode").hidden=!usesFootprints();
   updateCaption();
   message("");invalidate()
  }catch(e){if(id===revision){console.error(e);message(e.message.startsWith("WebGL")?e.message:"Could not load this view. Select a home to retry.")}}
 }
 function usesFootprints(){
  return view==="structure"&&dual&&(method==="room"||method==="poly")
 }
 const heights=$("#heights");
 function updateCaption(){
  let caption;
  if(view==="structure"){
   if(usesFootprints()){
    const rooms=data.info[method];
    const [low,high]=heights.value==="fit"?data.info.depthPlanes:[rooms.rooms[0][0][2],rooms.ceilings[0]];
    caption="DA3-Giant cloud · 2D footprint extruded to "+(high-low).toFixed(2)+" m for display"
   }else caption=!dual?"PanoWorld predictions":method==="nadir"?"NadirFloorNet footprints on a shared cloud":"PanoWorld and DA3-Giant point clouds"
  }else if(view==="points")caption=dual?"Shared point size · 25 mm voxel grid":"25 mm voxel grid";
  else caption=view==="white"?"Assembled from predicted geometry":"WASD move · Q/E down/up · Shift faster";
  $("#modeInfo").textContent=caption
 }
 heights.onchange=()=>{updateCaption();invalidate()};
 function configure(){
  all("#modes button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===view));
  all("#homes button").forEach((b,i)=>b.setAttribute("aria-pressed",i===scene));
  point.parentElement.hidden=!["points","structure"].includes(view);
  fullCloud.parentElement.hidden=view!=="points";
  const indoor=view==="gs";
  $("#nextView").hidden=!indoor;
  $("#plan").hidden=spin.hidden=indoor;
  guide.textContent=indoor?"Drag to look · Scroll or pinch to move · Right-drag to pan":orbitGuide;
  canvas.setAttribute("aria-label",indoor?"3DGS walkthrough. Drag to look. WASD to move, Q and E for height. Home to reset.":orbitLabel);
  if(view==="white")dual=false;
  pair.disabled=view==="white";pair.setAttribute("aria-pressed",dual);
  const options=view==="structure"?layouts:methods;
  if(!(method in options))method=Object.keys(options)[0];
  menu.replaceChildren(...Object.entries(options).map(([k,v])=>new Option(v,k,false,k===method)));
  menu.hidden=!dual;
  load()
 }
 function lines(o,u,v,x,y,s,dpr,planes){
  const proj=p=>[x+s*(p[0]*u[0]+p[1]*u[1]),y-s*(p[0]*v[0]+p[1]*v[1]+p[2]*v[2])];
  for(const k of categories()){
   if(muted.has(k))continue;
   ctx.strokeStyle=palette[k][1];ctx.globalAlpha=.86;
   if(k==="rooms"){
    const rooms=o.rooms||[];
    ctx.save();ctx.lineJoin="round";
    // The evaluation export carries a separate upper Z for each ordered footprint.
    for(const layer of ["sides","floor","ceiling"]){
     if(layer!=="floor"&&v[2]<.001)continue;
     ctx.lineWidth=dpr*({sides:1,floor:1.65,ceiling:1.95}[layer]);
     ctx.globalAlpha={sides:.6,floor:.82,ceiling:1}[layer];
     ctx.beginPath();
     rooms.forEach((ring,i)=>{
      const upper=planes?.[1]??o.ceilings[i];
      ring.forEach((p,j)=>{
       const lo=proj(planes?[p[0],p[1],planes[0]]:p),hi=proj([p[0],p[1],upper]);
       if(layer==="sides"){ctx.moveTo(...lo);ctx.lineTo(...hi)}
       else{
        const pt=layer==="floor"?lo:hi;
        if(j)ctx.lineTo(...pt);else ctx.moveTo(...pt)
       }
      });
      if(layer!=="sides")ctx.closePath()
     });
     ctx.stroke()
    }
    ctx.restore();continue
   }
   ctx.lineWidth=(k==="objects"?1:1.35)*dpr;
   ctx.beginPath();
   for(const item of o[k]||[]){
    const pts=item.map(proj);
    for(let j=0;j<8;j++)for(const bit of [1,2,4])if(!(j&bit)){ctx.moveTo(...pts[j]);ctx.lineTo(...pts[j|bit])}
   }
   ctx.stroke()
  }
 }
 function draw(now){
  frame=0;
  if(!active||!data||data.rev!==revision||document.hidden)return;
  const dt=clamp(now-last,0,50);last=now;
  const indoor=view==="gs";
  if(indoor&&(keysDown.size||travel)){step(dt);frame=requestAnimationFrame(draw)}
  else if(!indoor&&playing){yaw+=.000105*dt;frame=requestAnimationFrame(draw)}
  else if(!dirty)return;
  dirty=false;
  // Adapt raster resolution only after sustained slow frames. Geometry and camera stay shared.
  if((indoor?keysDown.size||travel:playing)||pointers.size){
   slowFrames=dt>27?slowFrames+1:Math.max(0,slowFrames-1);
   fastFrames=dt<18?fastFrames+1:0;
   if(slowFrames>=14){quality=Math.max(.64,quality-.18);slowFrames=0;fastFrames=0}
   if(fastFrames>=240){quality=Math.min(1,quality+.18);fastFrames=0}
  }
  const dpr=Math.min(devicePixelRatio,small.matches?1.6:1.35)*quality,stack=dual&&small.matches;
  const W=2*Math.round(canvas.clientWidth*dpr/2),H=2*Math.round(canvas.clientHeight*dpr/2);
  if(!W||!H)return;
  const angle=indoor?heading-Math.PI/2:yaw,elevation=indoor?-tilt:pitch;
  const u=[Math.cos(angle),Math.sin(angle),0],v=[-u[1]*Math.sin(elevation),u[0]*Math.sin(elevation),Math.cos(elevation)],eye=[u[1]*v[2],-u[0]*v[2],Math.sin(elevation)];
  if(indoor){
   // Leave the previous frame in place until both new buffers have sorted.
   for(const o of data.objects){
    if(!o.busy&&(!o.eye||eye.some((a,j)=>Math.abs(a-o.eye[j])>.00001))){
     o.busy=true;o.eye=eye;o.worker.postMessage(eye)
    }
   }
   if(data.objects.some(o=>!o.ready))return
  }
  if(W!==canvas.width||H!==canvas.height){canvas.width=overlay.width=W;canvas.height=overlay.height=H}
  const w=dual&&!stack?W/2:W,h=stack?H/2:H;
  const span=Math.hypot(...data.info.span);
  const s=indoor?h/(2*Math.tan(Math.PI/6)):Math.min(w*.88/span,h*.89/(span*(.74+Math.max(0,Math.sin(pitch)-.80)*1.27)+1.85))*zoom;
  const mode=["gs","points","structure","white"].indexOf(view);
  gl.uniform3fv(uniform.u,u);gl.uniform3fv(uniform.v,v);gl.uniform3fv(uniform.eye,eye);
  gl.uniform3fv(uniform.camera,at);
  gl.uniform1i(uniform.mode,mode);gl.uniform1f(uniform.scale,s);gl.uniform2f(uniform.sz,w,h);
  gl.uniform2f(uniform.pan,px*w,py*h);
  // A shared CSS-pixel diameter for every cloud, independent of zoom and splat radii.
  gl.uniform1f(uniform.pointDiameter,Number(point.value)*W/canvas.clientWidth);
  gl[mode?"enable":"disable"](gl.DEPTH_TEST);gl[mode?"disable":"enable"](gl.BLEND);
  ctx.clearRect(0,0,W,H);
  data.objects.forEach((o,i)=>{
   const x=stack?0:w*i,y=stack?h*i:0;
   gl.scissor(x,H-h-y,w,h);gl.viewport(x,H-h-y,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.bindVertexArray(o.vao);
   if(mode===0)gl.drawElements(gl.POINTS,o.n,gl.UNSIGNED_INT,0);
   else if(mode===3)gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_INT,0);
   else gl.drawArrays(gl.POINTS,0,(view==="structure"||fullCloud.checked)?o.n:o.cut);
   if(mode===2){
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    lines(data.info[i?method:"ours"],u,v,x+w*(.5+px),y+h*(.5-py),s,dpr,i&&usesFootprints()&&heights.value==="fit"?data.info.depthPlanes:null);ctx.restore()
   }
  })
 }
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function orbit(dx,dy){yaw-=dx*.007;pitch=clamp(pitch+dy*.006,.04,Math.PI/2);invalidate()}
 function magnify(f){zoom=clamp(zoom*f,.52,6);invalidate()}
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{canvas.focus({preventScroll:true});if(view!=="gs")animate(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
 canvas.onpointermove=e=>{
  const prev=pointers.get(e.pointerId);if(!prev)return;
  pointers.set(e.pointerId,e);
  const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
  if(pointers.size===2){
   const q=[...pointers.values()].find(t=>t!==e);
   const length=p=>Math.max(1,Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY));
   if(view==="gs"){travel+=Math.log(length(e)/length(prev))*1.4;invalidate()}
   else magnify(length(e)/length(prev))
  }else if(view==="gs"){
   if(e.buttons===2)move(-dx*.003,0,dy*.003);
   else{heading-=dx*.003;tilt=clamp(tilt-dy*.003,-1.47,1.47)}
   invalidate()
  }else if(e.buttons===2||e.shiftKey){
   px+=dx/canvas.clientWidth*(dual&&!small.matches?2:1);py-=dy/canvas.clientHeight*(dual&&small.matches?2:1);invalidate()
  }else orbit(dx,dy)
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 canvas.addEventListener("wheel",e=>{
  if(view==="gs"){
   if(e.ctrlKey&&e.deltaMode!==0)return;
   e.preventDefault();travel=clamp(travel-clamp(e.deltaY*(e.deltaMode?16:1),-160,160)*.002,-1.2,1.2);invalidate();return
  }
  if((zoom<=.52&&e.deltaY>0)||(zoom>=6&&e.deltaY<0))return;e.preventDefault();animate(false);magnify(Math.exp(-clamp(e.deltaY,-120,120)*.0017))},{passive:false});
 function release(){keysDown.clear();travel=0;pointers.clear()}
 window.addEventListener("blur",release);
 document.addEventListener("visibilitychange",release);
 lab.addEventListener("focusout",e=>{if(!lab.contains(e.relatedTarget))release()});
 window.addEventListener("keyup",e=>{
  if(!keysDown.has(e.code))return;
  const now=performance.now();
  step(clamp(now-last,0,50));last=now;
  keysDown.delete(e.code);invalidate()
 });
 lab.addEventListener("keydown",e=>{
  if(view!=="gs"||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("select,input"))return;
  if(["KeyW","KeyS","KeyA","KeyD","KeyQ","KeyE","ShiftLeft","ShiftRight"].includes(e.code)){
   e.preventDefault();
   if(!keysDown.size)last=performance.now();
   keysDown.add(e.code);invalidate()
  }
 });
 canvas.onkeydown=e=>{
  if(view==="gs"){
   if(e.key==="Home")place();
   else if(e.key==="ArrowLeft")heading+=.085;
   else if(e.key==="ArrowRight")heading-=.085;
   else if(e.key==="ArrowDown"||e.key==="ArrowUp")tilt=clamp(tilt+(e.key==="ArrowUp"?.065:-.065),-1.47,1.47);
   else return;
   e.preventDefault();invalidate();return
  }
  const key=e.key,move={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,14],ArrowDown:[0,-14]}[key];
  if(move)orbit(...move);else if(key==="Home")reset();else if(["+","=","-"].includes(key))magnify(key==="-"?.9:1.1);else return;
  e.preventDefault();animate(false)
 };
 all("#homes button").forEach((b,i)=>{
  b.onclick=()=>{scene=i;reset();configure()};
  request(i+".json?v=4").then(o=>{
   const [w,h]=o.span;
   const polygons=o.ours.rooms.map(r=>'<polygon points="'+r.map(p=>p[0]+','+(-p[1])).join(" ")+'"/>').join("");
   b.insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="'+[-w/2-.3,-h/2-.3,w+.6,h+.6].join(" ")+'" stroke="currentColor" stroke-width=".32" fill="currentColor" fill-opacity=".12">'+polygons+'</svg>')
  }).catch(()=>{})
 });
 let savedDual=true;
 all("#modes button").forEach(b=>b.onclick=()=>{
  if(view!=="white")savedDual=dual;
  release();view=b.dataset.view;dual=view==="white"?false:savedDual;configure()
 });
 menu.onchange=()=>{method=menu.value;load()};
 pair.onclick=()=>{dual=!dual;configure()};
 spin.onclick=()=>animate(!playing);point.oninput=()=>{
  const readout=Number(point.value)+" px";
  $("#diameter").textContent=readout;
  point.setAttribute("aria-valuetext",readout);
  invalidate()
 };
 point.oninput();fullCloud.onchange=invalidate;
 $("#nextView").onclick=()=>place((stop+1)%viewpoints[scene].length);
 $("#legend").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  const k=b.dataset.layer;
  if(muted.has(k))muted.delete(k);else muted.add(k);
  b.setAttribute("aria-pressed",!muted.has(k));invalidate()
 };
 $("#plan").onclick=()=>{animate(false);reset();pitch=Math.PI/2;yaw=scene===2?Math.PI/2:0};
 $("#resetHome").onclick=reset;canvas.ondblclick=reset;
 $("#expand").onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  if(!lab.classList.contains("expanded")&&lab.requestFullscreen)try{return await lab.requestFullscreen()}catch{}
  lab.classList.toggle("expanded")
 };
 document.addEventListener("keydown",e=>{if(e.key==="Escape")lab.classList.remove("expanded")});
 document.addEventListener("visibilitychange",invalidate);
 canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();active=false;message("Restoring graphics…")});
 canvas.addEventListener("webglcontextrestored",()=>{
  for(const o of gpu.values())o.worker?.terminate();
  gpu.clear();gl=null;shader=null;active=true;load()
 });
 new ResizeObserver(invalidate).observe(canvas);
 new IntersectionObserver(entries=>{
  active=entries[entries.length-1].isIntersecting;
  if(!active)release();
  if(active){if(!data||data.rev!==revision)load();else invalidate()}
 },{rootMargin:"160px"}).observe(canvas);
 animate(playing);reset();configure()
})();
