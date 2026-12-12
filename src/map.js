import {views,paths,shore,island,walls,zig,plantings,buildings,random} from './plan.js'
export function chart(canvas,player,lit){
 const base=document.createElement('canvas')
 const w=base.width=canvas.width,h=base.height=canvas.height
 const ink=base.getContext('2d'),screen=canvas.getContext('2d'),r=random(8788)
 ink.fillStyle='#e6dbb9';ink.fillRect(0,0,w,h)
 const grad=ink.createRadialGradient(w*.5,h*.47,200,w*.5,h*.5,1320)
 grad.addColorStop(0,'#fffae255');grad.addColorStop(.8,'#824a120c');grad.addColorStop(1,'#74400e41')
 ink.fillStyle=grad;ink.fillRect(0,0,w,h)
 for(let i=0;i<52000;i++){
  let x=w*r(),y=h*r();ink.strokeStyle=i%2?'#754e2f13':'#ffffe937'
  ink.beginPath();ink.moveTo(x,y);ink.lineTo(x+r()*19-8,y+r()*12-6);ink.stroke()
 }
 ink.translate(w/2,h/2);ink.scale(15,15);ink.lineJoin='round';ink.lineCap='round'
 function line(points,c,b=.14,fill){
  ink.beginPath();for(const p of points)ink.lineTo(...p)
  if(fill){ink.closePath();ink.fillStyle=fill;ink.fill()}
  ink.strokeStyle=c;ink.lineWidth=b;ink.stroke()
 }
 function circle(x,y,s,c){
  ink.fillStyle=c;ink.beginPath();ink.arc(x,y,s,0,2*Math.PI);ink.fill()
 }
 for(let b of [2.1,2.5,3.2]){
  ink.lineWidth=b===2.1?.15:.065;ink.strokeStyle='#715238aa'
  ink.strokeRect(-64+b,-52+b,128-2*b,104-2*b)
 }
 for(let [x,z,u,v] of walls)line([[x,z],[u,v]],'#635442a6',.29)
 for(let [x,z] of [[-47,-14],[-45,-12],[-50,-13],[-8,-33],[-13,-32],[-40,-36]]){
  for(let j=0;j<4;j++){
   const q=Array.from({length:41},(_,i)=>[x+(j+1+r()*.67)*Math.cos(i*.157),z+(j*1.4+r())*Math.sin(i*.157)])
   line(q,'#68664a50',.07,'#4957470d')
  }
 }
 for(let a of paths){line(a,'#8f81665e',1.45);line(a,'#fbf1d5aa',1.12)}
 for(let [x,z] of [...plantings.willow,...plantings.plum,...plantings.maple]){
  for(let i=0;i<42;i++)circle(x+r()*3-1.5,z+r()*3-1.5,r()*1.5,'#2646380d')
  circle(x,z,.38,'#3d4c386b')
 }
 for(let [x,a,z,b] of plantings.bamboo)for(let j=0;j<320;j++)circle(x+r()*a,z+r()*b,r()*.9,'#1f504110')
 line(shore,'#40595bbb',.22,'#82a39b')
 for(let i=0;i<550;i++){
  let a=~~(r()*shore.length),[x,z]=shore[a]
  circle(x+r()*2-1,z+r()*2-1,.83*r(),'#34484218')
 }
 ink.save();ink.beginPath();for(let p of shore)ink.lineTo(...p);ink.clip()
 for(let j=0;j<2300;j++){
  let x=r()*74-43,z=r()*43-24
  line([[x,z],[x+.3+4*r(),z+.05]],j%2?'#f5e7bd3b':'#11484812',.04+r()*.11)
 }
 ink.restore()
 line(island,'#344746',.12,'#d3cba5')
 for(let bridge of [zig,[[-36,-2],[-36,11]]]){line(bridge,'#474435',1.81);line(bridge,'#efe1c0',1.38)}
 for(let [x,z,a,b] of buildings){
  ink.fillStyle='#514e45';ink.fillRect(x-a/2,z-b/2,a,b)
  const u=a>b?(a-b)*.5:0,v=b>a?(b-a)*.5:0
  for(let s of [-1,1])for(let t of [-1,1])line([[x+s*a/2,z+t*b/2],[x+s*u,z+t*v]],'#d9c69e',.11)
  line([[x-u,z-v],[x+u,z+v]],'#d9c69e',.21)
 }
 screen.translate(w/2,h/2);screen.scale(15,15)
 const shifts=[[0,0],[0,-2],[-1,0],[2,0],[0,-1],[0,3],[1,0],[2,1],[1,-2],[0,0],[0,0],[0,-1],[0,0],[0,0]]
 return yaw=>{
  screen.drawImage(base,-w/30,-h/30,w/15,h/15)
  screen.font='600 2.47px "Kaiti SC","Songti SC",serif';screen.textAlign='center';screen.textBaseline='middle'
  for(let i of lit){
   let [name,x,z]=views[i], [dx,dz]=shifts[i]
   const a=name.length*2.5+1.55
   if(Math.abs(x+dx-player.x)<a/2+1.9&&Math.abs(z+dz-player.z)<4.2)dz+=player.z>z+dz?-4.6:4.6
   screen.fillStyle='#f0e4c8f2';screen.fillRect(x+dx-a/2,z+dz-1.86,a,3.57)
   screen.fillStyle='#352b21';screen.fillText(name,x+dx,z+dz)
  }
  screen.save();screen.translate(player.x,player.z);screen.rotate(yaw)
  screen.lineWidth=.31;screen.strokeStyle='#fff0ce';screen.fillStyle='#a02a18'
  screen.beginPath();screen.moveTo(0,-2.32);screen.lineTo(1.54,1.5);screen.lineTo(0,.84);screen.lineTo(-1.54,1.5);screen.closePath();screen.fill();screen.stroke();screen.restore()
 }
}
