import * as T from 'three'
import {ground,wet,shore,island,paths,plantings,buildings,walls,random} from './plan.js'
import {sprays,weathering} from './flora-ink.js'
import {karst} from './flora-karst.js'

const {min,max,sin,cos,PI,sqrt,hypot,abs,floor,ceil}=Math, TAU=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), UP=V(0,1,0)
const add=(p,q,f=1)=>p.clone().addScaledVector(q,f)
const tint=(c,f)=>c.clone().multiplyScalar(f)
const delta=(p,q)=>p.clone().sub(q)
const polar=(a,d,h=0)=>V(d*cos(a),h,d*sin(a))
const foot=(x,z,h=0)=>V(x,ground(x,z)+h,z)
const count=(n,fn)=>{for(let j=0;j<n;j++)fn(j)}
const paint=(hex,k=1)=>new T.Color(hex).multiplyScalar(k)
const stripPaths=paths.flatMap(line=>line.slice(1).map(([u,v],i)=>[...line[i],u,v]))
function nearby(x,z,lines,d){
  for(const [a,b,c,e] of lines){
    const u=c-a,v=e-b,t=min(1,max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)))
    if((x-a-u*t)**2+(z-b-v*t)**2<d*d)return true
  }
  return false
}
function clear(x,z,d=.6){
  if(abs(x)>55.65-d||abs(z)>45.65-d||wet(x,z)||nearby(x,z,stripPaths,d+1.09)||nearby(x,z,walls,d+.2))return false
  for(let [u,v,w,h] of buildings)if(abs(x-u)<w/2+d&&abs(z-v)<h/2+d)return false
  if(abs(x)<2.5+d&&z>28||abs(x+36)<1.4+d&&z<12&&z>-2)return false
  return true
}
class Batch {
  p=[]; n=[]; c=[]; i=[]; uv=[]; sway=[]
  vertex(p,n,c,u=0,v=0,s=0){
    let id=this.p.length/3
    this.p.push(p.x,p.y,p.z);this.c.push(c.r,c.g,c.b);this.n.push(n.x,n.y,n.z)
    if(this.leaves){this.uv.push(u,v);this.sway.push(s)}
    return id
  }
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  geometry(){
    const g=new T.BufferGeometry()
    const data=(name,list,k=3)=>g.setAttribute(name,new T.Float32BufferAttribute(list,k))
    data('position',this.p);data('normal',this.n);data('color',this.c)
    if(this.leaves){data('uv',this.uv,2);data('sway',this.sway,1)}
    g.setIndex(this.i);g.computeBoundingSphere();g.boundingSphere.radius+=.22
    return g
  }
}
export function buildNature(ctx){
  const r=random(365),rand=(lo,hi)=>lo+(hi-lo)*r(), spin=()=>r()*TAU
  const batches=new Map()
  let bark,foliage,small
  function cell(x,z){
    const key=floor(x/32)+':'+floor(z/26)
    if(!batches.has(key)){
      const classes=[new Batch(),new Batch(),new Batch()]
      classes[1].leaves=classes[2].leaves=true
      batches.set(key,classes)
    }
    ;[bark,foliage,small]=batches.get(key)
  }
  function sheet(id,a,b,width,c,wind=.035,base=0,batch=foliage,shade=.64){
    const u=(id%4)*.25+.003, v=.75-floor(id/4)*.25+.003
    const n=polar(spin(),.43,1).normalize()
    const lo=tint(c,shade)
    const h=batch.vertex(add(a,width,-.5),n,lo,u,v,base)
    batch.vertex(add(a,width,.5),n,lo,u+.244,v,base)
    batch.vertex(add(b,width,.5),n,c,u+.244,v+.244,wind)
    batch.vertex(add(b,width,-.5),n,c,u,v+.244,wind)
    batch.quad(h,h+1,h+2,h+3)
  }
  function spray(id,p,dir,w,h,y,c,wind=.055,batch=foliage){
    sheet(id,p,add(p,polar(dir,h,y)),polar(dir+PI/2,w),c,wind,0,batch)
  }
  // Continuous bark ridges. Bamboo internodes use an additional ink wash.
  function tube(points,radii,color,sides=5,bamboo=false){
    const batch=bamboo?foliage:bark
    const ring=sides+(bamboo?1:0)
    const grain=Array.from({length:sides},()=>rand(.64,1.15))
    let side=delta(points[1],points[0]).cross(V(1,.09,.34)).normalize(),prev
    for(let j=0;j<points.length;j++){
      const p=points[j],dir=delta(points[min(points.length-1,j+1)],points[max(0,j-1)]).normalize()
      const adj=dir.clone().cross(side).normalize()
      side=adj.clone().cross(dir).normalize()
      const cur=batch.p.length/3
      for(let i=0;i<ring;i++){
        const a=i*TAU/sides
        const n=add(side.clone().multiplyScalar(cos(a)),adj,sin(a))
        let c=tint(color,grain[i%sides]*(.68+.32*j/(points.length-1)))
        batch.vertex(add(p,n,radii[j]),n,c,.254+.239*i/sides,.254+.239*j/(points.length-1),0)
        if(j&&i<sides){
          let k=(i+1)%ring
          batch.quad(prev+i,prev+k,cur+k,cur+i)
        }
      }
      prev=cur
    }
  }
  function stone(x,y,z,w,h,d,detail=0,color=0x94968a){
    const n=detail===2?13:detail===1?9:6, rows=detail===2?10:detail===1?6:4
    const dir=spin(), lean=rand(-.35,.35),chisel=rand(.14,.32)
    const grain=Array.from({length:n},()=>rand(.81,1.11))
    const base=paint(color,rand(.58,1.06))
    const first=bark.p.length/3
    for(let j=0;j<rows;j++){
      const f=j/(rows-1), m=j===0?.76:j===rows-1?.11:Math.pow(sin(f*PI),.29)
      for(let i=0;i<n;i++){
        const a=dir+i*TAU/n
        const edge=m*(grain[i]+chisel*(r()-.55))
        const p=V(x+(cos(a)*edge+lean*f)*w,y+(f+rand(-.11,.11))*h,z+sin(a)*edge*d)
        const norm=V(cos(a)*m,1.65*(f-.36)+rand(-.4,.3),sin(a)*m).normalize()
        const moss=f>.71&&r()<.46
        const c=tint(moss?paint(0x84904a):base,(.25+.86*f)*rand(.61,1.44)*edge+.51*f)
        const idx=bark.vertex(p,norm,c)
        if(j) {
          const next=i===n-1?idx+1-n:idx+1
          bark.quad(idx-n,next-n,next,idx)
          if(j===rows-1&&i>0&&i<n-1)bark.i.push(idx-i,next,idx)
        }else if(i>0&&i<n-1)bark.i.push(first,idx,idx+1)
      }
    }
  }
  function limestone(x,z,sc,a,step){
    cell(x,z)
    let G=foot(x,z,-.08)
    const k=V(0,1)
    karst((p,n,ao)=>{
      let c=paint(n.y>.56&&r()<.4?0x8e974f:0xa3a195,ao*rand(.56,1.17)*min(1,.5+p.y*.52))
      return bark.vertex(p.multiplyScalar(sc).applyAxisAngle(k,a).add(G),n.applyAxisAngle(k,a),c)
    },(...corners)=>bark.quad(...corners),step)
    ctx.block(x,z,1.74*sc,1.1*sc,G.y,G.y+4*sc)
    ctx.block(x,z,2.9*sc,sc,G.y+4*sc,G.y+6.4*sc)
  }
  limestone(-40,-36,1,.21,.119)
  limestone(5.35,33.55,.46,-.38,.19)
  limestone(-6.8,31.8,.39,.41,.2)
  limestone(34.8,-18,.55,-.55,.18)
  limestone(-26.7,25,.61,.6,.18)
  ;[[-40,-36],[-6.8,31.8],[5.35,33.55],[34.8,-18],[-26.7,25]].forEach(([x,z],j)=>{
    cell(x,z)
    count(16,i=>{
      let a=i*TAU/16, d=j?rand(.4,1.3):rand(.96,1.94),w=rand(.25,.65)
      stone(x+cos(a)*d,.29,z+.6*sin(a)*d,w,rand(.23,.81),w*.9,1)
    })
  })
  // Split mountain path. Its lower courses leave a walkable slit about 2 m wide.
  cell(-10,-33)
  for(let side of [-1,1])for(let j=0;j<9;j++){
    let z=-29.4-j*.93,x=-10+side*rand(2.4,2.7),h=rand(3.6,5.1)+1.55*sin(PI*j/8)
    stone(x,.09,z,1.6,h,1.55,2)
    stone(x+side*rand(1.1,2.5),.15,z,rand(1.3,2.4),h*rand(.36,.86),rand(1.2,1.9),1)
    stone(x-side*.61,.18,z,.71,h*.48,.78,1)
    if(j>1&&j<7)stone(x-side*.35,h*.68,z,1.32,h*.46,1.29,1)
    ctx.block(x+side*.7,z,3.55,1.26,.3,h)
  }
  for(let coast of [shore,island]){
    for(let i=0;i<coast.length;i++){
      const [x0,z0]=coast[i],[x1,z1]=coast[(i+1)%coast.length]
      const l=hypot(x1-x0,z1-z0)
      for(let d=0;d<l;){
        let x=x0+(x1-x0)*d/l,z=z0+(z1-z0)*d/l
        let w=rand(.27,.76)
        d+=w*rand(.84,1.41)
        if(nearby(x,z,stripPaths,1.75)||abs(x+36)<1.48&&z>-2&&z<12||abs(x-3)<1.46&&z>=-2)continue
        if(buildings.some(([a,b,u,v])=>abs(x-a)<u*.5&&abs(z-b)<v*.5))continue
        cell(x,z)
        const h=rand(.51,.81)+w*w*r()
        stone(x,-.21,z,w,h,w*rand(.68,1.31))
        if(r()<.53)stone(x+rand(-.48,.48),-.17,z+rand(-.4,.41),w*.7,rand(.23,.58),w*.74)
        if(r()<.29)count(3,()=>{
          let p=V(x+rand(-.58,.58),.26,z+rand(-.58,.58))
          spray(14,p,spin(),rand(.35,.97),.24,rand(.42,1.2),paint(0xbed38b),.08,small)
        })
      }
    }
  }
  const crowns=[]
  function tree(kind,x,z,size,lean=spin()){
    cell(x,z)
    // Keep the moon and the borrowed pagoda visible from the island approach.
    if(kind===1&&x===15){x=12.51;z=15.94;size*=.83;lean=2.02}
    if(kind===1&&x===-2){size*=.84;lean=2.87}
    if(kind===2&&x===6.67){size*=.74;lean=.82}
    let origin=foot(x,z,-.13), h=size, root=spin()
    let pine=kind===2, plum=kind===4, willow=kind===1
    let trunk=paint(pine?0x655040:plum?0x59443e:0x674e3f,rand(.81,1.25))
    let col=plum?paint(0xffc9d8):pine?paint(0x5a8557):willow?paint(0xaac662):paint(r()<.56?0xe32a17:0xfe6322)
    const at=(a,d,y,p=origin)=>add(p,polar(a,d*h,y*h))
    const base=at(lean+.4,.043,.135)
    const hip=at(lean,.061,.315)
    const neck=at(lean-.4,.125,.378)
    const elbow=at(lean-.93,.12,.52)
    const head=at(lean-.74,.143,.638)
    const crown=at(lean-1.12,.176,.765)
    if(willow||pine)crowns.push({x,z,head,crown,h,col,willow})
    const stem=[origin,base,hip,neck,elbow,head,crown]
    tube(stem,[.066,.037,.03,.023,.018,.012,.005].map(k=>k*h),trunk,9)
    ctx.block(x,z,h*.06,h*.06,origin.y,hip.y)
    count(6,()=>{
      let a=spin()
      tube([base,at(a,.055,.046),at(a+.23,.109,.006)],[.022*h,.018*h,.001],trunk,5)
    })
    if(x===-5.79){
      const branch=paint(0x62423b)
      const forks=[
        [neck,V(-3.97,3.72,34.23),V(-2.97,3.57,33.98),V(-1.97,4.05,33.28)],
        [neck,V(-4.17,3.21,33.99),V(-3.56,3.43,34.26),V(-2.69,3.28,34.87)],
        [head,V(-3.45,4.85,33.07),V(-2.24,4.61,33.62),V(-1.6,4.14,32.87)]
      ]
      const rng=random(1235)
      for(let [a,b,c,d] of forks){
        tube([a,b,c,d],[.097,.067,.028,.006],branch,5)
        count(7,j=>{
          let s=b.clone().lerp(c,j/6)
          let e=add(s,V(.28+rng()*.47,(rng()-.39)*.65,(j%2?-1:1)*(.34+rng()*.82)))
          tube([s,e],[.025,.005],branch,4)
          count(4,i=>{
            const dir=rng()*TAU
            const p=e.clone().lerp(s,rng()*.57)
            let hue=paint(i%3===0?0xff6d21:0xfe2e18,.86+rng()*.74)
            spray(0,p,dir,.48+rng()*.67,.29+rng()*.37,(rng()-.63)*.78,hue)
          })
        })
      }
    }
    const levels=plum?13:pine?10:willow?8:12
    count(levels,j=>{
      let f=j/levels
      let start=stem[2+floor(f*4.3)]
      let a=j*2.39996+root+rand(-.25,.25)
      let d=rand(.31,.5)*(1-f*.54)
      let rise=pine?rand(.004,.135):willow?rand(.28,.45):rand(.14,.34)
      let bend=at(a-.31,d*.27,rise*.44,start)
      let fork=at(a+.08,d*.68,rise*.51,start)
      let end=at(a,d,rise,start)
      tube([start,bend,fork,end],[.017,.012,.008,.003].map(k=>k*h*(1-f*.56)),trunk,6)
      count(plum?6:willow?4:3,k=>{
        const node=k===0?end:k===1?bend:fork
        const b=a+rand(-1.5,1.5)
        const q=at(b,rand(.072,.16),rand(.016,pine?.053:.156),node)
        const t=at(b+rand(-.86,.86),rand(.065,.128),pine?rand(.01,.06):rand(.03,.14),q)
        tube([node,q,t],[.006*h,.003*h,.001*h],trunk,4)
        const v=tint(col,rand(.55,1.33)*(.77+.53*f))
        if(willow){
          crowns.push({x,z,head:q,crown:t,h:h*.57,col:v,willow:false})
          let h2=min(t.y-.65,h*rand(.22,.77))
          count(3,m=>{
            let a=b+m*2.41, w=rand(.11,.25)*h
            let pt=at(a,.06,.024,t)
            spray(11,at(a,-.059,-.001,t),a,.24*h,.19*h,rand(-.05,.11)*h,v)
            const drop=add(pt,polar(a,.065*h,-h2*rand(.68,1.17)))
            sheet(1,drop,pt,polar(a+PI/2,w),tint(v,rand(.7,1.3)),.03,.19)
          })
        }else{
          count(plum?3:pine?7:8,m=>{
            let side=b+m*2.3999
            let width=(plum?.17:pine?.24:.255)*rand(.62,1.14)
            let vert=pine?rand(-.017,.107):plum?rand(.005,.168):rand(-.124,.197)
            let place=add(t,delta(q,t),rand(0,1))
            if(!plum)place=at(side,-.081,-.034,place)
            spray(kind,place,side,width*h,width*.86*h,vert*h,tint(v,rand(.73,1.29)))
          })
        }
      })
    })
  }
  for(let [x,z] of plantings.willow)tree(1,x,z,rand(5.2,7.1))
  for(let [x,z] of plantings.maple)tree(0,x,z,rand(5.5,7.8))
  for(let [x,z] of plantings.plum.slice(2))tree(4,x,z,rand(4.4,6.8))
  tree(0,-5.79,33.31,6.86,-.1)
  tree(4,6.64,31.83,5.68,2.98)
  tree(4,10.3,35.7,5.3,2.6)
  for(let [x,z] of [[-10,37.8],[-13,30.83],[13,32.15],[19,31],[29,35],[33,18],[47,28],[37,4],[39,-16],[28,-33],[21,-39],[-4,-38],[-18,-32],[-24,-42],[-47,-39],[-46,-26],[-49,-3],[-49,9],[-39,17],[-37,33],[-26,35],[-12,18.98],[6,24.6],[6.67,-9.45],[-31,-11.3]]){
    tree(2,x,z,rand(5.6,9.7))
  }
  const beds=[[-8.55,33.5,6,3.64],[8.7,33.5,6,3.52],[-40,-36,3.8,2.45]]
  function bamboo(x,z,h){
    cell(x,z)
    let p=foot(x,z,-.13),dir=polar(spin(),rand(.22,.17*h),h)
    let d=rand(.033,.078),c=paint(r()<.5?0x858e46:0x71925a,rand(.68,1.23))
    tube([p,add(p,dir)],[d,d*.47],c,6,true)
    for(let j=0;j<5;j++){
      let f=.32+j*.15+r()*.09,a=spin(),base=add(p,dir,f)
      let end=add(base,polar(a,rand(.34,.87),rand(.34,.82)))
      tube([base,end],[d*.39,d*.13],c,3)
      for(let k=0;k<3;k++){
        const s=rand(.77,1.38)
        spray(3,add(end,delta(base,end),k*.27),a+rand(-1.54,1.54),s,s*.74,s*rand(-.38,.91),tint(c,rand(.94,1.88)),.119)
      }
    }
  }
  for(let [x,w,z,d] of plantings.bamboo)count(w*d*.361,()=>{
    const u=x+r()*w,v=z+r()*d
    if(clear(u,v,.67)&&bed(u,v))bamboo(u,v,rand(4.1,9))
  })
  for(let [u,v] of [[10.56,33],[-10,32.5],[-33,-39],[38,-2],[-36,24],[-21,-21],[21,-29],[-48,34]])count(14,()=>{
    let x=u+rand(-2.1,2.1),z=v+rand(-1.7,1.7)
    if(clear(x,z,.44)&&bed(x,z))bamboo(x,z,rand(3.5,7.8))
  })
  // Folded banana leaves with a strong central rib and an arching tip.
  function banana(x,z,h){
    cell(x,z)
    const base=foot(x,z,-.08), leaf=paint(0x76a749)
    for(let j=0;j<13;j++){
      let a=j*2.399,high=j/13
      let p=add(base,polar(a,h*.22,h*rand(.24,.46)))
      let q=add(p,polar(a,h*rand(.26,.36),h*(.21+.25*high)))
      let t=add(q,polar(a,h*(.41-.29*high),h*(-.23+.42*high)))
      tube([base,p,q],[.042,.029,.009],paint(0x9bac62),4)
      let w=polar(a+PI/2,h*.152)
      for(let k of [-1,1]){
        let prev
        for(let n=0;n<=4;n++){
          let f=n/4, center=p.clone().lerp(q,f).lerp(q.clone().lerp(t,f),f)
          let side=add(center,w,k);side.y-=h*.052
          const normal=polar(a+PI/2,k*.43,1).normalize()
          let row=foliage.vertex(center,normal,tint(leaf,1.22),.125,.254+.24*f,f*.079)
          foliage.vertex(side,normal,tint(leaf,.75),.125+.122*k,.254+.24*f,f*.096)
          if(n)foliage.quad(prev,prev+1,row+1,row)
          prev=row
        }
      }
    }
  }
  for(let [x,z] of [[-5.35,35.51],[8.22,34.43],[13.9,37.4],[-14,37],[-25,20],[-16,-26],[-36,-31],[36,15],[36,14],[33,-11],[17,-24],[21,19],[22,-35],[-45,16],[-44,17]])banana(x,z,rand(1.95,3.42)*(x===-5.35?.51:1))
  // Groundcover clumps gather around the foot of the rocks, away from paving.

  for(const [x,z,w,h] of beds){
    cell(x,z)
    let mid=bark.vertex(foot(x,z,.082),UP,paint(0x546a40))
    count(44,i=>{
      let a=i*TAU/44
      const u=x+w*cos(a),v=z+h*sin(a)
      let idx=bark.vertex(foot(u,v,.021),UP,paint(0x53623b,rand(.58,1)))
      bark.i.push(mid,mid+1+(i+1)%44,idx)
    })
    count(70,i=>{
      let a=i*TAU/70, u=x+w*cos(a),v=z+h*sin(a)
      stone(u,.34,v,rand(.21,.4),rand(.145,.29),rand(.18,.36))
    })
  }
  function bed(x,z){
    if((abs(x)<16&&z>29)||(abs(x+40)<11&&abs(z+36)<7))
      return beds.some(([u,v,w,d])=>((x-u)/w)**2+((z-v)/d)**2<.96)
    if(abs(x-10)<11&&abs(z+31)<6.5||abs(x-42)<6.5&&abs(z+35)<5||abs(x)<4&&z>23)return false
    return true
  }
  function shrub(x,z,size,id){
    cell(x,z)
    const p=foot(x,z), c=paint(id===7?0xe6e7c7:id===15?0xcbea9a:id===12?0x81a652:r()<.37?0x789248:0x70965d,rand(.68,1.3))
    const n=id===6?3:id===5||id===15?11:6
    for(let i=0;i<n;i++){
      let a=i*2.399
      const base=add(p,polar(a,rand(-.24,.22)*size))
      spray(id,base,a,rand(.68,1.33)*size,rand(.18,.66)*size,rand(.52,1.2)*size,tint(c,rand(.61,1.12)),size*.072,small)
    }
  }
  count(3500,i=>{
    let x=rand(-55,55),z=rand(-45,45)
    if(!bed(x,z)||!clear(x,z,.16))return
    if(i%9===0){cell(x,z);stone(x,ground(x,z)-.2,z,.55,rand(.48,1.23),rand(.32,.71),0)}
    let y=rand(.34,1.42)
    if(i%4===0)shrub(x,z,y,r()<.14?15:5)
    for(let k=0;k<5;k++){
      let u=x+rand(-1,1),v=z+rand(-1,1)
      if(bed(u,v)&&clear(u,v,.12))shrub(u,v,rand(.13,.58),r()<.11?7:r()<.24?12:6)
    }
  })
  for(let [x,z,w,d] of beds){
    count(154,i=>{
      let u=x+rand(-w,w),v=z+rand(-d,d)
      if(bed(u,v))shrub(u,v,rand(.21,.99),[6,12,5,6,7,15,12][i%7])
    })
  }
  for(let [x,z] of [[-5.45,34.3],...plantings.maple]){
    cell(x,z)
    count(174,()=>{
      let a=spin(),p=polar(a,rand(.31,5.7))
      let u=x+p.x,v=z+p.z,s=rand(.061,.162)
      if(wet(u,v)||abs(u)>55.8||abs(v)>45.8)return
      let q=foot(u,v,nearby(u,v,stripPaths,1.6)?.044:(abs(u)<16&&v>29?.016:.009))
      let b=spin()
      sheet(10,q,add(q,polar(b,s,.007)),polar(b+PI/2,s),paint(r()<.63?0xd64821:0xff9835,rand(.51,1.23)),0,0,small)
    })
  }
  function lotus(x,z,y,s){
    const root=V(x,.006,z), bud=V(x,y,z)
    tube([root,bud],[.011,.008],paint(0x638139),4)
    for(let j=0;j<17;j++){
      let a=j*2.399, f=j/17,b=polar(a+PI/2,s*(.36-.16*f))
      let mid=add(bud,polar(a,s*(.55-f*.31),s*(.14+f*.38)))
      let tip=add(bud,polar(a,s*(1.04-f*.86),s*(.39+.75*f)))
      let n=polar(a,-.58,.81),c=paint(0xffa7d0,rand(1.04,1.51))
      let i=bark.vertex(bud,n,paint(0xfec990))
      bark.vertex(add(mid,b),n,c)
      bark.vertex(add(mid,UP,-s*.084),n,paint(0xfff1e4,1.36))
      bark.vertex(add(mid,b,-1),n,c)
      let lip=mid.clone().lerp(tip,.61)
      bark.vertex(add(lip,b,.66),n,c)
      bark.vertex(add(lip,UP,-s*.072),n,paint(0xffdfed,1.31))
      bark.vertex(add(lip,b,-.66),n,c)
      bark.vertex(tip,n,paint(0xf778ad))
      bark.i.push(i,i+1,i+2,i,i+2,i+3,i+4,i+7,i+5,i+5,i+7,i+6)
      bark.quad(i+1,i+4,i+5,i+2);bark.quad(i+2,i+5,i+6,i+3)
    }
  }
  for(let [u,v] of plantings.lotus){
    cell(u,v)
    count(57,i=>{
      let a=spin(),f=sqrt(r()), x=u+cos(a)*f*3.2,z=v+sin(a)*f*1.92
      if(!wet(x,z))return
      let y=rand(.027,.164),s=rand(.31,.86),b=spin()
      let p=V(x,y,z),tilt=polar(b,s/2,rand(-.04,.04))
      sheet(13,add(p,tilt,-1),add(p,tilt),polar(b+PI/2,s),paint(0x5e964d,rand(.55,1.44)),.013,0,foliage,.82)
      if(i%7===0)lotus(x+.09,z,y+rand(.18,.49),rand(.136,.25))
    })
  }
  // Fill bare terminal forks where a low camera sees the crown against the moon.
  for(const {x,z,head,crown,h,col,willow} of crowns){
    cell(x,z)
    const kind=willow||h<4.4?11:2
    count(kind===11?9:12,i=>{
      let a=i*2.3999
      let start=head.clone().lerp(crown,rand(.15,1))
      let end=add(start,polar(a,h*rand(.13,.26),h*rand(-.017,.182)))
      sheet(kind,start,end,polar(a+PI/2,h*.21),tint(col,rand(.54,1.24)),.079)
    })
  }
  // The back courtyard has small rock-bordered root wells in the paving.
  for(let [x,z,w,h] of [[-47,-39,2.62,1.9],[-33.5,-40,2.23,1.61],[-35.4,-31.7,1.97,1.63]]){
    cell(x,z)
    const mid=bark.vertex(foot(x,z,.089),UP,paint(0x485632))
    count(25,i=>{
      const a=i*TAU/25,u=x+w*cos(a),v=z+h*sin(a)
      let idx=bark.vertex(foot(u,v,.035),UP,paint(0x62743e))
      bark.i.push(mid,mid+1+(i+1)%25,idx)
    })
    count(29,i=>{
      let a=i*TAU/29
      stone(x+w*cos(a),.34,z+h*sin(a),rand(.24,.41),rand(.18,.33),rand(.26,.44))
      shrub(x+cos(a)*w*rand(.3,.86),z+sin(a)*h*rand(.35,.86),rand(.32,.95),i%4===1?12:5)
    })
    if(x===-33.5)count(14,()=>bamboo(x+rand(-1.49,1.49),z+rand(-1,1),rand(3.12,6.73)))
  }
  for(let [x,z] of [[-5.1,33.67],...plantings.maple]){
    cell(x,z)
    count(11,()=>{
      let a=spin(),p=polar(a,rand(.55,3.8))
      let u=x+p.x,v=z+p.z,s=rand(.085,.163)
      if(abs(u)>55.6||abs(v)>45.6)return
      let q=foot(u,v,.11)
      let b=spin(),speed=-1-r()*38
      sheet(10,q,add(q,polar(b,s,.041)),polar(b+PI/2,s),paint(r()<.56?0xf63f18:0xff9e3b,rand(1.12,2)),speed,speed,small)
    })
  }
  const clock={value:0}
  const rough=weathering()
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // Blend all three projections at recesses in the rock. Use the resulting
  // height gradient in screen space to break up large smooth shaded faces.
  solid.onBeforeCompile=shader=>{
    shader.uniforms.fissures={value:rough}
    const shared='varying vec3 stony; varying vec3 faceWeights;\n'
    shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stony = position * ((color.r>1.22*color.g && color.b<color.g) ? vec3(1.44,.23,1.44) : vec3(.47));
      faceWeights = normal*normal;
    `)
    shader.fragmentShader=shared+'uniform sampler2D fissures;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 faceN=normalize(cross(dFdx(stony),dFdy(stony)));
        vec3 wts=mix(faceWeights,faceN*faceN,.56);
        wts*=wts;
        wts/=max(dot(wts,vec3(1.)),.0001);
        vec3 aggregate = texture2D(fissures,stony.yz).rgb*wts.x
          +texture2D(fissures,stony.xz).rgb*wts.y+texture2D(fissures,stony.xy).rgb*wts.z;
        diffuseColor.rgb *= aggregate*1.14;
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal+.78*vec3(dFdx(aggregate.g),dFdy(aggregate.g),0.));
      `)
  }
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:sprays(),alphaTest:.28})
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.inkTime=clock
    shader.vertexShader='uniform float inkTime; attribute float sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=position.x*.59+position.z*.74;
      float wind=sin(inkTime*1.37+phase)+.37*sin(2.37*inkTime+position.y*.95-phase*.63);
      if(sway>=0.0){
        transformed.xz+=vec2(.84,.47)*wind*sway;
      }else{
        float age=fract(inkTime*.085-sway);
        float drift=sway+age*21.;
        transformed.y+=(1.-age)*3.18+.043*sin(drift)+.052*sin(5.*drift)*uv.x;
        transformed.xz+=.28*vec2(sin(drift),cos(drift*.83));
      }
    `)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
      .replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;','sampledDiffuseColor.rgb /= max(.44, sampledDiffuseColor.a); diffuseColor *= sampledDiffuseColor;'))
  }
  for(let [key,list] of batches)list.forEach((b,k)=>{
    if(!b.i.length)return
    const m=new T.Mesh(b.geometry(),k===0?solid:leaves)
    m.name=['山石枝干','草木','地被'][k]+' '+key
    m.receiveShadow=true;m.castShadow=k<2
    if(k===2)m.layers.set(1)
    ctx.scene.add(m)
  })
  batches.clear()
  return (_,time)=>{clock.value=time}
}
