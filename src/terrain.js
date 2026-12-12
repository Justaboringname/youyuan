import * as T from 'three'
import {ground,shore,island,random,paths,wet} from './plan.js'
import {flatShape} from './world.js'
const tau=Math.PI*2
function paving(kind){
 const n=1024,canvas=document.createElement('canvas'),r=random(354+kind)
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d')
 c.fillStyle=['#42503b','#464844','#535450'][kind];c.fillRect(0,0,n,n)
 function slab(x,y,w,h,k){
  const a=Math.round(k+r()*32)
  c.fillStyle='rgb('+a+','+(a+1)+','+(a-4)+')'
  c.beginPath();c.roundRect(x+2,y+2,w-4,h-4,[2+r()*6,4,2+r()*4,4]);c.fill()
  c.strokeStyle='#ffffff29';c.lineWidth=1.3;c.stroke()
  c.beginPath();c.moveTo(x+2,y+h-2);c.lineTo(x+w-2,y+h-2);c.lineTo(x+w-2,y+2);c.strokeStyle='#15191487';c.stroke()
 }
 if(!kind){
  for(let i=0;i<28000;i++){
   let x=r()*n,y=r()*n
   c.strokeStyle=['#81855a','#6a8052','#27392c','#574d37'][i%4];c.lineWidth=r()*3+1
   c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*12,y+2+r()*8);c.stroke()
  }
 }else if(kind===1){
  const s=n/12
  for(let j=0;j<12;j++)for(let i=-1;i<6;i++)slab(s*(i*2+j%2),j*s,s*2,s,107)
 }else{
  for(let j=0;j<8;j++){
   slab(0,j*128,81,128,129);slab(943,j*128,81,128,129)
   for(let i=0;i<2;i++){
    const x=i?802:81
    slab(x,j*128,18,128,58);slab(x+123,j*128,18,128,58)
    c.save();c.translate(x+70,j*128+64);c.rotate(.7854)
    c.fillStyle='#a5a591';c.fillRect(-31,-31,62,62);c.fillStyle='#585951';c.fillRect(-20,-20,40,40)
    for(let k=0;k<4;k++){c.rotate(Math.PI/2);c.fillStyle='#ded5b1';c.beginPath();c.ellipse(9,0,7,3,0,0,tau);c.fill()}
    c.restore()
   }
   if(j%2) {slab(222,j*128,290,128,155);slab(512,j*128,290,128,136)}
   else slab(222,j*128,580,128,150)
  }
 }
 for(let i=0;i<500;i++){
  c.fillStyle=i%2?'#49482f0a':'#ffffef09'
  c.beginPath();c.ellipse(n*r(),n*r(),r()*240,r()*98,r()*tau,0,tau);c.fill()
 }
 const img=c.getImageData(0,0,n,n),d=img.data
 for(let i=0;i<d.length;i+=4){const g=(r()+r()+r()-1.5)*22;for(let k=0;k<3;k++)d[i+k]+=g}
 c.putImageData(img,0,0)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
 return new T.MeshLambertMaterial({map,side:T.DoubleSide})
}
export function buildTerrain({scene}){
 const turf=paving(0),stone=paving(1),tiles=paving(2)
 function add(geometry,material){
  const m=new T.Mesh(geometry,material);m.receiveShadow=true;scene.add(m);return m
 }
 function project(g,s){
  const {position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/s,p.getZ(i)/s)
  return g
 }
 const bounds=[[-59,-49],[59,-49],[59,49],[-59,49]]
 for(const poly of [bounds,island]){
  const g=flatShape(poly,poly===bounds?[shore]:[])
  add(project(g,7),turf).position.y=.38
 }
 const hill=new T.PlaneGeometry(22,24,51,60).rotateX(-Math.PI/2).translate(-48,0,-14)
 let p=hill.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i))-.002)
 hill.computeVertexNormals();add(project(hill,7),turf)
 let coords=[]
 for(const loop of [shore,island])loop.forEach(([x,z],i)=>{
  const [u,v]=loop[(i+1)%loop.length]
  coords.push(x,.38,z,u,.38,v,u,-1.5,v,u,-1.5,v,x,-1.5,z,x,.38,z)
 })
 const bank=new T.BufferGeometry();bank.setAttribute('position',new T.Float32BufferAttribute(coords,3));bank.computeVertexNormals()
 add(bank,new T.MeshLambertMaterial({color:0x544e42,side:T.DoubleSide}))
 for(let [x,z,w,h] of [[0,37.5,32,17],[-40, -36,22,14],[10,-31,22,13],[42,-35,13,10],[42.8,-8,4.7,34],[0,26,8,6]]){
  const floor=new T.PlaneGeometry(w,h).rotateX(-Math.PI/2).translate(x,.39,z)
  add(project(floor,5.5),stone)
 }
 paths.forEach((pts,j)=>{
  const w=j===0?3.25:2.21
  const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)))
  const line=curve.getSpacedPoints(Math.ceil(curve.getLength()*5))
  const geom=new T.BufferGeometry(),pos=[],uv=[],index=[]
  let len=0
  line.forEach((q,i)=>{
   if(i)len+=q.distanceTo(line[i-1])
   const t=line[Math.min(line.length-1,i+1)].clone().sub(line[Math.max(0,i-1)]).normalize()
   for(let n=0;n<=4;n++){
    const x=q.x+t.z*(n/4-.5)*w,z=q.z-t.x*(n/4-.5)*w
    pos.push(x,ground(x,z)+.026+.0015*j,z);uv.push(n/4,len/w)
    if(n<4&&i){let a=5*i+n;index.push(a,a-5,a+1,a-5,a-4,a+1)}
   }
  })
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(index);geom.computeVertexNormals()
  add(geom,tiles)
 })
}
