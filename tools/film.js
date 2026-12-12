import {pqWriter} from './pq.js'
// Deterministic cinematic replay. Compiled only for the film, never the game.
import * as T from 'three'
const {sin,cos,PI}=Math
const cap=x=>Math.max(0,Math.min(1,x))
const smooth=x=>cap(x)**2*(3-2*cap(x))
const ease=(a,b,u)=>a+(b-a)*smooth(u)
const ramp=(a,b,t)=>cap((t-a)/(b-a))
const fade=(t,a,b,d=.55)=>smooth((t-a)/d)*smooth((b-t)/d)
const interp=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u)
const cuts=[0,12.5,17.5,22,29.5,35,40.5,45.5,49.5,53,56,59,62,65,68.5,73.5,80,86]
const duration=cuts.at(-1)
const events=[[3.7,0],[7.76,1],[17.5,2],[29.5,3],[35,4],[40.5,5],[45.5,6],[49.5,7],[53,8],[56,9],[59,10],[62,11],[65,12],[68.5,13]]
const numerals='零 一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四'.split(' ')
function shot(t){
 const i=Math.max(0,cuts.findLastIndex(c=>c<=t)),s=t-cuts[i],u=ramp(cuts[i],cuts[i+1],t),f=.6*u+.4*smooth(u)
 let pos,eye,aim,fov=52,size=1
 switch(i){
 case 0:{
  const walk=ramp(3.25,12.9,t)
  const z=40-18*(.45*walk+.55*smooth(walk))
  pos=[0,1.74,z];eye=[0,2.68-.28*walk,z+4.7-.55*ramp(0,4,t)];aim=[0,2.58-.07*walk,z-11]
  fov=56;break
 }
 case 1:{
  pos=interp([0,1.74,22.5],[-8,1.76,21.8],smooth(u))
  const theta=1.08*smooth(.1+u*1.28)+.41
  eye=[pos[0]+4.45*sin(theta),2.62,pos[2]+4.45*cos(theta)]
  aim=[pos[0]-7*sin(theta),2.26,pos[2]-7*cos(theta)]
  fov=57;break
 }
 case 2:
  pos=interp([-15,1.13,15.7],[-16.48,1.13,13.1],smooth(1.4*u))
  eye=interp([-21.19,1.29,15.32],[-20.5,2.57,14.1],f)
  aim=interp([-18,.64,12.61],[-22,2.95,8.7],smooth((u-.28)*1.48))
  size=0;fov=53;break
 case 3:{
  pos=[-4,1.03,10]
  const a=-.59+f*1.33,r=3.62-f*1.71
  eye=[-4+sin(a)*r,4.65+.48*f,10+cos(a)*r]
  aim=[-4,.04,9.42];fov=56;size=.86;break
 }
 case 4:
  pos=interp([9.5,1.91,10.95],[8.4,2,7.41],f)
  eye=interp([12.23,3.31,13.76],[11.39,2.63,11.4],f)
  aim=interp([.9,1.7,-3.8],[-1,3.7,-9],f)
  fov=54;break
 case 5:
  pos=interp([5,1.92,.18],[3,2,-4.1],f)
  eye=interp([9.7,2.9,5.26],[6.4,1.51,1.6],f)
  aim=[3.27,3.19,-6.5];size=.93;fov=57;break
 case 6:
  pos=[19,1.97,13.25]
  eye=interp([21.61,1.83,12.22],[20.12,2.24,11.13],f)
  aim=interp([-94,-13,-76],[-95,10,-76],f);size=0;fov=46;break
 case 7:
  pos=[25.9,2.09,-2.4]
  eye=interp([14.5,2.09,2.6],[16.9,1.43,-1.67],f)
  aim=[26,2.49,-3.54];fov=55;size=0;break
 case 8:
  pos=interp([43,2,1.5],[43,2,-7.4],f)
  eye=[42.42,2.13,pos[2]+4.1];aim=[43.62,2.22,pos[2]-3.4];fov=61;break
 case 9:
  pos=[42,1.94,-33];eye=interp([41.08,2.35,-28.82],[42.58,1.91,-29.7],f)
  aim=[42,2.68,-36];size=0;fov=57;break
 case 10:
  pos=[10,2,-26];eye=interp([5.34,1.16,-10.36],[9.9,1.62,-12.5],f)
  aim=[10,2.86,-30];size=0;fov=45;break
 case 11:
  pos=interp([-10,1.79,-29.8],[-10,1.8,-34.62],f)
  eye=[-10,1.59,pos[2]+3.97];aim=[-10,2.48,pos[2]-4];fov=62;break
 case 12:
  pos=interp([-41.26,1.8,-34.25],[-38.92,1.91,-34.06],f)
  eye=interp([-40.76,1.59,-29.62],[-38.25,1.58,-29.67],f)
  aim=[-40,3.4,-36];size=0;fov=64;break
 case 13:
  pos=interp([-27,5,-8],[-32,13,-4],f)
  eye=interp([-29,8,10],[-35,16.6,11],f)
  aim=[-45,3.9,-13];size=0;fov=53;break
 case 14:
  pos=[-36,3.83,4]
  eye=interp([-25,2.46,6.2],[-24,5.25,3.43],f)
  aim=interp([-37,1.57,4],[-38,4.16,3.9],f);size=1;break
 case 15:
  pos=interp([11,8,19],[8,14,16],f)
  eye=interp([15,9,23],[12,16.33,21],f)
  aim=interp([1,1,-4],[-3,3,-4],f);size=1;fov=55;break
 default:
  pos=[8,1.9,9]
  eye=interp([11.2,2.47,12.49],[9.2,2.93,11.2],f)
  aim=interp([-3,5,-10],[-3,8.3,-10],smooth(f));size=0;fov=56
 }
 pos[1]+=.044*sin(t*1.91)
 return {i,s,u,eye,aim,pos,size,fov}
}
export function direct(g){
 const {player,lights,lit,friends,views,camera,render,sky,plants,life,finish}=g
 const out=document.createElement('canvas'),src=render.renderer.domElement
 out.width=src.width;out.height=src.height
 const exportHDR=__PQ__?pqWriter(render,out):null
 const a=out.getContext('2d',{alpha:__PQ__}),paper=document.getElementById('paper')
 const gold='#e4be80',ivory='#fff1d8'
 const text=(str,x,y,sz,color=ivory,face='Kaiti SC',align='center')=>{
  a.textAlign=align;a.textBaseline='middle';a.font=sz+'px "'+face+'","Songti SC",serif';a.fillStyle=color;a.fillText(str,x,y)
 }
 const vertical=(str,x,y,size,gap,color)=>[...str].forEach((ch,j)=>text(ch,x,y+j*gap,size,color))
 function seal(x,y){
  a.save();a.translate(x,y);a.rotate(-.054);a.shadowColor='transparent'
  a.fillStyle='#ae3321';a.fillRect(-19,-38,38,76);a.strokeStyle='#ffdb99';a.lineWidth=1.3;a.strokeRect(-15.5,-34.5,31,69)
  vertical('夜遊',0,-14,28,30,ivory);a.restore()
 }
 function title(t,alpha){
  a.save();a.globalAlpha=alpha
  const gr=a.createLinearGradient(0,0,710,0);gr.addColorStop(0,'#000b1ebf');gr.addColorStop(1,'#000b1e00')
  a.fillStyle=gr;a.fillRect(0,0,710,1080)
  vertical('游园',266,366,205,221)
  seal(151,681)
  a.fillStyle=gold;a.fillRect(207,759,117,1.5)
  text('姑  苏  夜  游',266,815,29,gold,'Songti SC');a.restore()
 }
 function verse(i,alpha){
  a.save();a.globalAlpha=alpha
  const [name,,,line,en]=views[i]
  vertical(name,1768,163,63,74);vertical(line,1685,177,30,39)
  a.fillStyle=gold;a.fillRect(1753,160+name.length*74,33,1.5)
  text(en,1805,Math.max(197+name.length*74,202+line.length*39),23,gold,'Georgia','right');a.restore()
 }
 function key(t,key,str,start,end){
  a.save();a.globalAlpha=fade(t,start,end,.4)
  if(!a.globalAlpha){a.restore();return}
  const w=36*key.length+30,cx=96+w*.5
  a.lineWidth=1.3;a.fillStyle='#061422b5';a.strokeStyle='#edd09add'
  a.beginPath();a.roundRect(94,921,w,58,8);a.fill();a.stroke()
  text(key,cx,952,29,ivory,'Georgia')
  text(str,94+w+25,952,32,ivory,'Songti SC','left');a.restore()
 }
 let lastShot=-1,lastTime=-1,step=0,guide=null
 lights.reset();lit.clear()
 function take(t,first=false,mode=0){
  const c=shot(t)
  if(lastTime<0){for(const i of [0,1,4])lights.ignite(i,0,player,true)}
  const dt=lastTime<0?0:t-lastTime
  if(lastTime<3.7&&t>=3.7)lights.reset()
  if(c.i!==lastShot){render.cut();lastShot=c.i}
  const p=new T.Vector3(...c.pos)
  while(step<events.length&&events[step][0]<=t){
   const [start,index]=events[step++]
   lit.add(index);lights.ignite(index,start,p)
  }
  if(t>=13.01&&t<17.5){
   if(!guide)guide={point:new T.Vector3(-19,1.9,19),age:0,index:2}
   guide.age=t-13.01
  }else guide=null
  if(lastTime<68.5&&t>=68.5)finish.start(68.5)
  if(t>=22&&lastTime<22)friends.delete('koi')
  lastTime=t;player.copy(p);sky(t);plants(dt,t)
  const n=Math.max(1,Math.ceil(dt/.03334))
  for(let j=0;j<n;j++)life(dt/n,t-(n-j-1)*dt/n,guide)
  if(c.i===2){
   const bird=g.scene.children.filter(o=>o.name==='白鹭')[1].position
   c.aim=[bird.x,bird.y+.23,bird.z]
  }
  camera.fov=c.fov;camera.updateProjectionMatrix();camera.position.set(...c.eye);camera.lookAt(...c.aim)
  finish.update(t);lights.update(t,dt,c.size)
  if(mode===1)return // advance the simulation only
  if(first)for(let j=0;j<5;j++)render.render(t)
  render.render(t)
  if(mode===2)return // prime temporal history without readback
  a.setTransform(out.width/1920,0,0,out.height/1080,0,0)
  if(__PQ__)a.clearRect(0,0,1920,1080)
  else a.drawImage(src,0,0,1920,1080)
  a.save();a.shadowColor='#030a11';a.shadowBlur=out.width/145;a.shadowOffsetY=2
  if(t<4.5)title(t,fade(t,.35,4.5,.88))
  if(t>80.6)title(t,fade(t,80.6,85.9,1))
  if(t>4.75&&t<73.5){
   a.save();a.globalAlpha=fade(t,4.75,73.5)
   text('点灯　'+numerals[lit.size]+' / 十四',96,82,26,ivory,'Songti SC','left');a.restore()
  }
  for(const [idx,b,e] of [[1,7.94,12.5],[2,17.56,21.94],[3,30.1,34.98],[4,35.3,40.36],[5,40.75,45.5],[6,45.5,49.5],[7,49.5,53],[8,53,56],[9,56,59],[10,59,62],[11,62,65],[12,65,68.5],[13,68.5,72.8]])if(t>b&&t<e)verse(idx,fade(t,b,e,.48))
  key(t,'W A S D','提灯入园',4.4,7.8)
  key(t,'E','流萤引路',12.61,17.39)
  key(t,'C','贴近水面，稍候片刻',22.2,25.24)
  key(t,'空格','升空俯瞰',73.6,78.66)
  for(const [b,e,str] of [[14.9,17.46,'有几只流萤，愿与你同游。'],[25.48,29.46,'锦鲤认得这盏灯了，沿水而行，它们会跟来。'],[69.26,73.36,'十四景，灯火皆明。']]){
   if(t>b&&t<e){
    a.save();a.globalAlpha=fade(t,b,e);text(str,960,957,33,ivory,'Songti SC');a.restore()
   }
  }
  if(t>74.95&&t<77.94){
   const alpha=fade(t,74.95,77.94,.38)
   a.save();a.globalAlpha=alpha;a.fillStyle='#020912aa';a.fillRect(0,0,1920,1080)
   g.map(-.41);a.drawImage(paper,433,108,1054,860);a.restore()
   key(t,'Tab','园图',74.95,77.94)
  }
  a.restore()
  a.fillStyle='rgba(3,10,19,'+(1-Math.min(smooth(t/.7),smooth((duration-t)/.93)))+')';a.fillRect(0,0,1920,1080)
  if(__PQ__)return exportHDR()
  return out.toDataURL('image/jpeg',.965).split(',')[1]
 }
 window.take=take;window.seconds=duration
 window.mix=async()=>{
  const rate=48000,offline=new OfflineAudioContext(2,rate*duration,rate)
  const sound=g.createAudio(offline),score=sound.score
  sound.volume(.88)
  // Replay movement and schedule the same procedural ambience, without a speaker.
  for(let i=0;i<duration*20;i++){
   const t=i*.05,[x,y,z]=shot(t).pos
   score.seek(t);sound.update(.05,t,{x,y,z})
  }
  for(const [t,i] of events){score.seek(t);sound.note('light',i)}
  for(const [t,k] of [[12.8,'guide'],[25.5,'friend'],[68.5,'finish']]){score.seek(t);sound.note(k)}
  const tune=[[0,3],[1,5],[2,7],[3,8],[5.5,7],[7,5],[8.5,3],[10,0],[11,2],[12,3],[14,5],[15,7],[16,8],[17.5,10],[19,8],[20,7],[22,5],[23,3],[25,2],[27,3],[28,5],[29,7],[30.5,5]]
  for(let k=0;k<3;k++)for(let [beat,pitch] of tune){
    const t=.52+beat*.82+k*26.24
    if(t<81&&!(t>43&&t<52))score.pluck(pitch,t,.047+.009*sin(beat*37),cos(t*.41)*.37)
  }
  for(let t=1;t<82;t+=3.28)score.pluck(t%6.56<3.28?0:2,t,.052,-.12)
  score.pluck(0,81.1,.095);score.pluck(5,81.53,.063)
  const data=await offline.startRendering(),left=data.getChannelData(0),right=data.getChannelData(1)
  const pcm=new Int16Array(left.length*2)
  for(let i=0;i<left.length;i++){
   const vol=32300*fade(i/rate,0,duration,1.95)
   pcm[2*i]=vol*Math.tanh(left[i]*5);pcm[2*i+1]=vol*Math.tanh(right[i]*5)
  }
  window.pcm=new Uint8Array(pcm.buffer)
  return pcm.byteLength
 }
 window.chunk=(offset)=>{let s='';for(let i=offset;i<Math.min(offset+262144,window.pcm.length);i+=8192)s+=String.fromCharCode(...window.pcm.subarray(i,i+8192));return btoa(s)}
}
