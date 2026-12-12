import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random,buildings,ground} from './plan.js'
const pi=Math.PI, circle=pi*2, clamp=x=>Math.max(0,Math.min(x,1))
function paper(){
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const a=c.getContext('2d'),r=random(83272)
 const g=a.createLinearGradient(0,0,0,512)
 for(let [t,col] of [[0,'#9d3814'],[.12,'#ee702b'],[.36,'#ffb961'],[.58,'#ffd985'],[.84,'#ff8e38'],[1,'#a13412']])g.addColorStop(t,col)
 a.fillStyle=g;a.fillRect(0,0,1024,512)
 for(let i=0;i<512;i+=21){a.fillStyle='#58160646';a.fillRect(0,i,1024,3);a.fillStyle='#ffe79b62';a.fillRect(0,i+3,1024,2)}
 for(let j=0;j<=16;j++){
   a.fillStyle='#651f0c5e';a.fillRect(j*64-2,0,4,512)
   a.fillStyle='#fcde9466';a.fillRect(j*64+2,0,2,512)
 }
 // Hand-painted plum twigs, including five-lobed flowers, on the silk.
 for(let start of [20,481]){
  function branch(x,y,t,n,size){
   for(let i=0;i<n;i++){
    a.strokeStyle='#4b1513ce';a.lineCap='round';a.lineWidth=size*(1-.82*i/n)
    a.beginPath();a.moveTo(x,y)
    t+=r()*.7-.35;x+=Math.cos(t)*27;y+=Math.sin(t)*27;a.lineTo(x,y);a.stroke()
    if(n>6&&i%3===1)branch(x,y,t+(i%2?1:-1),4,4)
    else if(size<6&&r()>.36){
     a.save();a.translate(x+11,y);a.rotate(r()*5);a.fillStyle='#a42317c7'
     for(let k=0;k<5;k++){a.rotate(circle/5);a.beginPath();a.ellipse(0,10,7.4,9,0,0,circle);a.fill()}
     a.fillStyle='#ffd890';a.beginPath();a.arc(0,0,4,0,circle);a.fill();a.restore()
    }
   }
  }
  branch(start,451,-.72,15,11)
 }
 let img=a.getImageData(0,0,1024,512)
 for(let j=0;j<img.data.length;j+=4){
  const k=.93+.09*r()
  for(let l=0;l<3;l++)img.data[j+l]*=k
 }
 a.putImageData(img,0,0)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
const lathe=(pts,n=32)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n)
function hardware(){
 const parts=[],r=random(747)
 function part(g,c){
  const rgb=new T.Color(c),count=g.attributes.position.count,colors=[]
  for(let i=0;i<count;i++)colors.push(rgb.r,rgb.g,rgb.b)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(g)
 }
 for(const k of [-1,1]){
  part(new T.CylinderGeometry(.14,.14,.068,24).translate(0,k*.365,0),0x522319)
  for(const j of [-1,1])part(new T.CylinderGeometry(.145,.145,.012,24).translate(0,k*.365+j*.025,0),0xdd9d4c)
  part(new T.CylinderGeometry(.063,.063,.032,20).translate(0,k*.409,0),0x723320)
 }
 part(new T.TorusGeometry(.084,.009,5,20).translate(0,.478,0),0xcf974b)
 part(new T.CylinderGeometry(.011,.011,.162,8).translate(0,-.49,0),0xa52b16)
 part(new T.SphereGeometry(.046,10,6).translate(0,-.49,0),0xa43419)
 part(new T.CylinderGeometry(.038,.031,.039,12).translate(0,-.55,0),0xe7a73b)
 for(let i=0;i<14;i++){
  let a=circle*i/14,h=.23+.065*r()
  part(new T.CylinderGeometry(.006,.011,h,4,1,true).rotateZ(.1).translate(.03,-.56-h/2,0).rotateY(a),i%3?0xb91f09:0xf05219)
 }
 return mergeGeometries(parts)
}
export function makeLamps(ctx,lamps){
 const {scene,player}=ctx
 const groups=Array.from({length:14},()=>[])
 const me={p:player,type:'player',s:.86,i:-1,intensity:1}
 lamps.unshift(me)
 const hang=lamps.filter(l=>l.type!=='stone'),stones=lamps.filter(l=>l.type==='stone')
 for(const l of lamps)if(l!==me)groups[l.i].push(l)
 const mesh=(geo,mat,count)=>{
   const m=new T.InstancedMesh(geo,mat,Math.max(1,count));m.count=count;m.frustumCulled=false;scene.add(m);return m
 }
 const silk=mesh(lathe([[.119,-.344],[.18,-.32],[.226,-.27],[.26,-.19],[.277,-.091],[.282,0],[.277,.091],[.26,.19],[.226,.27],[.18,.32],[.119,.344]],48),new T.MeshBasicMaterial({map:paper()}),hang.length)
 const parts=mesh(hardware(),new T.MeshLambertMaterial({vertexColors:true,emissive:0x2e1105}),hang.length)
 const cores=mesh(new T.SphereGeometry(.157,10,6),new T.MeshBasicMaterial(),stones.length)
 const veil=mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({vertexShader:`
 varying vec2 v;varying vec3 glow;
 void main(){
  glow=instanceColor;v=uv-.5;
  vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  p.xy+=position.xy*3.5*length(instanceMatrix[0].xyz);
  gl_Position=projectionMatrix*p;
 }`,fragmentShader:`
 varying vec2 v;varying vec3 glow;
 void main(){float d=length(v);
 gl_FragColor=vec4(glow*(exp(-d*11.)-.004)*(1.-smoothstep(.28,.5,d)),1.);}`,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),lamps.length)
 const lights=Array.from({length:6},(_,j)=>{
  let light=new T.PointLight(j?0xff9c49:0xffac58,0,j?7:8,2);scene.add(light);return {light,l:j?null:me,fade:j?0:1}
 })
 const mat=new T.Object3D(),tint=new T.Color()
 function ignite(i,t,where,instant=false){
  const list=groups[i]
  list.sort((a,b)=>a.p.distanceToSquared(where)-b.p.distanceToSquared(where))
  list.forEach((l,k)=>{l.on=instant?-100:t+Math.min(4.5,k*.21);l.intensity=instant?1:0})
 }
 function reset(){for(let l of lamps)if(l!==me){delete l.on;l.intensity=0}}
 let near=[],prev=-10
 function update(t,dt,opacity=1){
  if(t-prev>.17){
   prev=t
   near=lamps.filter(l=>l!==me&&l.on!=null&&l.p.distanceToSquared(player)<17*17).sort((a,b)=>a.p.distanceToSquared(player)-b.p.distanceToSquared(player)).slice(0,5)
  }
  let h=0,s=0,j=0
  for(let l of lamps){
   if(l!==me)l.intensity=l.on==null?0:clamp((t-l.on)*1.5)
   let a=l.intensity*(.974+.018*Math.sin(t*3+l.p.x)+.01*Math.sin(t*7+l.p.z))
   mat.position.copy(l.p);mat.scale.setScalar(l.s*(l===me?opacity:1))
   mat.rotation.set(l===me?.051*Math.cos(t*2):0,l===me?.22*Math.sin(t*.67):l.p.x*.37,l===me?.078*Math.sin(t*1.6):.018*Math.sin(t*.84+l.p.z))
   mat.updateMatrix()
   if(l.type==='stone'){
     cores.setMatrixAt(s,mat.matrix);cores.setColorAt(s++,tint.setRGB(.045+2.4*a,.027+1.12*a,.014+.37*a))
   }else{
     silk.setMatrixAt(h,mat.matrix);parts.setMatrixAt(h,mat.matrix)
     const v=l===me?1.61:2.56
     silk.setColorAt(h++,tint.setRGB(.088+a*v,.06+a*v*.72,.042+a*v*.57))
   }
   veil.setMatrixAt(j,mat.matrix);veil.setColorAt(j++,tint.setRGB(.135,.048,.008).multiplyScalar(a*(l===me?.48:1)))
  }
  for(let m of [silk,cores,parts,veil]){
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
  for(const slot of lights){
   if(slot.l!==me){
    if(slot.l&&!near.includes(slot.l)){
     slot.fade=Math.max(0,slot.fade-dt*2.8)
     if(!slot.fade)slot.l=null
    }
    if(!slot.l)slot.l=near.find(n=>!lights.some(l=>l.l===n))
    if(slot.l&&near.includes(slot.l))slot.fade=Math.min(1,slot.fade+dt*2.2)
   }
   const l=slot.l
   slot.light.intensity=l?slot.fade*l.intensity*(l===me?8.8:l.type==='stone'?3.6:6.2):0
   if(l)slot.light.position.copy(l.p)
  }
 }
 return {ignite,update,reset}
}
export function festival(scene){
 const rand=random(30236),n=168
 // A pleated paper shell open below, cinched over a bamboo hoop.
 const geo=lathe([[.21,-.414],[.225,-.39],[.29,-.26],[.333,-.09],[.347,.24],[.338,.343],[.299,.41],[.22,.452],[.043,.47],[0,.47]],24)
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512
 const a=canvas.getContext('2d'),wash=a.createLinearGradient(0,0,0,512)
 for(let [at,col] of [[0,'#762111'],[.27,'#d74918'],[.55,'#ff9119'],[.78,'#ffc453'],[.93,'#ffda83'],[.98,'#f08019'],[1,'#742311']])wash.addColorStop(at,col)
 a.fillStyle=wash;a.fillRect(0,0,512,512)
 for(let i=0;i<512;i+=32){a.fillStyle='#7c150e34';a.fillRect(i,0,2,512);a.fillStyle='#ffe3ba38';a.fillRect(i+2,0,2,512)}
 a.textAlign='center';a.textBaseline='middle';a.fillStyle='#891c10a0';a.strokeStyle='#891c1095';a.lineWidth=3
 a.font='bold 64px "Kaiti SC",serif'
 for(let i=0;i<4;i++){a.save();a.translate(i*128+64,285);a.scale(1,1.93);a.strokeRect(-37,-37,74,74);a.fillText('安',0,0);a.restore()}
 const tissue=new T.CanvasTexture(canvas);tissue.colorSpace=T.SRGBColorSpace
 const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({map:tissue,side:T.DoubleSide,fog:false}),n)
 const flame=new T.InstancedMesh(new T.SphereGeometry(.048,8,6).scale(1,2,1).translate(0,-.339,0),new T.MeshBasicMaterial({color:new T.Color(2.7,1.9,.61),fog:false}),n)
 const hoop=new T.InstancedMesh(new T.TorusGeometry(.216,.014,5,24).rotateX(Math.PI/2).translate(0,-.406,0),new T.MeshBasicMaterial({color:0x97472a}),n)
 const group=new T.Group()
 for(const part of [mesh,flame,hoop]){part.frustumCulled=false;group.add(part)}
 hoop.instanceMatrix=flame.instanceMatrix=mesh.instanceMatrix
 scene.add(group);group.visible=false
 let from=null
 const data=Array.from({length:n},(_,i)=>{
  let x,z
  do{x=rand()*94-47;z=rand()*72-36}while(buildings.some(([X,Z,w,d])=>Math.abs(X-x)<w/2+2&&Math.abs(Z-z)<d/2+2))
  mesh.setColorAt(i,new T.Color(2.08+rand()*.62,1.33+rand()*.85,1.06+rand()*.5))
  return [x,z,rand()*12,.62+.62*rand(),rand()*5]
 })
 const o=new T.Object3D()
 return {start(t){from=t},stop(){from=null;group.visible=false},update(t){
  if(from==null)return
  group.visible=true
  data.forEach(([x,z,delay,v,k],i)=>{
   const age=Math.max(0,t-from-delay)
   o.position.set(x+age*.32+Math.sin(age*.38+k),ground(x,z)+.52+v*age,z+Math.sin(age*.26+k)*1.4-age*.23)
   o.rotation.set(.12*Math.cos(k+age*.4),age*.14+k,.14*Math.cos(t*.6+k))
   o.scale.setScalar(clamp(age)*(.77+k*.085)*clamp((92-age)/12));o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
  });mesh.instanceMatrix.needsUpdate=true;if(t-from>105){group.visible=false;from=null}
 }}
}
