import clouds from './clouds.cjs'
import React,{useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import * as T from 'three'
import model from './model.js'
const localFiles=typeof LOCAL_FILES!=='undefined'&&LOCAL_FILES
const audio=typeof LOCAL_FILES!=='undefined'&&LOCAL_FILES?new Audio():new Audio('data:audio/mpeg;base64,SONG_BYTES')
audio.volume=.65
function startTime(){return localFiles&&!(audio.duration>270)?0:270}
let analyser,bins,localURL,lastTap=-Infinity
function choose(){
 unlock()
 const input=document.createElement('input')
 input.type='file';input.accept='audio/*,video/mp4,.mp4,.m4a'
 input.onchange=()=>{
  const file=input.files[0]
  if(!file)return
  useTrack(file)
 }
 input.click()
}
function useTrack(file){
  audio.pause()
  if(localURL)URL.revokeObjectURL(localURL)
  localURL=URL.createObjectURL(file)
  audio.onloadedmetadata=()=>{
   cue=startTime()
   if(loaded)play()
  }
  audio.src=localURL
  audio.onerror=()=>{msg="ERROR";msgUntil=performance.now()+1800;localURL=null}
  audio.load()
}
function levels(){
 if(!analyser)return [0,0,0]
 analyser.getByteFrequencyData(bins)
 const mean=(a,b)=>{let sum=0;for(let i=a;i<b;i++)sum+=bins[i];return sum/(255*(b-a))}
 const bass=mean(1,5)
 return [bass**3,Math.min(1,mean(70,210)*2),bass]
}
let repeat=false,ctx,gain,loaded=false,cue=startTime(),vol=.65,lastVol=.65,reset,press,msg='',msgUntil=0
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
function unlock(){
 if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();let source=ctx.createMediaElementSource(audio)
 if(localFiles){
  analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.52
  bins=new Uint8Array(analyser.frequencyBinCount)
  source.connect(analyser);source=analyser
 }
 source.connect(gain).connect(ctx.destination);audio.volume=1;gain.gain.value=vol}
 ctx.resume()
}
function click(f=680,d=.045,v=.1,delay=0){
 let t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain()
 o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.42,t+d)
 g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+d)
}
function volume(v){unlock();vol=Math.min(1,Math.max(0,v));if(vol)lastVol=vol;gain.gain.setTargetAtTime(vol,ctx.currentTime,.012);msg='VOL '+Math.round(vol*100);msgUntil=performance.now()+950;click(650+vol*1050,.07,vol*.09)}
function play(){
 if(localFiles&&!localURL)return choose()
 if(localFiles&&!audio.readyState)return
 gain.gain.setTargetAtTime(vol,ctx.currentTime,.01)
 audio.currentTime=cue
 audio.play().catch(()=>{msg='RETRY';msgUntil=performance.now()+1500})
}
function act(k){
 unlock();press(k)
 if(k==='loop'){repeat=!repeat;click();return}
 if(k==='+'||k==='-')return volume(vol+(k==='+'?.05:-.05))
 if(k==='mute'||k==='dial')return volume(vol?0:lastVol)
 if(!loaded){if(localFiles&&k==="play"&&!localURL)choose();return}
 if(['forward','back','restart'].includes(k)){
 cue=k==='restart'?startTime():Math.max(0,Math.min((audio.duration||432)-.1,(audio.paused?cue:audio.currentTime)+(k==='forward'?10:-10)))
 audio.currentTime=cue;click(990);return}
 if(k==='stop'||k==='eject'){
  audio.pause();cue=startTime();audio.currentTime=cue;click(320)
 }else if(k==='play'){
  click()
  if(audio.paused)play()
  else{audio.pause();cue=audio.currentTime}
 }
}
audio.onended=()=>{cue=startTime();if(repeat)play()}
function scene(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const world=new T.Scene(),cam=new T.OrthographicCamera(-100,100,80,-80,.1,800),rig=new T.Group(),body=new T.Group(),disc=new T.Group(),cap=new T.Group()
 cam.position.z=350;world.add(rig);rig.add(body);world.add(disc);body.add(cap)
 const env=document.createElement('canvas');env.width=1024;env.height=512
 let ec=env.getContext('2d'),grad=ec.createLinearGradient(0,0,0,512)
 ;['#fff','#fafafa','#a4a5a7','#555659','#ddd','#777','#fff'].forEach((c,i)=>grad.addColorStop(i/6,c));ec.fillStyle=grad;ec.fillRect(0,0,1024,512)
 for(let x of [80,415,810]){ec.fillStyle='white';ec.fillRect(x,45,115,340);ec.fillStyle='#303036';ec.fillRect(x+120,45,24,340)}
 world.environment=new T.CanvasTexture(env);world.environment.mapping=T.EquirectangularReflectionMapping;world.environment.colorSpace=T.SRGBColorSpace
 const light=new T.DirectionalLight(0xfffcf9,2.05);light.position.set(-60,90,200);world.add(light,new T.HemisphereLight(0xffffff,0xe7e7e7,1.25));light.castShadow=true
 Object.assign(light.shadow.camera,{left:-135,right:135,top:135,bottom:-135,near:1,far:450});light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.00035;light.shadow.normalBias=.08
 const floor=new T.Mesh(new T.PlaneGeometry(800,800),new T.ShadowMaterial({opacity:.105}));floor.position.z=-12;floor.receiveShadow=true;world.add(floor)
 const shadows=[]
 for(let [parent,sw,sh,depth] of [[body,92,122,-9],[disc,81,81,-1]]){
 let texture=document.createElement('canvas');texture.width=texture.height=256
 let paint=texture.getContext('2d');paint.filter='blur(14px)';paint.fillStyle='#000';paint.beginPath()
 if(parent===disc)paint.arc(128,128,94,0,Math.PI*2)
 else paint.rect(35,29,186,198)
 paint.fill()
 let shadow=new T.Mesh(new T.PlaneGeometry(sw,sh),new T.MeshBasicMaterial({map:new T.CanvasTexture(texture),transparent:true,opacity:.22,depthWrite:false}))
 shadow.position.set(2,-3,depth);parent.add(shadow);shadows.push(shadow)
 }
 const keys={},hit=[],decode=(s,A)=>new A(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const dial=new T.Group()
 dial.position.x=25.5;body.add(dial)
 // Turn the shallow platter from a radial cross section with a raised hub and beveled lip.
 function platter(){
  const profile=[[0,8.39],[4,8.39],[4.55,8.36],[5.1,8.21],[6,8.17],[27.9,8.17],[28.6,8.2],[29.5,8.35],[30.2,8.38],[30.48,8.26],[30.48,8.03]]
  return new T.LatheGeometry(profile.reverse().map(([r,z])=>new T.Vector2(r,z)),192).rotateX(Math.PI/2).translate(0,9.3,0)
 }
 for(let [n,m,cd,v,f,travel] of model){
 if(n.startsWith('Plug')||n.startsWith('Support'))continue
 let geo=new T.BufferGeometry(),pos=Float32Array.from(decode(v,Int16Array),x=>x/400)
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(decode(f,Uint16Array),1));geo.computeVertexNormals()
 if(['Seat','Volume','–'].includes(n))geo.translate(-1.45,-1.1,0)
 if(['Seat.001','Volume.001','+'].includes(n))geo.translate(-.1,-7.3,0)
 if(n==='Slip mat')geo=platter()
 const dark=['Gasket','Carbon','CD • print'].includes(m),orange=/tangerine|orange/.test(m)
 let mat=new T.MeshStandardMaterial({color:dark?0x111114:orange?0xff6004:m==='Titanium'?0x828387:0xe8e8e9,metalness:dark||orange?.04:.76,roughness:dark||orange?.65:m==='Polished cut'?.17:.36,side:T.DoubleSide})
 if(n==='Slip mat'||n==='Back shell'||m==='CD • diffraction'){
 const optical=m==='CD • diffraction'
 mat=new T.MeshPhysicalMaterial({color:optical?0xe7e8ef:n==='Slip mat'?0xe8e8e9:0xc4c7ce,metalness:.89,roughness:optical?.24:.34,iridescence:optical?.34:0,side:T.DoubleSide})
 mat.customProgramCacheKey=()=>n;mat.onBeforeCompile=sh=>{
 sh.vertexShader='varying vec3 localP; varying float yawMetal;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position; yawMetal=normalMatrix[2].x;')
 sh.fragmentShader='varying vec3 localP; varying float yawMetal;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 delta=localP.xy-vec2(0.,${n==='Slip mat'?'9.3':'0.'});
 float orbitRadius=length(delta);
 float phi=atan(delta.y,delta.x+.0001)+vViewPosition.x*.005+yawMetal*1.6;
 float streak=pow(abs(cos(phi+.38)),9.);
 float stripe=cos(phi*2.-1.2)*.13+.22*streak;
 float machine=.025*sin(orbitRadius*15.)/(1.+fwidth(orbitRadius)*15.);
 ${n==='Slip mat'?`float brush=fract(sin(dot(floor(localP.xy*vec2(1.2,15.)),vec2(42.31,73.17)))*4188.13);
 float edge=smoothstep(27.9,30.48,orbitRadius);
 float u=localP.x*.016+localP.y*.008;
 diffuseColor.rgb*=(.73+.16*cos(5.2*u)+.052*brush+.48*stripe)*(1.-.19*edge);`:'diffuseColor.rgb*=.86+stripe+machine;'}
 ${optical?'diffuseColor.rgb+=.12*cos(vec3(0.,2.094,4.188)+phi*6.+orbitRadius*.065);':''}`)
 }
 }
 if(m==='CD • diffraction'){
 let colors=[]
 for(let i=0;i<pos.length;i+=3){let q=Math.atan2(pos[i+1]-9.3,pos[i]);for(let j=0;j<3;j++)colors.push(.75+.19*Math.cos(2*q+2.094*j)+.06*Math.cos(9*q+2.094*j))}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));mat.vertexColors=true;mat.roughness=.22
 }
 if(!mat.isMeshPhysicalMaterial&&(m.startsWith('Satin')||m==='Titanium'||m==='Polished cut')){
 mat.metalness=.88;mat.roughness=m==='Polished cut'?.15:.3
 mat.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 brushed;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbrushed=position;')
 shader.fragmentShader='varying vec3 brushed;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float u=brushed.x*.016+brushed.y*.008;
 float grain=fract(sin(dot(floor(brushed.xy*vec2(1.2,15.)),vec2(42.31,73.17)))*4188.13);
 float sheen=.75+.16*cos(5.2*u)+.20*exp(-pow(abs((u+.23)*5.),2.))+.052*grain;
 diffuseColor.rgb*=sheen;`)
 }
 }
 let o=new T.Mesh(geo,mat);o.name=n;o.castShadow=true;o.receiveShadow=false
 let key=cd?'disc':({Record:'eject',REC:'eject',Play:'play',PLAY:'play',Stop:'stop',STOP:'stop','+':'+','–':'-',Volume:'-','Volume.001':'+',Seat:'-','Seat.001':'+',Memo:'mute',M:'mute'})[n]
 if(n.startsWith('OLED'))key='play'
 if(n.includes('Hinge'))key='rock'
 if(n.startsWith('Speaker'))key='mute'
 if(travel){key=travel[0];o.userData.travel=travel}
 if(key){o.userData.key=key;(keys[key]??=[]).push(o)}
 hit.push(o)
 if(cd){geo.translate(0,-9.3,-8.44);disc.add(o)}
 else if(key==='dial'){geo.translate(-25.5,0,0);dial.add(o)}
 else if(n.includes('adapter')||n.startsWith('Spindle'))cap.add(o)
 else body.add(o)
 }
 // A recessed index mark makes the barrel's rotation legible at low speeds.
 const index=new T.Mesh(new T.BoxGeometry(.48,7,.12),new T.MeshStandardMaterial({color:0x25262a}))
 index.position.set(0,-56,6.96);index.userData.key='dial';dial.add(index);hit.push(index)
 const centerHit=new T.Mesh(new T.CircleGeometry(4,32),new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}))
 centerHit.userData.key='disc';disc.add(centerHit);hit.push(centerHit)
 const display=document.createElement('canvas');display.width=384;display.height=192;let dc=display.getContext('2d'),tex=new T.CanvasTexture(display);tex.colorSpace=T.SRGBColorSpace
 const lcd=new T.Mesh(new T.PlaneGeometry(13.8,7.1),new T.MeshBasicMaterial({map:tex}));lcd.position.set(23.8,41.46,8.28);body.add(lcd)
 let w,h,portrait,span,x=.115,y=-.20,tx=x,ty=y,spin=0,held=null,prev='',last=0,button='',until=0
 const guide=document.createElement('canvas');guide.width=768;guide.height=128
 const ink=guide.getContext('2d');ink.font='500 76px Helvetica, Arial, sans-serif';ink.textAlign='center';ink.fillStyle='#2b323a';ink.fillText('Place CD here',384,91)
 const guideMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(guide),transparent:true,opacity:.72,depthWrite:false})
 const cueMark=new T.Mesh(new T.PlaneGeometry(33,5.5),guideMat)
 cueMark.position.set(0,-3.5,8.25);body.add(cueMark)
 if(localFiles){
  canvas.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}
  canvas.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f){unlock();useTrack(f)}}
 }
 let landing=null,travelStart=0,coast=0,rotDial=(vol-.65)*Math.PI*1.5
 const smooth=v=>{v=T.MathUtils.clamp(v,0,1);return v*v*(3-2*v)}
 let velX=0,velY=0,park=null
 const hub=new T.Vector3()
 function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight;portrait=w/h<1.18;renderer.setSize(w,h,false)
  span=Math.max(portrait?221:181,(portrait?111:244)*h/w)
  Object.assign(cam,{top:span/2,bottom:-span/2,left:-span*w/h/2,right:span*w/h/2});cam.updateProjectionMatrix()
  rig.position.set(0,portrait?33:6,0)
  park=new T.Vector3(portrait?0:83,portrait?-67:5,8.44);landing=null
  held=null
 }
 new ResizeObserver(resize).observe(canvas);resize()
 reset=()=>{velX=velY=0;tx=.115;ty=-.20}
 press=k=>{button=k;until=performance.now()+140}
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 const ray=new T.Raycaster()
 function pick(e){let r=canvas.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)*2/w-1,y:1-(e.clientY-r.top)*2/h},cam);let res=ray.intersectObjects(hit,false)[0];if(!res)return
 let k=res.object.userData.key
 if(loaded&&res.object.parent===cap)k='disc'
 if(k==='rock')return body.worldToLocal(res.point).y>9?'forward':'back'
 if(k==='disc'&&loaded&&!audio.paused)return
 return k}
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return
  unlock();canvas.setPointerCapture(e.pointerId);velX=velY=0
  held={last:performance.now(),level:vol,x:e.clientX,y:e.clientY,k:pick(e),tx,ty,start:disc.position.clone()}
  if(held.k==='disc'){tx=x;ty=y;landing=null;coast=0}
 }
 canvas.onpointermove=e=>{
  if(!e.isPrimary)return
  if(!held){let k=pick(e);canvas.style.cursor=k&&k!=='disc'?'pointer':'grab';return}
  let dx=e.clientX-held.x,dy=e.clientY-held.y
  if(Math.hypot(dx,dy)>4)held.drag=true
  if(!held.drag)return
  canvas.style.cursor='grabbing'
  if(held.k==='dial'){
   let v=T.MathUtils.clamp(held.level+(dx-dy)/165,0,1)
   if(Math.abs(vol-v)>.005||v!==vol&&(v===0||v===1))volume(v)
   return
  }
  if(held.k==='disc'){
   if(!held.target){travelStart=performance.now();if(loaded)click(790,.038,.07)}
   held.target=new T.Vector3(held.start.x+dx*span/h,held.start.y-dy*span/h,Math.max(hub.z,8.44)+6)
   held.target.x=T.MathUtils.clamp(held.target.x,cam.left+14,cam.right-14)
   held.target.y=T.MathUtils.clamp(held.target.y,cam.bottom+14,cam.top-14)
   return
  }
 let now=performance.now(),ms=Math.max(8,now-held.last),nextY=held.ty+dx*.009,nextX=held.tx+dy*.009
 velX=T.MathUtils.clamp((nextX-tx)*1000/ms,-3,3);velY=T.MathUtils.clamp((nextY-ty)*1000/ms,-3,3);held.last=now;ty=nextY;tx=nextX;canvas.style.cursor='grabbing'}
 canvas.onpointerup=e=>{
  if(!e.isPrimary||!held)return
  if(held.drag)canvas.onpointermove(e)
  let q=held;held=null;canvas.style.cursor='grab'
  if(performance.now()-q.last>85)velX=velY=0
  if(q.target){
   const dist=Math.hypot(q.target.x-hub.x,q.target.y-hub.y)
   landing={start:performance.now(),from:disc.position.clone(),tilt:disc.quaternion.clone(),seat:dist<19}
   if(!loaded&&dist<19&&rig.matrixWorld.elements[10]>.1){
    loaded=true;cue=startTime();click(1240,.035,.09,.092);click(355,.068,.14,.116);play()
   }else if(dist>27){
    if(loaded){audio.pause();cue=startTime();audio.currentTime=cue;click(460);loaded=false}
    const px=T.MathUtils.clamp(q.target.x,cam.left+31,cam.right-31)
    const py=T.MathUtils.clamp(q.target.y,cam.bottom+31,cam.top-31)
    if(Math.abs(px-rig.position.x)>66||py-rig.position.y>84||rig.position.y-py>91)park.set(px,py,8.44)
   }
  }else if(!q.drag&&q.k==='disc'&&localFiles){
   let now=performance.now()
   if(now-lastTap<400){choose();lastTap=-Infinity}else lastTap=now
  }else if(!q.drag&&q.k&&q.k!=='disc')act(q.k)
 }
 canvas.onpointercancel=()=>{if(held?.target)landing={start:performance.now(),from:disc.position.clone(),tilt:disc.quaternion.clone()};held=null;velX=velY=0}
 let lastPose="";function loop(now){
 requestAnimationFrame(loop)
 let dt=Math.min(.22,(now-last)/1000);last=now
 if(!held&&!reduced){tx+=velX*dt;ty+=velY*dt;velX*=Math.exp(-9*dt);velY*=Math.exp(-9*dt)}
 let follow=reduced?1:1-Math.exp(-(held?29:14)*dt)
 x+=(tx-x)*follow;y+=(ty-y)*follow;rig.rotation.set(x,y,0,'YXZ')
 hub.set(0,9.3,8.44).applyQuaternion(rig.quaternion).add(rig.position)
 const dest=loaded?hub:park
 let lift=0
 if(held?.target){
  lift=reduced?1:smooth((now-travelStart)/82)
  disc.position.copy(held.target)
  disc.position.z=T.MathUtils.lerp(held.start.z,held.target.z,lift)
 }else if(landing){
  const u=reduced?1:Math.min(1,(now-landing.start)/(loaded?148:198))
  disc.position.lerpVectors(landing.from,dest,smooth(u*1.23))
  disc.position.z=T.MathUtils.lerp(landing.from.z,dest.z,smooth(u))
  if(loaded&&!reduced)disc.position.z+=.16*Math.sin(Math.PI*smooth((u-.76)/.24))
  if(u>=1)landing=null
 }else disc.position.copy(dest)
 const turning=loaded&&!audio.paused&&!landing&&!held?.target
 coast+=((turning?1:0)-coast)*(1-Math.exp(-dt*(turning?9:26)))
 if(coast<.002)coast=0
 spin-=dt*2.2*coast
 disc.quaternion.copy(rig.quaternion);disc.rotateZ(spin)
 if(held?.target&&!reduced){
  const dx=(held.x-w/2)*span/h-held.start.x,dy=(h/2-held.y)*span/h-held.start.y
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(dy*.002*lift,-dx*.002*lift,0))
  disc.quaternion.premultiply(tilt)
 }
 if(landing)disc.quaternion.slerp(landing.tilt,1-smooth((now-landing.start)/116))
 let gap=Math.hypot(disc.position.x-hub.x,disc.position.y-hub.y)
 guideMat.opacity=.72*smooth((gap-28)/25);cueMark.visible=guideMat.opacity>.01
 cap.position.z=loaded&&landing?-.38*Math.sin(Math.PI*smooth((now-landing.start-65)/83)):0
 rotDial+=((vol-.65)*Math.PI*1.5-rotDial)*(reduced?1:1-Math.exp(-dt*40))
 dial.rotation.y=rotDial
 for(let [key,objs] of Object.entries(keys))for(let o of objs){
 let travel=o.userData.travel;if(!travel)continue
 let [k,i,d]=travel,axis='xyz'[i]
 let pushed= k==='loop'?repeat:(k===button||k==='rock'&&['forward','back'].includes(button))&&now<until||held&&!held.drag&&held.k===k
 o.position[axis]+=(Number(!!pushed)*d-o.position[axis])*(1-Math.exp(-dt*(pushed?42:24)))
 }
 shadows[0].visible=Math.cos(x)*Math.cos(y)>.72;shadows[1].visible=shadows[0].visible&&!loaded&&!held?.target;floor.visible=Math.cos(x)*Math.cos(y)>.975;floor.position.z=-13-65*Math.abs(Math.sin(x))-85*Math.abs(Math.sin(y))
 let txt=now<msgUntil?msg:!loaded?'OPEN':localFiles&&!localURL?'FILE':audio.paused?'READY':'PLAY',time=clock(audio.paused?cue:audio.currentTime)
 if(prev!==txt+time){prev=txt+time;dc.fillStyle='#07080a';dc.fillRect(0,0,384,192);dc.fillStyle='#effbff';dc.font='bold 96px monospace';dc.fillText(txt,10,91,364);dc.font='58px monospace';dc.fillText(time+'   12',10,172);tex.needsUpdate=true}
 let pose=[x,y,rotDial,landing?now:0,vol,loaded,disc.position.z,spin,span,w,h,disc.position.x,disc.position.y,prev,button,repeat,held?.k||'',held?now:0,now<until+400?now:0].map(v=>typeof v==='number'?v.toFixed(5):v).join('/')
 if(pose!==lastPose){renderer.render(world,cam);lastPose=pose}
 }
 requestAnimationFrame(loop)
}
function App(){
 const sky=useRef(),cv=useRef()
 useEffect(()=>clouds.mount(sky.current,audio,()=>loaded,localFiles?levels:null),[])
 useEffect(()=>{
  scene(cv.current)
  window.onkeydown=e=>{
   if(localFiles&&e.key.toLowerCase()==='o'&&!e.repeat)return choose()
   const k={' ':'play','+':'+','=':'+','-':'-',e:'stop',m:'mute',r:'reset'}[e.key]
   if(k){e.preventDefault();k==='reset'?reset():act(k)}
  }
 },[])
 return <><canvas className="sky" aria-hidden="true" ref={sky}/><canvas className="player" ref={cv} aria-label="Orbit CD player"/></>
}
createRoot(document.getElementById('app')).render(<App/>)
