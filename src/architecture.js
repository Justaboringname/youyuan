// A small joinery and masonry vocabulary. Everything is measured in metres.
// Face data is sorted into neighbourhoods so the frustum can discard entire
// courtyards together. No glTF, bitmap, or external font is needed.
import * as T from 'three'
import {zig, walls, ground, random} from './plan.js'

const {sin,cos,PI,abs,min,max,sqrt,hypot,round,ceil}=Math
const tau=PI*2, both=[-1,1]
const tint=(c,v=1)=>c.clone().multiplyScalar(v)
const color=x=>new T.Color(x)
const [wood,beam,woodDark,vermilion,bronze,gold,stone,dove,slate,grey,ink,tile,snow,cream,jade]=[
  0x804231,0x512b23,0x291818,0x953e25,0xb2824e,0xeac279,0xb0ada1,0x939595,
  0x4a5359,0x798082,0x252932,0x414750,0xebe9da,0xf5e3ba,0x41615e
].map(color)
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const sub=(a,b)=>add(a,b,-1)
const lerp=(a,b,k)=>add(a,sub(b,a),k)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=hypot(...a)||1;return a.map(t=>t/l)}
const lift=(a,y)=>add(a,[0,y,0])

function weather() {
  // Tileable coarse limewash, aggregate and joints in wood and stone.
  const w=512, bytes=new Uint8Array(w*w*4), rng=random(283)
  const N=[4,9,18,47,96,192].map(n=>{
    const a=Array.from({length:n*n},()=>rng()-.5)
    return (u,v)=>{
      u*=n;v*=n
      const x=u|0,y=v|0,s=u-x,t=v-y,i=(x+1)%n,j=(y+1)%n
      return (a[x+y*n]*(1-s)+a[i+y*n]*s)*(1-t)+(a[x+j*n]*(1-s)+a[i+j*n]*s)*t
    }
  })
  for(let i=0;i<w*w;i++){
    const x=(i%w)/w,y=(i/w|0)/w
    const n=N[0](x,y)*.3+N[1](x,y)*.25+N[2](x,y)*.2+N[3](x,y)*.14+N[4](x,y)*.12+N[5](x,y)*.12
    let v=236+n*96+(rng()-.45)*19
    if(n<-.18)v-=28
    if(rng()<.025)v-=rng()*47
    bytes.fill(min(255,v),4*i,4*i+3);bytes[i*4+3]=255
  }
  const tex=new T.DataTexture(bytes,w,w)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true
  tex.anisotropy=4;tex.needsUpdate=true
  return tex
}

