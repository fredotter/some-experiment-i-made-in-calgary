const data=typeof LOCAL_FILES!=='undefined'&&LOCAL_FILES?[]:Uint8Array.from(atob(require('./rhythm.json')),v=>v.charCodeAt(0))
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
function rhythm(time,band){let t=time*100,i=Math.floor(t),a=data[3*i+band]||0,b=data[3*i+3+band]||0;return (a+(b-a)*(t-i))/255}
let seed=735
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
const field=Float32Array.from({length:65536},rand)
function noise(x,y){
 let i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j),a=(i+j*256)&65535
 return (field[a]*(1-u)+field[(a+1)&65535]*u)*(1-v)+(field[(a+256)&65535]*(1-u)+field[(a+257)&65535]*u)*v
}
function cloud(x,y,t){
 let a=noise(x*2.9-t,y*4.7),b=noise(x*7.2-t*1.6+a,y*10+a),c=noise(x*17-t*3+b,y*23+b)
 return a*.46+b*.32+c*.15+noise(x*43-t*6,y*52)*.07
}
function draw(out,w,h,t,playhead,active,cell,sample=rhythm){
 const hit=sample(playhead,0)*active,high=sample(playhead,1)*active
 const bass=(sample(playhead,2)+sample(playhead-.05,2)+sample(playhead-.1,2))/3*active
 const scale=Math.min(w/h,1.85),drift=t*.026,sky=new Float32Array(Math.ceil(w/cell)*4)
 for(let j=0;j<w;j+=cell){
 let x=j/w,dx=Math.abs(x-.5),k=j/cell*4
 sky[k]=Math.sin(x*10+t*.17)*.037+Math.cos(x*5-t*.12)*.044
 sky[k+1]=sample(playhead-dx*.68,0)*active
 sky[k+2]=sample(playhead-dx*.33,1)*active
 sky[k+3]=Math.sin(dx*28-t*1.05)*.015
 }
 for(let i=0;i<h;i+=cell){
 let y=i/h,fade=smooth((y-.035)/.16)*(1-smooth((y-.63)/.26))
 for(let j=0;j<w;j+=cell){
 let x=j/w,k=j/cell*4,u=(x-.5)*scale+.5,pulse=sky[k+1],fizz=sky[k+2]
 let edge=smooth((Math.abs(x-.5)-.06)/.32)
 let n=cloud(u+6.83,y+1.75+sky[k]+pulse*.018+hit*.007,drift)
 let top=.37+sky[k]-.18*edge+.042*Math.sin(8*u+.1*t)
 let crest=.68+sky[k+3]-.08*edge-.022*bass
 let mass=Math.max(n-.40-Math.abs(y-top)*1.35,
  n*.77+.15-.41-Math.abs(y-crest+.035*Math.sin(u*9+drift*2)+pulse*.022)*1.58)
 let side=Math.abs(x-.5),row=.45-.1*smooth((x-.3)/.4)
 let bank=row+.035*Math.sin(9*u+t*.16)+.03*Math.cos(17*u+t*.14)-.021*pulse
 let swell=.055+.1*side+.054*Math.cos(15*u+t*.21)+.039*Math.sin(25*u+t*.25)
 let tuft=Math.min(y-bank+swell,bank+.043-y)+.22*(n-.49)
 let depth=Math.max(.53*smooth((mass+.12+pulse*.025)/.27),smooth((tuft+.026)/.069)*(.67+.32*n))*fade*(.23+.77*edge)
 let wave=y-.55-sky[k+3]-.017*Math.sin(u*12+t*.3)-.035*pulse
 let amp=Math.exp(-Math.abs(wave)*29)*(.18+.82*edge)*active
 let hash=field[((i/cell)*193+j/cell)&65535],light=.5+.5*Math.sin(u*5+y*4+drift)
 let shade=fade*(.17+.27*light+.23*y+.045*bass)+depth*.48
 let R=17+72*shade+99*depth,G=47+118*shade+50*depth,B=111+125*shade+6*depth
 let glow=amp*(.26+.6*fizz)
 let amount=clamp(.13+.67*depth+.1*fade+.12*pulse*fade+glow+.08*(hash-.5))
 let pattern=noise(18*u,21*y),cross=pattern>.6&&depth>.1,star=pattern<.32&&hash>.42
 let ink=clamp(.22*fade+depth*.87+glow+.16*fizz*fade)
 let yellow=hash>.87&&cross&&fizz>.18,rr=yellow?246:227,gg=yellow?252:247,bb=yellow?137:255
 let half=cell*.5,radius=amount*.68
 for(let yy=0;yy<cell&&i+yy<h;yy++){
 let ptr=((i+yy)*w+j)*4,dy=Math.abs((yy+.5)/half-1)
 for(let xx=0;xx<cell&&j+xx<w;xx++){
 let dx=Math.abs((xx+.5)/half-1),d=dx*dx+dy*dy
 let dot=clamp((radius*radius-d)*5+.46)
 if(cross)dot=Math.min(dx,dy)<.15+amount*.12&&Math.max(dx,dy)<.52+amount*.44?1:0
 else if(star)dot=Math.abs(dx-dy)<.21&&dx+dy<.55+.84*amount?1:0
 else if(pattern>.46&&pattern<.53&&hash>.54)dot=Math.max(dx,dy)<radius+.12?1:0
 let a=ink*dot
 out[ptr++]=R+(rr-R)*a;out[ptr++]=G+(gg-G)*a;out[ptr++]=B+(bb-B)*a;out[ptr++]=255
 }
 }
 }
 }
}
function mount(canvas,audio,isPlaying,levels){
 const history=[]
 const sample=levels?(time,band)=>{
  for(let i=history.length-1;i>=0;i--)if(history[i].time<=time)return history[i].values[band]
  return 0
 }:rhythm
 const ctx=canvas.getContext('2d',{alpha:false}),mq=matchMedia('(prefers-reduced-motion: reduce)')
 let pixels,last=-1,phase=0,level=0,id,cell
 function resize(){
 let w=innerWidth,h=innerHeight,f=Math.min(1.45,Math.sqrt(1024000/(w*h)))
 canvas.width=Math.round(w*f);canvas.height=Math.round(h*f);cell=Math.max(6,Math.round(8*f))
 pixels=ctx.createImageData(canvas.width,canvas.height);last=-1
 }
 function frame(now){
 id=requestAnimationFrame(frame)
 let play=isPlaying()&&!audio.paused&&!audio.seeking
 if(last>=0&&(mq.matches||now-last<(play||level>.05?32:65)))return
 let dt=last<0?0:Math.min(.15,(now-last)*.001);last=now
 level+=((play?1:0)-level)*(1-Math.exp(-dt*9));phase+=dt*(.45+level*.6)
 if(levels&&play){
  if(history.length&&audio.currentTime<history[history.length-1].time)history.length=0
  history.push({time:audio.currentTime,values:levels()})
  if(history.length>40)history.shift()
 }
 draw(pixels.data,canvas.width,canvas.height,phase,audio.currentTime,level,cell,sample);ctx.putImageData(pixels,0,0)
 }
 resize();addEventListener('resize',resize);mq.addEventListener('change',resize);frame(performance.now())
 return ()=>{cancelAnimationFrame(id);removeEventListener('resize',resize);mq.removeEventListener('change',resize)}
}
module.exports={mount,draw,rhythm}