export function buildArchitecture(ctx) {
 const rng=random(13579)
 const sections=new Map()
 const body=new T.MeshLambertMaterial({map:weather(),vertexColors:true,side:T.DoubleSide})
 const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const lanternPane=new T.Color(1.82,.60,.16)
 let ox=0,oz=0,C=1,S=0,batch,lit
 function place(x,z,angle=0,bin=null) {
   ox=x;oz=z;C=cos(angle);S=sin(angle)
   const key=bin??[round(x/14),round(z/14)].join()
   if(!sections.has(key))sections.set(key,[{},{}].map(()=>({p:[],n:[],c:[],t:[],i:[]})))
   ;[batch,lit]=sections.get(key)
 }
 function pos(x,y,z) {return [ox+x*C+z*S,y,oz+z*C-x*S]}
 function collider(x,z,w,d,a,b,walk=false) {
   const [X,,Z]=pos(x,0,z),W=abs(C*w)+abs(S*d),D=abs(C*d)+abs(S*w)
   if(walk)ctx.deck(X,Z,W,D,b)
   else ctx.block(X,Z,W,D,a,b)
 }
 function lamp(i,x,y,z,s=1,k='hang') {ctx.lamp(i,...pos(x,y,z),s,k)}
 function face(a,b,c,d,col,glow=false) {
   const mesh=glow?lit:batch, j=mesh.p.length/3
   const u=sub(b,a), v=sub(d||c,a), n=unit(cross(u,v))
   const f=abs(n[0])>.68?2:0,g=abs(n[1])>.68?2:1
   const nx=n[0]*C+n[2]*S, nz=n[2]*C-n[0]*S
   const grain=!glow&&col.r>col.g*2.11
   const h=abs(u[f])+abs(v[f])>abs(u[g])+abs(v[g])
   const sx=grain?(h?.25:3.3):.39, sy=grain?(h?3.3:.25):.39
   for(const p of d?[a,b,c,d]:[a,b,c]) {
     const [x,y,z]=p
     mesh.p.push(ox+x*C+z*S,y,oz+z*C-x*S)
     mesh.n.push(nx,n[1],nz)
     mesh.c.push(col.r,col.g,col.b)
     mesh.t.push(sx*p[f],sy*p[g])
   }
   mesh.i.push(j,j+1,j+2)
   if(d)mesh.i.push(j,j+2,j+3)
 }
 function box(x,y,z,w,h,d,col,glow=false) {
   const u=w/2,v=h/2,j=d/2
   const a=[x-u,y-v,z+j],b=[x+u,y-v,z+j],c=[x+u,y+v,z+j],e=[x-u,y+v,z+j]
   const f=[x-u,y-v,z-j],g=[x+u,y-v,z-j],k=[x+u,y+v,z-j],l=[x-u,y+v,z-j]
   face(a,b,c,e,col,glow);face(g,f,l,k,col,glow)
   face(b,g,k,c,col,glow);face(f,a,e,l,col,glow)
   face(e,c,k,l,col,glow);face(f,g,b,a,col,glow)
 }
 // The first and last segment of a run often end inside joinery. Leave
 // these hidden faces out instead of generating a separate capped cylinder.
 function rod(a,b,r,col,n=4,r2=r,caps=false) {
   const axis=unit(sub(b,a)),side=unit(cross(axis,abs(axis[1])>.999?[0,0,1]:[0,1,0]))
   const up=cross(axis,side)
   let v,w
   for(let k=0;k<=n;k++){
     const t=(k+(n===4?.5:0))*tau/n
     const d=add([0,0,0],side,cos(t))
     const d2=add(d,up,sin(t))
     const p=add(a,d2,r),q=add(b,d2,r2)
     if(k) {
       face(v,p,q,w,col)
       if(caps){face(a,p,v,null,col);face(b,w,q,null,col)}
     }
     v=p;w=q
   }
 }
 function line(a,b,width,col) {rod(a,b,width*.707107,col)}
 function post(x,z,y,h,r,col,n=8,rTop=r,caps=true){
   rod([x,y,z],[x,y+h,z],r,col,n,rTop,caps)
 }
 function sign(str,x,y,z,w,h,back=false,brick=false) {
   const normal=back?-1:1
   box(x,y,z,w+.15,h+.14,.105,brick?dove:woodDark)
   box(x,y,z+.058*normal,w+.055,h+.055,.027,brick?slate:bronze)
   if(typeof document==='undefined')return
   const c=document.createElement('canvas')
   c.width=768;c.height=round(c.width*h/w)
   const pen=c.getContext('2d')
   pen.fillStyle=brick?'#f0e8d3':'#281e1b';pen.fillRect(0,0,c.width,c.height)
   pen.strokeStyle=brick?'#494c50':'#b69258';pen.lineWidth=4
   pen.strokeRect(9,9,c.width-18,c.height-18)
   pen.textAlign='center';pen.textBaseline='middle'
   pen.font='600 '+round(min(c.width/(str.length+.6),c.height*.8))+'px "Kaiti SC","STKaiti","Songti SC",serif'
   pen.fillStyle=brick?'#393531':'#f7d191'
   for(let i=0;i<str.length;i++)pen.fillText(str[i],c.width*(1-(i+.8)/(str.length+.6)),c.height*.54)
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
   const plaque=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:tex}))
   plaque.position.set(...pos(x,y,z+.076*normal))
   plaque.rotation.y=Math.atan2(S,C)+(back?PI:0);plaque.receiveShadow=true;ctx.scene.add(plaque)
 }
 // A band of masonry with possibly non-parallel, rising upper and lower edges.
 function strip(p,q,r,s,depth,col,center=0) {
   const v=([x,y],a)=>[x,y,center+a*depth]
   const A=v(p,.5),B=v(q,.5),D=v(r,.5),E=v(s,.5),F=v(p,-.5),G=v(q,-.5),J=v(r,-.5),K=v(s,-.5)
   face(A,B,D,E,col);face(G,F,K,J,col)
   face(A,F,G,B,col);face(D,J,K,E,col)
 }
 function cirFrame(x,y,r,thick,depth,n,col,oct=false){
   let a,b
   for(let i=0;i<=n;i++){
     const u=(i/n+(oct?1/16:0))*tau
     const p=[x+cos(u)*r,y+sin(u)*r],q=[x+cos(u)*(r+thick),y+sin(u)*(r+thick)]
     if(i)strip(a,p,q,b,depth,tint(col,i%2?.99:1.06))
     a=p;b=q
   }
 }
 function tracery(x,y,r,pattern,depth) {
   const bar=(x1,y1,x2,y2,w=.047)=>line([x+x1*r,y+y1*r,0],[x+x2*r,y+y2*r,0],w,slate)
   const point=(t,r=1)=>[cos(t)*r,sin(t)*r]
   const petal=pattern===0?8:pattern===2?6:4
   const ring=(rad,n,width)=>cirFrame(x,y,r*rad,width,depth,n,slate,n===8)
   if(pattern===1||pattern===3) {
     // Interlocked square and diamond fret, clipped to the stone surround.
     for(let k=-3;k<=3;k++) {
       const a=k*.266,b=sqrt(1-a*a)
       if(pattern===1){
         bar(a,-b,a,b);bar(-b,a,b,a)
         if(abs(k)<=1)for(let j=-1;j<=1;j++) {
           if((j+k)%2===0)continue
           const u=j*.266
           for(const s of both)for(const t of both)
             bar(a,u+t*.13,a+s*.13,u,.034)
         }
       }else{
         const m=a*.7071,h=b*.7071
         bar(m-h,m+h,m+h,m-h)
         bar(m-h,-m-h,m+h,-m+h)
       }
     }
     return
   }
   ring(.17,36,.049);ring(.81,72,.045)
   for(let i=0;i<petal;i++){
     const a=i*tau/petal,b=(i+.5)*tau/petal,c=(i+1)*tau/petal
     bar(...point(a,.17),...point(a,.48));bar(...point(a,.48),...point(b,.81))
     bar(...point(c,.48),...point(b,.81));bar(...point(a,.81),...point(a,1.02))
     bar(...point(b,.81),...point(b,1.02))
     if(pattern===2)bar(...point(a,.48),...point(c,.48))
     else bar(...point(a,.48),...point(a,.81))
   }
 }
 function roundOpening(x,y,r,half,base,top,pattern=-1,depth=.42) {
   const gate=pattern===-1,oct=pattern===1||pattern===3,n=gate?144:oct?32:80
   const thick=gate?.218:.132
   let a,b
   for(let i=0;i<=n;i++){
     const t=i*tau/n,h=cos(t),v=sin(t)
     const m=oct?cos(PI/8)/cos((t+PI/8)%(PI/4)-PI/8):1
     const p=[x+r*m*h,y+r*m*v]
     const q=[x+h/max(abs(h),abs(v))*half,y+v/max(abs(h),abs(v))*(v>0?top-y:y-base)]
     if(i)strip(a,p,q,b,depth,snow)
     a=p;b=q
   }
   cirFrame(x,y,r,thick,depth+.132,oct?8:n,gate?slate:grey,oct)
   cirFrame(x,y,r-.03,gate?.078:.055,depth+.19,oct?8:n,ink,oct)
   cirFrame(x,y,r+thick-.018,gate?.082:.045,depth+.115,oct?8:n,dove,oct)
   if(gate){
     for(let k=0;k<44;k++){
       const t=k*tau/44
       for(const s of both)line([x+cos(t)*(r+.05),y+sin(t)*(r+.05),s*(depth+.132)/2],[x+cos(t)*(r+thick-.016),y+sin(t)*(r+thick-.016),s*(depth+.132)/2],.011,ink)
     }
   }else tracery(x,y,r,pattern,.125)
 }
 function bottle(x,height) {
   let prev
   const path=[[.3,.85],[.57,.85],[.71,.72],[.83,.827],[.984,.932],[1.1,.99],[1.26,1.056],[1.394,1.086],[1.55,1.1],[1.752,1.097],[1.91,1.065],[2,1.04],[2.131,.971],[2.246,.895],[2.34,.81],[2.458,.687],[2.575,.58],[2.68,.52],[2.84,.494],[3.04,.52],[3.171,.598],[3.25,.7]]
   for(const s of both) {
     prev=null
     for(const [v,w] of path){
       const p=[x+s*w,v],q=[x+s*1.46,v]
       if(prev) {
         strip(prev[0],p,q,prev[1],.42,snow)
         strip([prev[0][0]-.006*s,prev[0][1]],[p[0]-.006*s,v],[p[0]+.142*s,v],[prev[0][0]+.142*s,prev[0][1]],.552,slate)
       }
       prev=[p,q]
     }
   }
   box(x,(3.25+height)/2,0,2.92,height-3.25,.42,snow)
   box(x,3.32,0,1.76,.14,.56,slate)
   box(x,3.425,0,1.98,.07,.66,dove)
 }
 function coping(x0,x1,fn,detailed=false) {
   const n=ceil((x1-x0)/(detailed?.28:2.5))
   let a,b
   for(let i=0;i<=n;i++) {
     const x=x0+(x1-x0)*i/n, y=fn(x)
     if(i){
       strip([a,b-.04],[x,y-.04],[x,y+.093],[a,b+.093],.60,dove)
       strip([a,b+.09],[x,y+.09],[x,y+.176],[a,b+.176],.79,slate)
       for(const s of both){
         face([a,b+.177,s*.485],[x,y+.177,s*.485],[x,y+.383,0],[a,b+.383,0],tint(tile,i%2?.93:1))
         if(detailed){
           line([x,y+.392,0],[x,y+.182,s*.50],.081,grey)
           rod([x,y+.183,s*.48],[x,y+.183,s*.516],.057,slate,6,.057,true)
         }
       }
       strip([a,b+.35],[x,y+.35],[x,y+.47],[a,b+.47],.19,ink)
     }
     a=x;b=y
   }
 }
 function bare(a,b,height,z=0,depth=.42,base=.23,col=snow) {
   box((a+b)*.5,(base+height)/2,z,b-a,height-base,depth,col)
   collider((a+b)*.5,z,b-a,depth,base,height+.36)
 }
 function skirt(a,b,y=.38) {
   box(.5*(a+b),y+.168,0,b-a,.41,.471,slate)
   box(.5*(a+b),y+.406,0,b-a,.082,.535,dove)
   box(.5*(a+b),y+.458,0,b-a,.04,.502,grey)
 }
 function enclosure(length,height,holes=[],cloud=null){
   let left=-length/2
   for(const [x,type] of holes) {
     const half=type===-1?2.24:type===-2?1.46:1.19
     if(left<x-half){bare(left,x-half,height);skirt(left,x-half)}
     if(type===-2){
       bottle(x,height);collider(x,0,half*2,.42,3.19,height+.41)
       for(const s of both)collider(x+s*1.22,0,.49,.42,.3,3.25)
     } else if(type===-1) {
       roundOpening(x,2.08,1.77,half,.06,height)
       for(let i=0;i<10;i++){
         const yy=.19+i*.36
         const w=sqrt(max(.02,1.77**2-(yy+.18-2.08)**2))
         for(const s of both)collider(x+s*(w+half)*.5,0,half-w,.54,yy,yy+.36)
       }
       collider(x,0,half*2,.45,3.79,4.96)
     } else {
       roundOpening(x,2.03,.899,half,.23,height,type)
       skirt(x-half,x+half)
       collider(x,0,half*2,.42,.23,height+.43)
     }
     left=x+half
   }
   if(left<length*.5){bare(left,length*.5,height);skirt(left,length*.5)}
   if(cloud){
     for(let k=0;k<128;k++){
       const a=(k/128-.5)*length,b=((k+1)/128-.5)*length
       strip([a,height-.001],[b,height-.001],[b,cloud(b)],[a,cloud(a)],.42,snow)
     }
   }
   coping(-length*.5,length*.5,cloud||(()=>height),!!(holes.length||cloud))
 }
 function stoneLamp(i,x,z,h=.38,k=1,solid=true) {
   const at=(y,r,u,c,n=4,r2=r)=>post(x,z,h+y*k,u*k,r*k,c,n,r2*k)
   at(-.04,.424,.16,dove);at(.12,.33,.135,grey,4,.195)
   at(.241,.205,.063,dove,8,.185);at(.255,.185,.389,stone,8,.15);at(.528,.179,.061,dove,8,.166);at(.61,.172,.124,grey,8,.347)
   at(.728,.411,.093,dove);at(.821,.34,.053,slate)
   at(.856,.319,.035,grey);at(1.164,.326,.05,grey)
   for(const t of both)for(const s of both)
     box(x+.157*k*s,h+1.035*k,z+.157*k*t,.053*k,.40*k,.053*k,slate)
   at(1.215,.351,.042,ink);at(1.258,.49,.061,grey)
   at(1.236,.422,.026,dove)
   at(1.319,.49,.12,slate,4,.218);at(1.439,.218,.116,slate,4,.09)
   at(1.555,.08,.073,grey,8,.103);at(1.628,.103,.116,dove,8,.004)
   lamp(i,x,h+1.04*k,z,k,'stone')
   if(solid)collider(x,z,.48*k,.48*k,h,h+1.64*k)
 }
 walls.forEach(([x1,z1,x2,z2],i)=>{
   place((x1+x2)/2,(z1+z2)/2,x2===x1?PI/2:0)
   const w=hypot(x2-x1,z2-z1)
   if(i===4){
     enclosure(w,4.195,[[-12.1,2],[-8.6,1],[-4.58,0],[0,-1],[4.58,2],[8.6,3],[12.1,0]],x=>
       4.218+.91*Math.exp(-.068*x*x)+.18*(1-cos(.85*x))+.42*Math.exp(-.2*(abs(x)-15)**2))
     sign('別有洞天',0,4.50,.254,1.58,.465,false,true)
     sign('月滿庭',0,4.50,-.254,1.46,.465,true,true)
     for(const s of both) {
       stoneLamp(1,s*2.21,2.02,.38,.94)
       stoneLamp(1,s*2.32,-2.27,.38,.91)
       for(const u of both) {
         box(s*2.45,4.37,u*.43,.145,.15,.72,beam)
         post(s*2.45,u*.70,3.57,.82,.019,bronze,6)
         lamp(1,s*2.45,3.207,u*.70,.88)
       }
     }
   } else if(i===5||i===6)enclosure(w,3.78,[[-5.3,0],[-1.7,-2],[3.9,2]])
   else if(i===10) enclosure(w,3.79,[[-6,1],[0,-2],[6,3]])
   else if(i===8) enclosure(w,3.79,[[0,-2]])
   else if(i===2) {
     for(let k=-46;k<46;k+=2){
       const h=ground(-56,-k-1)
       bare(k,k+2,h+3.3,0,.42,.19);coping(k,k+2,()=>h+3.3)
     }
   } else enclosure(w,3.71)
 })
 place(0,0)
 for(const [idx,x,z,scale] of [[10,-11.4,-28,1],[10,-8.65,-37,.9],[10,-11.1,-33,.61],[11,-41.6,-30.4,1],[11,-38.3,-38,.83],[11,-31,-35,.85],[12,-43,-20,.81],[12,-47,-10,1],[8,39,-30,.9],[8,45,-30,.79],[9,3,-24,.85],[9,17,-24,.85],[9,0,-29,.84],[2,-24,21,.84],[2,-14,21,.91],[2,-9.1,23,.66],[6,32,-.7,.92],[6,31,-9,.84],[7,38,-5,.83],[3,7.5,18,.77],[3,11.4,18,.77],[1,-2.5,23,.63],[1,2.5,23,.63],[13,-36.9,13,.86],[13,-34.1,-3,.89]]) {
   place(x,z)
   stoneLamp(idx,0,0,ground(x,z),scale)
 }
 // Swept eaves. On a rectangular hall the two hip planes stop at the
 // gable wall. The front and rear planes run on to a long, raised ridge.
 function roof(w,d,y,h,peak=0,simple=false,small=false) {
   const n=peak||4, ridge=peak?0:w*.5-min(d*.227,w*.24)
   const end=peak?1:.53
   const tip=(peak?.29:.21)*min(3.55,h)+.11
   const slices=simple?4:6
   function corner(i){
     if(peak)return [sin((i-.5)*tau/n)*w/2,0,cos((i-.5)*tau/n)*w/2]
     return [[-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2]][i%n]
   }
   for(let i=0;i<n;i++){
     const A=corner(i),B=corner(i+1),span=hypot(...sub(B,A))
     const a=peak?0:Math.sign(A[0])*ridge,b=peak?0:Math.sign(B[0])*ridge
     const hip=!peak&&(i%2)
     function at(u,t) {
       const p=lerp(A,B,u),f=min(1,t/end)
       const r=(2*u-1)**4*(1-f)**2
       const xx=peak?p[0]*(1-t):p[0]*(1-f)+(a*(1-u)+b*u)*f
       return [xx*(1+.057*r),y+h*(.24*t+.76*t*t)+r*tip,p[2]*(1-t)*(1+.057*r)]
     }
     const rows=hip?ceil(slices*end):slices
     const getV=j=>peak?j/rows:j<=ceil(slices*end)?j/ceil(slices*end)*end:end+(1-end)*(j-ceil(slices*end))/(slices-ceil(slices*end))
     const bays=simple?max(10,round(span*.89)):ceil(span/(small?.356:.242))
     const edge=small?.125:.175
     for(let k=0;k<bays;k++) {
       const u=k/bays,v=(k+1)/bays,da=at(u,0),db=at(v,0)
       const base=tint(tile,.76+rng()*.46)
       for(let j=0;j<rows;j++) {
         const t=getV(j),q=getV(j+1)
         const a=at(u,t),b=at(v,t),c=at(v,q),d=at(u,q)
         face(a,b,c,d,base)
         if(!simple){
           const hi=lift(a,.057),lo=lift(d,.046)
           face(a,hi,lo,d,grey)
           face(hi,lerp(a,b,.27),lerp(d,c,.27),lo,tint(slate,1.27))
         }
       }
       face(da,lift(da,-edge),lift(db,-edge),db,ink)
       face(lift(da,-edge),lift(da,-edge*1.37),lift(db,-edge*1.37),lift(db,-edge),beam)
       if(!simple) {
         const vec=unit([da[0]-at(u,.03)[0],0,da[2]-at(u,.03)[2]])
         const outer=add(lift(da,.012),vec,.045)
         rod(add(outer,vec,-.077),outer,.055,dove,6,.055,true)
         if(!small) {
           const mid=lerp(da,db,.562)
           face(add(mid,vec,.012),add(lift(lerp(da,db,.312),-.047),vec,.012),add(lift(mid,-.148),vec,.012),add(lift(lerp(da,db,.823),-.047),vec,.012),slate)
         }
       }
       face(lift(da,-edge*1.37),lift(db,-edge*1.37),lift(at(v,.452),-.292),lift(at(u,.452),-.292),woodDark)
       if(!simple&&k%2===0)line(lift(da,-edge*1.47),lift(at(u,.46),-.32),.083,wood)
     }
     // Raised corner ridges and the returned tips of the flying eaves.
     let last
     for(let j=0;j<=rows;j++){
       const t=getV(j)
       if(t>end+.001)break
       const p=lift(at(0,t),.063)
       if(j)line(last,p,small?.17:.225,slate)
       last=p
     }
     const p=lift(at(0,0),.065),v=unit([p[0],0,p[2]])
     const t=add(lift(p,.205),v,.25)
     const k=add(lift(t,.345),v,.215)
     rod(p,t,.157,slate,4,.128);rod(t,k,.128,slate,4,.026,true)
     if(!simple){
       const u=add(lift(p,.055),v,-.25)
       rod(u,add(lift(u,.302),v,.1),.109,grey,4,.047,true)
       rod(add(lift(p,-.163),v,-.493),lift(t,-.117),.125,wood,4,.043,true)
     }
     if(hip){
       const p=at(0,end),q=at(1,end),k=[a,y+h,0],offset=i===1?-.052:.052
       face([a+offset,p[1]-.094,p[2]],[a+offset,q[1]-.094,q[2]],[a+offset,k[1],0],null,snow)
       line(lift(p,-.112),lift(q,-.112),.219,wood)
       for(const s of [p,q]){
         line(lift(s,.039),k,.20,slate)
         line(lift(s,-.165),lift(k,-.177),.117,wood)
       }
       line([a,p[1]-.135,0],k,.145,beam)
     }
   }
   if(peak) {
     const k=simple?.69:1
     post(0,0,y+h-.16,.28,.42*k,slate,8,.275*k)
     post(0,0,y+h+.12,.174,.247*k,grey,8,.16*k)
     post(0,0,y+h+.293,.238,.171*k,bronze,8,.265*k)
     post(0,0,y+h+.53,.337,.265*k,bronze,8,.025)
     post(0,0,y+h+.862,.229,.056,bronze,8,.004)
   }else{
     box(0,y+h+.108,0,ridge*2+.12,.285,.278,slate)
     box(0,y+h+.274,0,ridge*2+.26,.082,.35,grey)
     for(const s of both){
       const a=[ridge*s,y+h+.19,0],b=[s*(ridge+.34),y+h+.335,0],c=[s*(ridge+.54),y+h+.684,0]
       rod(a,b,.231,slate,4,.151);rod(b,c,.156,slate,4,.025,true)
     }
   }
 }
 function pillar(x,z,y,h,r=.166,details=true) {
   post(x,z,y,.133,r*1.76,dove,4)
   post(x,z,y+.132,.125,r*1.35,stone,10,r*1.53)
   post(x,z,y+.255,.113,r*1.53,grey,10,r*1.18)
   post(x,z,y+.364,h-.32,r,wood,12,r*.85,false)
   post(x,z,y+.359,.083,r*1.1,ink,12)
   post(x,z,y+h-.38,.175,r*1.09,woodDark,10)
   if(details){
     for(const yy of [y+.421,y+.47,y+h-.375,y+h-.295]){
       post(x,z,yy,.019,r*1.115,bronze,12,r*1.115,false)
     }
     for(const [dy,w,u] of [[.294,.43,.152],[.167,.735,.141],[.086,1.124,.106]]) {
       box(x,y+h-dy,z,w,u,.239,dy>.2?woodDark:wood)
       box(x,y+h-dy+.056,z,.211,u,w,dy>.2?woodDark:beam)
     }
     for(const s of both)for(const t of [0,1])
       line([x,y+h-.659,z],[x+.73*s*t,y+h-.109,z+.73*s*(1-t)],.132,beam)
   }else{
     box(x,y+h-.117,z,.685,.213,.282,beam)
   }
   collider(x,z,r*2,r*2,y,y+h)
 }
 function sill(a,b,type=0) {
   const q=type===1?stone:beam,p=type===1?grey:wood,c=type===1?dove:bronze
   const dist=hypot(...sub(a,b))
   const m=max(1,round(dist/.61))
   line(lift(a,.22),lift(b,.22),.136,p)
   line(lift(a,.762),lift(b,.762),.124,q)
   line(lift(a,.67),lift(b,.67),.096,p)
   for(let i=0;i<=m;i++){
     const u=lerp(a,b,i/m)
     line(lift(u,.029),lift(u,.85),.108,q)
     if(i<m){
       const v=lerp(a,b,(i+1)/m)
       for(const s of [0,1]) {
         const p=lerp(u,v,s?.84:.16),r=lerp(u,v,s?.16:.84)
         line(lift(p,.22),lift(p,.67),.053,c)
         line(lift(p,s?.34:.56),lift(r,s?.34:.56),.051,q)
       }
     }
   }
 }
 function lattice(x,z,y,w,h,front=1,detailed=true,lit=.09) {
   // Thick ice-ray sash with low, inset relief panels.
   const n=max(2,round(w/.83)),u=w/n
   box(x,y+.38,z,w,.76,.151,beam)
   box(x,y+.781,z,w+.034,.098,.248,wood)
   box(x,y+h-.114,z,w,.198,.157,wood)
   for(let i=0;i<=n;i++){
     const a=x-w/2+i*u
     box(a,y+h/2,z,.097,h,.15,woodDark)
     if(i===n)break
     const lo=y+.846,hi=y+h-.188,t=hi-lo
     if(lit>0)box(a+u/2,(lo+hi)/2,z-.053*front,u,t,.022,tint(lanternPane,lit*(.72+rng()*.37)),true)
     box(a+u/2,y+.379,z,u*.727,.472,.17,woodDark)
     box(a+u/2,y+.379,z,u*.599,.393,.18,wood)
     if(lit===0){
       lotus(a+u/2,y+.379,z+.092,.159,true)
       for(const sign of both){
         box(a+u/2,y+.379+.214*sign,z+.091,u*.63,.014,.008,bronze)
         box(a+u/2+sign*u*.317,y+.379,z+.091,.014,.43,.008,bronze)
       }
       for(const s of [0,1]) {
         box(a+u*(.5+.39*(s?1:-1)),(lo+hi)*.5,z+.049,.018,t,.018,bronze)
         box(a+u/2,lo+t*(s?.948:.052),z+.049,u,.034,.021,bronze)
       }
     }
     if(detailed){
       for(const s of [1/3,2/3])box(a+s*u,(lo+hi)/2,z,.035,t,.082,beam)
       for(const s of [.14,.27,.73,.86])box(a+u/2,lo+t*s,z,u,.04,.092,beam)
       for(const s of both)for(const t1 of both){
         line([a+u/2,lo+t*(.5+s*.224),z+front*.043],[a+u*(.5+t1*.409),lo+t*.5,z+front*.043],.04,wood)
       }
     }else {
       box(a+u*.5,(lo+hi)/2,z,.051,t,.085,wood)
       for(const s of [.23,.77])box(a+u/2,lo+t*s,z,u,.041,.084,wood)
     }
   }
   collider(x,z,w,.188,y,y+h)
 }
 function lintel(a,b,fine=false){
   line(a,b,.236,beam);line(lift(a,.147),lift(b,.147),.13,wood)
   line(lift(a,-.139),lift(b,-.139),.071,bronze)
   if(!fine)return
   line(lift(a,-.57),lift(b,-.57),.091,beam)
   line(lift(a,-.623),lift(b,-.623),.027,bronze)
   line(lift(a,.249),lift(b,.249),.042,bronze)
   const m=max(2,round(hypot(...sub(a,b))/.47))
   for(let i=0;i<m;i++) {
     const u=lerp(a,b,i/m),v=lerp(a,b,(i+1)/m),p=lerp(u,v,.5)
     line(lift(u,-.163),lift(u,-.56),.053,wood)
     line(lift(p,-.41),lift(p,-.301),.073,bronze)
     for(const h of [.191,.522]){
       line(lift(u,-.353),lift(p,-h),.04,wood)
       line(lift(v,-.353),lift(p,-h),.04,wood)
     }
   }
 }
 function hang(i,x,y,z,anchor,k=1) {
   post(x,z,y+.345*k,max(.02,anchor-y-.345*k),.016,bronze,5,.016,false)
   lamp(i,x,y,z,k)
 }
 function deck(w,d,h,base=.14,plain=false) {
   if(base<0){
     box(0,h-.316,0,w-.21,.219,d-.21,woodDark)
     for(let j=-2;j<=2;j++){
       const x=j*(w-.924)*.25
       box(x,h-.426,0,.249,.164,d-.318,beam)
       for(const k of both)post(x,(d/2-.382)*k,base,h-base-.432,.213,grey,8)
     }
   }else box(0,(h+base)/2-.087,0,w-.214,h-base-.169,d-.214,slate)
   box(0,h-.175,0,w+.034,.105,d+.034,dove)
   box(0,h-.092,0,w,.113,d,slate)
   if(plain){
     const n=ceil(w/.938),m=ceil(d/.503)
     for(let j=0;j<m;j++)for(let i=0;i<n+j%2;i++){
       const a=max(0,i-(j%2)*.5),b=min(n,i+1-(j%2)*.5)
       box(w*((a+b)*.5/n-.5),h-.033,d*((j+.5)/m-.5),w*(b-a)/n-.013,.066,d/m-.013,tint(grey,.805+.29*rng()))
     }
   }else {
     const n=ceil(w/.339)
     for(let i=0;i<n;i++)box(w*((i+.5)/n-.5),h-.035,0,w/n-.011,.07,d,tint(wood,.65+.493*rng()))
   }
   collider(0,0,w,d,.1,h,true)
 }
 // A lotus roundel, built as an inlay. This is also used at a much
 // smaller scale on the carved panels at the bottom of the folding doors.
 function lotus(x,y,z,r,vertical=false,plain=false) {
   const axis=(rr,t,h=0)=>vertical?[x+rr*r*cos(t),y+rr*r*sin(t),z+h*r]:[x+rr*r*cos(t),y+h*r,z+rr*r*sin(t)]
   const centre=axis(0,0)
   const palette=vertical?[beam,woodDark,bronze,wood,gold]:[slate,ink,stone,dove,cream]
   const n=vertical?24:72
   for(let j=0;j<n;j++){
     const a=j*tau/n,b=(j+1)*tau/n
     face(centre,axis(1,a),axis(1,b),null,palette[0])
     for(const [d,u,c] of [[1,.972,2],[.94,.885,3],[.815,.801,2],[.196,.149,1],[.147,.128,4]]){
       face(axis(d,a,.002),axis(d,b,.002),axis(u,b,.002),axis(u,a,.002),palette[c])
     }
     if(!vertical && !plain){
       face(axis(.96,a,.003),axis(.96,b,.003),axis(.907,b,.003),axis(.907,a,.003),j%2?palette[0]:palette[3])
       face(axis(.825,a,.003),axis(.861,(a+b)/2,.003),axis(.825,b,.003),null,palette[2])
     }
   }
   for(let k=0;k<8;k++) {
     const t=k*PI/4
     for(const s of both) {
       const c=axis(.209,t,.004),p=axis(.444,t+s*.316,.004),q=axis(.626,t+.23*s,.004)
       const u=axis(.774,t,.004),v=axis(.465,t,.004)
       face(c,p,q,v,palette[s===1?3:2]);face(v,q,u,null,palette[s===1?3:2])
       if(!vertical)face(axis(.343,t,.006),axis(.483,t+.09*s,.006),axis(.686,t,.006),null,palette[0])
     }
     const a=t+PI/8
     face(axis(.512,a,.003),axis(.72,a+.121,.003),axis(.763,a,.003),axis(.72,a-.121,.003),palette[3])
   }
 }
 function border(x,z,h,w,length,horizontal=false) {
   const strip=(s,t,ws,wt,c)=>box(x+(horizontal?t:s),h+.006,z+(horizontal?s:t),horizontal?wt:ws,.009,horizontal?ws:wt,c)
   strip(0,0,w,length,slate)
   for(const s of both) {
     const a=w*.409*s
     box(x+(horizontal?0:a),h+.012,z+(horizontal?a:0),horizontal?length:.017,.006,horizontal?.017:length,stone)
   }
   const n=round(length/.338)
   for(let j=0;j<n;j++){
     const t=((j+.5)/n-.5)*length
     const p=(s,a,y)=>[x+(horizontal?a+t:s),h+y,z+(horizontal?s:t+a)]
     const oct=(r,y,c)=>{
       let last
       for(let k=0;k<=8;k++){
         const s=sin(k*PI/4)*r*(k%2?.667:1),b=cos(k*PI/4)*r*(k%2?.667:1)
         const q=p(s,b,y)
         if(k)face(p(0,0,y),last,q,null,c)
         last=q
       }
     }
     oct(.342*w,.012,dove);oct(.198*w,.014,slate);oct(.074*w,.016,stone)
   }
 }
 // A narrow ink landscape in the study, drawn at load on a paper roll.
 // The washes intentionally overlap so distant ridges remain translucent.
 function scroll(x,y,z,w,h,seed) {
   if(typeof document==='undefined')return
   const paper=document.createElement('canvas'),r=random(seed)
   paper.width=384;paper.height=864
   const c=paper.getContext('2d')
   c.fillStyle='#b99b68';c.fillRect(0,0,384,864)
   c.fillStyle='#554734';c.fillRect(16,62,352,740)
   c.fillStyle='#e0d7b9';c.fillRect(20,66,344,732)
   c.save();c.beginPath();c.rect(20,66,344,732);c.clip()
   c.fillStyle='#aa583a99';c.beginPath();c.arc(236,213,43,0,tau);c.fill()
   for(let k=0;k<8;k++){
     const y=324+k*56,f=r()*20
     const g=c.createLinearGradient(0,y-145,0,y+84)
     g.addColorStop(0,'rgba(29,47,46,'+(.32+k*.085)+')')
     g.addColorStop(.97,'rgba(33,48,42,0)')
     c.fillStyle=g;c.beginPath();c.moveTo(0,y+105)
     for(let x=0;x<=390;x+=3){
       const d=sin(x*.023+f)*39+sin(x*.055-f)*13+sin(f+x*.009)*48
       c.lineTo(x,y+d+r()*11-41)
     }
     c.lineTo(390,y+105);c.fill()
   }
   c.lineCap='round';c.strokeStyle='#243432c9'
   for(let k=0;k<3;k++){
     const u=r()*.4-.2,a=49+k*54
     const b=r()*120+297
     c.lineWidth=6
     for(let j=0;j<6;j++){
       const t=810-(810-b)*j/6,x=a+u*(810-t)
       c.beginPath();c.moveTo(x,t);c.lineTo(x+u*(810-b)/6,t-(810-b)/6+3);c.stroke()
       if(j<2)continue
       for(let l=0;l<10;l++){
         c.fillStyle='rgba(17,31,29,'+(.39+r()*.44)+')'
         c.save();c.translate(x,t);c.rotate((r()-.5)*3.46);c.beginPath()
         c.ellipse(r()*16,31,3+r()*3,20+r()*28,0,0,tau);c.fill();c.restore()
       }
     }
   }
   c.restore()
   c.fillStyle='#933523';c.fillRect(302,714,28,30)
   c.strokeStyle='#d68e69';c.lineWidth=2;c.strokeRect(305,717,22,24)
   c.font='23px "Kaiti SC",serif';c.fillStyle='#f4c69e';c.fillText('月',305,737)
   for(let k=0;k<12800;k++){
     c.fillStyle=k%2?'#ffffff1f':'#2b1b0917';c.fillRect(r()*384,r()*864,1+r()*3,1+r())
   }
   const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}))
   mesh.position.set(...pos(x,y,z));mesh.rotation.y=Math.atan2(S,C);mesh.receiveShadow=true
   ctx.scene.add(mesh)
   for(const s of both)rod([x-.6*w,y+s*h*.5,z],[x+.6*w,y+s*h*.5,z],.041,woodDark,8,.041,true)
 }
 function desk(h,d,i) {
   box(0,h+.71,-.88,2.72,.113,1.056,beam)
   box(0,h+.765,-.88,2.73,.029,1.066,wood)
   for(const t of both)for(const s of both){
     const x=t*1.216,z=-.88+s*.418
     box(x,h+.366,z,.112,.732,.112,woodDark)
     line([x,h+.231,z],[x,h+.231,-.88-s*.413],.06,wood)
     line([x,h+.426,z],[x-t*.229,h+.657,z],.056,beam)
   }
   // Ink slab, booklets bound in blue cloth, scroll weights and brush cup.
   box(0,h+.794,-.88,1.052,.022,.565,cream)
   for(const s of both){
     rod([s*.522,h+.807,-1.224],[s*.522,h+.807,-.534],.031,bronze,8,.031,true)
     rod([s*.522,h+.807,-1.178],[s*.522,h+.807,-.58],.042,cream,10,.042,true)
   }
   for(let j=0;j<4;j++){
     const x=.936+.061*sin(j*3),z=-.764+.024*j
     box(x,h+.81+j*.057,z,.45,.044,.52,cream)
     box(x,h+.836+j*.057,z,.46,.016,.531,j===2?jade:slate)
     box(x+.13,h+.846+j*.057,z-.094,.082,.008,.255,cream)
   }
   post(-.909,-1.067,h+.779,.239,.128,jade,12,.113)
   post(-.909,-1.067,h+1.018,.01,.109,woodDark,12)
   for(let j=0;j<5;j++){
     const p=[-.909,h+.923,-1.067],q=[-.909+sin(j*2)*.163,h+1.319+.106*cos(j),-1.067+cos(j)*.115]
     rod(p,q,.014,bronze,6)
     rod(q,add(q,unit(sub(q,p)),.086),.021,ink,6,.002,true)
   }
   box(-.826,h+.812,-.604,.321,.066,.18,ink)
   collider(0,-.88,2.73,1.08,h,h+.836)
   scroll(0,h+1.88,-d/2+.196,.964,2.35,i*387)
 }
 function curtain(w,z,h,height) {
   // Gathered damask at either wing of the opera stage.
   for(const s of both){
     for(let j=0;j<12;j++){
       const fold=cos(j*PI)*.052
       const x=w*(.48-j*.014)
       const p=[s*x,height,z+fold],q=[s*(x-w*.014),height,z-fold]
       const u=[s*(w*.475-j*.032),h+1.195,z+fold*.67]
       const v=[s*(w*.475-(j+1)*.032),h+1.195,z-fold*.67]
       const a=[s*(w*.474-j*.057),h+.06,z+fold],b=[s*(w*.474-(j+1)*.057),h+.06,z-fold]
       const cloth=tint(vermilion,j%2?.67:1.04)
       face(p,q,v,u,cloth);face(u,v,b,a,cloth)
       if(j===11){line(q,v,.046,bronze);line(v,b,.043,bronze)}
       line(a,b,.044,bronze)
     }
     box(s*(w*.475-.178),h+1.198,z+.071,.421,.083,.044,bronze)
     line([s*(w*.475-.325),h+1.183,z+.116],[s*(w*.475-.43),h+.938,z+.14],.027,gold)
     post(s*(w*.475-.43),z+.14,h+.755,.193,.053,bronze,8,.026)
   }
 }
 function hall(i,x,z,angle,w,d,name,n,top) {
   place(x,z,angle)
   const gate=i===0,stage=i===6,open=gate||i===2||stage
   const floor=gate?.56:stage?.992:open?.772:.716
   const H=top-floor,L=top-.328
   deck(w+1.14,d+1.35,floor,open&&!gate?-.83:.22,gate)
   if(gate){
     lotus(0,floor+.005,-.486,1.22)
     for(const s of both) {
       border(s*1.574,0,floor,.286,d+1.316)
       for(const t of both){
         const a=1.861,b=4.483
         border(s*(a+b*.5),t*(d*.5-.329),floor,.221,b,true)
       }
     }
   }
   if(stage||i===2){
     for(const s of both)for(const p of [-1,0,1])
       post(s*w*.479,p*d*.48,-.92,1.6,.284,slate,8)
   }
   for(const s of both){
     if((i===2||stage)&&s===1)continue
     for(let j=0;j<3;j++){
       const a=.38+(floor-.38)*(3-j)*.25,b=s*(d/2+.82+j*.256)
       box(0,(a+.31)/2,b,3.58,a-.31,.284,stone)
       collider(0,b,3.58,.29,0,a,true)
     }
   }
   const col=Array.from({length:n+1},(_,j)=>w*(j/n-.5))
   if(gate){col[1]=-2.414;col[2]=2.414}
   for(const s of both){
     const z=s*d/2
     for(const a of col)pillar(a,z,floor,H,gate?.224:.19)
     collider(0,z,w,.22,L-.594,top)
     lintel([-w/2,L,z],[w/2,L,z],true)
     lintel([s*w/2,L,-d/2],[s*w/2,L,d/2])
     for(const a of [-1,1]){
       const b=z+a*.196
       line([-w*.5,L+.204,b],[w*.5,L+.204,b],.101,wood)
     }
     if(gate){
       for(const k of both)lattice(k*(w/4+1.212),z,floor,w/2-2.414,H-.94,s,true,s<0?0:.028)
       if(s>0)sign(name,0,L-.321,z+.169,1.72,.635)
       else sign('入園',0,L-.314,z-.17,1.64,.635,true)
     } else if(stage) {
       if(s<0){
         bare(-w/2,w/2-2.064,top,z,.284,floor,vermilion)
         lattice(0,z+.285,floor,w*.53,H-.927,1,true,.178)
         for(const t of both){
           box(t*w*.327,floor+.975,z+.43,.033,1.917,.06,bronze)
           for(let k=0;k<7;k++)
             box(t*(w*.337+.112*k),floor+1.431,z+.39+.086*(k%2),.137,2.862,.179,tint(vermilion,k%2?.81:1.08))
         }
       }
     } else if(!open||(i===2&&s<0)){
       for(let j=0;j<n;j++){
         const a=col[j],b=col[j+1]
         if(j===(n-1)/2&&s>0||j===(n-1)/2&&i===2)continue
         lattice((a+b)/2,z,floor,b-a,H-.933,s,true,s>0?.114:.073)
       }
     }else{
       for(let j=0;j<n;j++)
         sill([col[j],floor,z],[col[j+1],floor,z])
     }
     if(!gate){
       const x=s*w/2
       if(open)sill([x,floor,-d/2],[x,floor,d/2])
       else {
         box(x,floor+H*.5,0,.245,H,d,snow)
         box(x,floor+.32,0,.29,.66,d,beam)
         collider(x,0,.25,d,floor,top)
       }
     } else {
       const x=s*w/2
       box(x,floor+H*.5,0,.28,H,d,snow)
       collider(x,0,.28,d,floor,top)
       for(const t of both)box(x,floor+H*.5,t*d*.252,.375,H,.16,wood)
       for(const u of [-2.1,-1.05,0,1.05,2.1])
         box(0,top+.067,u,w+.72,.148,.136,wood)
     }
   }
   if(stage)curtain(w,.366,floor,L+.398)
   if(!gate)sign(name,0,L-.279,d/2+.165,i===9?2.77:2.14,.652)
   if(gate){
     for(const s of both) {
       box(1.91*s,L+.026,-d/2+.56,.087,.098,1.493,beam)
       box(4.783*s,L+.026,-d/2-.284,.079,.105,.742,beam)
       box(2.884*s,L+.026,d/2-.23,.079,.105,.61,beam)
       for(const a of [0,1,2]){
         const v=2.416-.064*a
         line([s*v,L+.234-a*.082,-d/2+.046],[s*(v-.599),L-.223-a*.082,-d/2+.046],.048,bronze)
       }
       for(const y of [floor+.696,floor+.747,top-.446,top-.494])post(2.414*s,-d/2,y,.021,.224,bronze,12,.224,false)
       hang(i,1.91*s,2.968,-1.59,L,1.19)
       hang(i,4.783*s,2.792,-d/2-.53,L,.994)
       hang(i,2.884*s,3.046,d/2-.39,L,1.14)
       stoneLamp(i,2.884*s,-d/2-1.19,.38,.822)
     }
   }else{
     for(let j=0;j<col.length;j++){
       const a=col[j]
       box(a*.92,L+.06,d/2+.279,.092,.136,.779,beam)
       if(j===0||j===n)box(a*.845,L+.06,-d/2-.244,.092,.136,.673,beam)
       hang(i,a*.92,top-1.396,d/2+.519,L,i===9?1.116:.938)
       if(j===0||j===n)hang(i,a*.845,top-1.515,-d/2-.426,L,.842)
     }
     if(!open){
       desk(floor,d,i)
       hang(i,-1.45,top-1.714,.499,top,.91)
       hang(i,1.45,top-1.714,.499,top,.91)

     }
   }
   box(0,top+.186,0,w+.198,.179,d+.155,woodDark)
   for(let j=0;j<=n*3;j++)box(w*(j/(3*n)-.5),top+.035,0,.127,.155,d+1.648,wood)
   const h=i===9?3.39:stage?2.79:2.48
   roof(w+2.959,d+2.708,top+.463,h)
   collider(0,0,w+2.643,d+2.34,top-.039,top+1.37)
   collider(0,0,w+1.18,d+.42,top+.89,top+h-.292)
   collider(0,0,w-d*.436,2.811,top+h-.32,top+h+.83)
 }
 hall(0,0,41,0,12,5.54,'遊園',3,4.642)
 hall(2,-19,18.8,PI,8.2,4.79,'荷風水榭',3,4.32)
 hall(6,26,-3.5,-PI/2,8.97,5.97,'水戲臺',3,4.846)
 hall(8,42,-36,0,7.96,5.22,'竹裏館',3,4.114)
 hall(9,10,-30,0,15.04,6.949,'聽荷堂',5,4.86)
 function pavilion(i,x,z,n,r,h,name) {
   place(x,z)
   const top=h+(n===6?3.97:3.46),R=r+.633
   post(0,0,h-.406,.236,R-.128,slate,n)
   post(0,0,h-.173,.139,R+.036,dove,n)
   post(0,0,h-.035,.036,R,dove,n)
   lotus(0,h+.006,0,r*.654)
   collider(0,0,R*1.68,R*1.68,h-.341,h,true)
   const at=(j,r,y)=>[sin((j-.5)*tau/n)*r,y,cos((j-.5)*tau/n)*r]
   for(let j=0;j<n;j++){
     const [x,,z]=at(j,r,h)
     pillar(x,z,h,top-h,.167)
     lintel(at(j,r,top-.273),at(j+1,r,top-.273),true)
     const p=at(j,r+.57,0)
     hang(i,p[0],top-1.344,p[2],top+.146,.935)
     line(at(j,r,top-.133),at(j,r+1.197,top+.554),.143,wood)
     if(j!==0&&j!==n/2) {
       sill(at(j,r,h),at(j+1,r,h))
       line(at(j,r-.25,h+.385),at(j+1,r-.25,h+.385),.233,beam)
     }
     line(at(j,r,top-.056),[0,top+.323,0],.139,wood)
   }
   sign(name,0,top-.54,r*cos(PI/n)+.171,1.776,.53)
   post(0,0,top+.109,.232,r+.315,woodDark,n)
   hang(i,0,top-1.01,0,top+.153,1.05)
   roof(2*(r+1.753),0,top+.362,n===6?3.11:2.58,n)
   collider(0,0,2*r+.869,2*r+.869,top-.142,top+1.74)
   collider(0,0,r*1.326,r*1.326,top+1.68,top+3.142)
   collider(0,0,.944,.944,top+3,top+4.263)
 }
 pavilion(4,3,-6.5,6,2.896,.695,'待月亭')
 pavilion(12,-50,-14,4,3.086,3.888,'霜紅亭')
 // The long gallery faces west. Each opening is a separate lattice.
 place(44.75,-8,PI/2)
 enclosure(34,3.538,Array.from({length:10},(_,i)=>[(i-4.5)*3.367,i%4]))
 place(43,-8,PI/2)
 deck(3.6*9.45,3.558,.58,.22,true)
 for(const s of both) {
   border(0,s*1.132,.58,.233,33.65,true)
   lintel([-16.96,3.377,s*1.618],[16.96,3.377,s*1.618])
   for(let j=0;j<11;j++){
     const a=(j-5)*3.367
     pillar(a,1.562*s,.58,3.08,.136,false)
     if(s<0) {
       if(j!==4&&j!==5&&j!==6&&j!==0&&j!==10)sill([a,.58,-1.586],[a+3.367,.58,-1.586])
       continue
     }
     hang(7,a+.176,2.483,1.132,3.471,.775)
     box(a,3.582,0,.171,.17,4.682,wood)
   }
 }
 box(0,3.76,0,34.32,.165,3.91,woodDark)
 sign('漏月廊',0,3.253,-1.767,1.583,.481,true)
 roof(35.28,5.16,4.021,1.47,0,false,true)
 collider(0,0,35,4.96,3.53,4.701)
 collider(0,0,34,2.09,4.645,5.75)
 // Terrace with moon-shaped stone table and radial drum stools.
 place(19,15)
 deck(6.24,5.284,.698,-.507,true)
 lotus(-.615,.704,0,1.331)
 sill([-3,.698,-2.52],[3,.698,-2.52],1)
 for(const s of both){
   stoneLamp(5,2.883*s,-2.364,.698,1.05)
   stoneLamp(5,2.883*s,2.384,.698,.777)
   sill([3*s,.698,-2.52],[3*s,.698,-.512],1)
 }
 post(1.514,.612,.69,.685,.236,dove,12,.382)
 post(1.514,.612,1.345,.145,.71,stone,24)
 for(const s of both){
   post(1.514,.612+s*1.065,.69,.364,.157,dove,8,.246)
   post(1.514,.612+s*1.065,1.054,.079,.262,stone,8)
 }
 collider(1.514,.612,1.18,1.18,.695,1.48)
 // Zigs use loose stone slabs on pairs of piers. Keep the centre free.
 zig.forEach(([x,z],i)=>{
   place(x,z)
   const first=i===0,last=i===zig.length-1
   box(0,.49,0,1.82,.32,1.82,grey)
   box(0,.604,0,1.848,.091,1.848,stone)
   for(const s of both)for(const t of both)
     box(s*.611,-.236,t*.611,.293,1.294,.293,slate)
   const q=first?1:x===zig[i-1][0]?Math.sign(zig[i+1]?.[0]-x)||1:Math.sign(zig[i-1][0]-x)
   const t=last?-1:first?1:z===zig[i-1][1]?1:-1
   stoneLamp(3,-q*.753,t*.757,.65,.568,false)
   if(last)return
   const [a,b]=zig[i+1],dx=a-x,dz=b-z,len=hypot(dx,dz)-1.822
   place((x+a)/2,(z+b)/2,dx?PI/2:0)
   box(0,.434,0,1.684,.183,len,grey)
   for(let j=-1;j<=1;j++)box(j*.596,.585,0,.587,.128,len,tint(stone,.868+.183*rng()))
   for(const s of both)box(.836*s,.705,0,.147,.122,len,grey)
   collider(0,0,1.821,len+1.823,0,.65,true)
 })
 // A stone vault - build the underside as an arch, not a painted cutout.
 place(-36,4)
 const track=z=>.482+2.018*max(0,1-(z/6.33)**2)
 const vault=z=>-.66+2.684*sqrt(max(0,1-(z/4.415)**2))
 for(let j=0;j<38;j++){
   const a=(j-19)/3,b=a+1/3,c=(a+b)/2
   const h=track(c)
   box(0,h-.105,c,2.84,.211,.329,tint(stone,.82+.19*rng()))
   collider(0,c,2.846,.356,0,h,true)
   face([-1.318,vault(a),a],[1.318,vault(a),a],[1.318,vault(b),b],[-1.318,vault(b),b],slate)
   for(const s of both){
     face([1.318*s,vault(a),a],[1.318*s,vault(b),b],[1.318*s,h-.03,b],[1.318*s,h-.03,a],tint(grey,.83+rng()*.235))
     line([1.235*s,track(a)+.875,a],[1.235*s,track(b)+.875,b],.136,stone)
     line([1.235*s,track(a)+.15,a],[1.235*s,track(b)+.15,b],.255,dove)
     if(j%4===1||j===37){
       box(1.235*s,h+.534,c,.236,1.084,.236,dove)
       post(1.235*s,c,h+1.063,.121,.206,stone,4,.129)
       post(1.235*s,c,h+1.175,.117,.124,grey,8,.038)
       if(j<37) {
         const q=c+4/3
         for(const u of [.34,.65])line([1.235*s,h+u,c],[1.235*s,track(q)+u,q],.063,grey)
         for(const t of [1/3,2/3])box(1.235*s,track(c+t*4/3)+.492,c+t*4/3,.068,.742,.076,stone)
       }
     }
   }
 }
 for(const s of both) {
   for(let j=0;j<26;j++) {
     const at=(k,r)=>[1.343*s,-.66+sin(k)*2.684*r,cos(k)*4.415*r]
     const a=j*PI/26+.003,b=(j+1)*PI/26-.003
     face(at(a,1),at(b,1),at(b,1.11),at(a,1.11),tint(stone,.87+.169*rng()))
   }
   for(const k of [-5.337,0,5.34])stoneLamp(13,s*1.196,k,track(k)+.821,.585,false)
 }
 // Seven diminishing storeys beyond the north-west wall. Narrow amber
 // panes repeat on each octagonal face between deep eaves.
 place(-110,-54)
 post(0,0,.04,8.462,9.733,slate,8,6.843)
 for(let k=0;k<7;k++){
   const r=5.93-k*.413,y=8.446+5.2*k
   post(0,0,y,5.55,r,snow,8,r*.958)
   post(0,0,y+.146,.449,r+.682,slate,8)
   post(0,0,y+3.924,.503,r+.709,woodDark,8)
   for(let i=0;i<8;i++){
     const a=i*PI/4
     place(-110,-54,a)
     const z=r*.924,w=r*.765
     box(0,y+2.199,z,w*.694,2.676,.255,woodDark)
     for(const s of [-1,0,1]){
       box(s*w*.194,y+2.208,z+.155,w*.152,2.206,.069,tint(lanternPane,.833+rng()*.305),true)
       if(s)box(s*w*.489,y+2.22,z,.29,3.526,.314,wood)
     }
     for(const h of [1.66,2.806])box(0,y+h,z+.215,w*.639,.119,.053,beam)
   }
   place(-110,-54)
   roof(2*r+4.349,0,y+4.132,k===6?3.975:2.954,8,true,true)
 }
 post(0,0,47.866,6.166,.35,bronze,8,.034)
 for(let i=0;i<7;i++)post(0,0,48.298+.541*i,.294,.964-.101*i,bronze,8,.358-.033*i)
 for(const [key,groups] of sections){
   groups.forEach(({p,n,c,t,i},j)=>{
     if(!i.length)return
     const g=new T.BufferGeometry()
     for(const [name,data,num] of [['position',p,3],['normal',n,3],['color',c,3],['uv',t,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,num))
     g.setIndex(i)
     const obj=new T.Mesh(g,j?light:body)
     obj.name='庭院 '+key+(j?' 灯窗':'')
     obj.castShadow=obj.receiveShadow=!j
     ctx.scene.add(obj)
     p.length=n.length=c.length=t.length=i.length=0
   })
 }
}
