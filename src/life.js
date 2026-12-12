import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {wet,ground,random,plantings} from './plan.js'

const {sin,cos,hypot,PI,min,max,abs}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const turn=(a,b)=>Math.atan2(sin(b-a),cos(b-a))
const TAU=2*PI

// Reusable breadth-first flow field. Schools can separate around the island,
// and the guiding firefly can find an opening in a courtyard wall.
function field(left,top,w,h,step,open) {
  const n=w*h, mask=new Uint8Array(n),prev=new Int32Array(n),queue=new Int32Array(n)
  const cost=new Uint32Array(n)
  const X=i=>left+step*(i%w), Z=i=>top+step*Math.floor(i/w)
  const cell=(x,z)=>clamp(Math.round((x-left)/step),0,w-1)+w*clamp(Math.round((z-top)/step),0,h-1)
  for(let i=0;i<n;i++) mask[i]=open(X(i),Z(i))?1:0
  let origin=-1
  function nearest(x,z) {
    let k=cell(x,z)
    if(mask[k])return k
    let d=Infinity
    for(let i=0;i<n;i++){
      if(!mask[i])continue
      const d2=(X(i)-x)**2+(Z(i)-z)**2
      if(d2<d){d=d2;k=i}
    }
    return k
  }
  function trace(x,z) {
    const root=nearest(x,z)
    if(root===origin)return root
    origin=root
    prev.fill(-1)
    queue[0]=root
    prev[root]=root
    cost[root]=0
    let head=0,tail=1
    while(head<tail) {
      const id=queue[head++],col=id%w
      for(let dz=-w;dz<=w;dz+=w)for(let dx=-1;dx<=1;dx++) {
        const next=id+dz+dx
        if(!mask[next]||col+dx<0||col+dx>=w)continue
        if(dx&&dz&&(!mask[id+dx]||!mask[id+dz]))continue
        // Prefer straight steps to gratuitous diagonal detours on a tie.
        const distance=cost[id]+(dx&&dz?141:100)
        if(prev[next]!==-1&&cost[next]<=distance)continue
        if(prev[next]===-1)queue[tail++]=next
        cost[next]=distance
        prev[next]=id
      }
    }
    return root
  }
  function visible(x,z,k) {
    const dx=X(k)-x,dz=Z(k)-z,n=Math.ceil(hypot(dx,dz)*2.5/step)
    for(let j=1;j<=n;j++)if(!mask[cell(x+dx*j/n,z+dz*j/n)])return false
    return true
  }
  return {X,Z,prev,cell,mask,nearest,trace,visible}
}

// A tapered body, forked caudal fin, pectoral, pelvic and dorsal fins.
// The entire school shares a draw call. Body bend and pattern vary per fish.
function carpMesh(count) {
  const pos=[],shape=[],idx=[]
  function point(x,y,z,k=0){pos.push(x,y,z);shape.push(k,x,z)}
  function quad(a,b,c,d){idx.push(a,b,c,c,d,a)}
  const rings=25, steps=14
  for(let i=0;i<=rings;i++) {
    const u=i/rings, r=Math.pow(sin(PI*u),.59)*(1.35-.85*u)+.11*u
    for(let j=0;j<steps;j++) {
      const a=TAU*j/steps
      point(.415-u*.72,.104*r*cos(a)-.014*u,.088*r*sin(a))
      if(i){const k=(i-1)*steps+j,l=(i-1)*steps+(j+1)%steps;quad(k,l,l+steps,k+steps)}
    }
  }
  function fin(points){
    const k=pos.length/3
    points.forEach(p=>point(...p,1))
    for(let i=2;i<points.length;i++)idx.push(k,k+i-1,k+i)
  }
  for(const s of [-1,1]){
    fin([[.19,.009,s*.07],[.046,-.006,s*.17],[-.009,-.011,s*.154],[.036,-.014,s*.087]])
    fin([[-.06,-.014,s*.051],[-.18,-.038,s*.102],[-.20,-.039,s*.081],[-.14,-.03,s*.047]])
    // Subdivide the fork all the way back to the peduncle. Its root and
    // the last body rings now bend together, even on a fast turn.
    for(let i=0;i<=9;i++){
      const t=i/9, x=-.255-.26*t
      const low=max(0,(t-.48)*1.53), high=.035+.966*t
      const k=pos.length/3
      for(let j=0;j<3;j++){
        const v=low+(high-low)*j*.5
        point(x,-.014+s*v*.097,s*(v*.061+.008*sin(PI*t)),1)
        if(i&&j)quad(k+j-4,k+j-3,k+j,k+j-1)
      }
    }
    for(let layer=0;layer<2;layer++){
      const k=pos.length/3
      const r=layer?.009:.016
      for(let j=0;j<10;j++) {
        const a=j*TAU/10
        point(.335+r*sin(a),.047+r*.64*cos(a)+layer*.002,s*(.053+r*.78*cos(a)+.002*layer),layer?2:3)
        if(j>1)idx.push(k,k+j-1,k+j)
      }
    }
  }
  fin([[.125,.084,0],[.024,.15,0],[-.198,.038,0],[-.07,.059,0]])
  const geo=new T.BufferGeometry()
  const attr=a=>new T.Float32BufferAttribute(a,3)
  geo.setAttribute('position',attr(pos))
  geo.setAttribute('form',attr(shape));geo.setIndex(idx);geo.computeVertexNormals()
  const phase=new T.InstancedBufferAttribute(new Float32Array(count*2),2)
  geo.setAttribute('swim',phase)
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{time:{value:0},lightPosition:{value:V()}},
    vertexShader:`
      attribute vec3 form;
      attribute vec2 swim;
      uniform float time;
      varying vec3 p,n,w;
      varying float kind,id;
      void main(){
        p=position;
        kind=form.x; id=swim.x;
        vec3 q=p;
        float along=clamp(.34-p.x,0.,1.);
        q.z+=sin(swim.y+along*7.)*along*along*.186+.009*sin(swim.y);
        if(kind>.5&&kind<1.5&&p.x>-.21)q.y+=.011*cos(swim.y*1.67+along*10.);
        n=normalize(mat3(instanceMatrix)*normal);
        w=(instanceMatrix*vec4(q,1.)).xyz;
        w.xz+=.012*vec2(cos(w.z*9.+time*2.),sin(w.x*10.+time*1.3));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`
      uniform vec3 lightPosition;
      uniform float time;
      varying vec3 p,n,w;
      varying float kind,id;
      void main(){
        float style=mod(id,5.);
        vec3 pearl=vec3(.86,.8,.67),red=vec3(.98,.133,.026),gold=vec3(.97,.51,.08);
        // Broken edges keep the two sides of a marking continuous over the back.
        float shape=sin(p.x*25.+p.z*11.+id)+.6*cos(p.z*38.-id*3.)+.34*sin(15.*p.x-p.z*28.+id)+.12*sin(p.z*142.+p.x*83.);
        vec3 c=mix(pearl,style<1.?gold:red,smoothstep(-.15,.01,shape+.09));
        if(style>3.) c=mix(gold,red,.18+shape*.08);
        if(style>1.&&style<4.) c=mix(c,vec3(.031,.037,.056),smoothstep(1.09,1.24,sin(p.z*37.+id)+.72*cos(p.x*39.-id)));
        if(kind<.5){
          vec2 s=p.xz*vec2(42.,65.);
          s.x+=.5*floor(s.y);
          c*=.896+.104*smoothstep(.24,.44,length(fract(s)-.5));
        }else if(kind<1.5){
          float ray=cos(atan(abs(p.z),p.x+.235)*41.);
          c=mix(c,pearl,.61)*(.74+.11*ray);
        }
        else c=kind<2.5?vec3(.009):gold;
        float nearLamp=1./(1.+.14*dot(lightPosition-w,lightPosition-w));
        float gleam=.025*sin((w.x-w.z)*17.+time*2.+sin(w.z*8.));
        float distanceToEye=length(cameraPosition-w);
        vec3 tint=c*(vec3(.46,.6,.68)+vec3(.5,.24,.12)*nearLamp)*(.72+.26*abs(n.y)+gleam);
        gl_FragColor=vec4(mix(tint,vec3(.016,.053,.072),smoothstep(6.,30.,distanceToEye)),1.);
      }`
  })
  const mesh=new T.InstancedMesh(geo,mat,count)
  mesh.name='锦鲤 · 游鳞'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false; mesh.layers.set(1)
  return mesh
}

function school(ctx,rand) {
  const {player,scene,friends}=ctx
  const water=field(-43,-24,121,71,.61,(x,z)=>wet(x,z)&&wet(x-.42,z)&&wet(x+.42,z)&&wet(x,z-.42)&&wet(x,z+.42))
  const {X,Z,prev,mask,cell}=water
  const anchors=[[-5,11],[14,7],[-16,5],[-28,2],[-15,-12],[13,-11],[0,-17],[21,-3]]
  const mesh=carpMesh(anchors.length*3), tmp=new T.Object3D()
  const swim=mesh.geometry.getAttribute('swim')
  scene.add(mesh)
  const fish=Array.from({length:mesh.count},(_,i)=>{
    const a=anchors[i%anchors.length],x=a[0]+rand()*5-2.5,z=a[1]+rand()*5-2.5
    const k=water.nearest(x,z)
    return {x:X(k),z:Z(k),yaw:TAU*rand(),speed:.3,beat:rand()*TAU,scale:.72+rand()*.54,depth:-.23-rand()*.13}
  })
  let epoch=ctx.epoch,last=player.clone(), still=0, refresh=0, target=-1, near=0
  function move(dt,t) {
    if(epoch!==ctx.epoch){epoch=ctx.epoch;still=0;target=-1;refresh=0}
    const v=dt>0?player.distanceTo(last)/dt:0
    last.copy(player)
    const nearby=player.y<1.69
    if((refresh-=dt)<=0){
      refresh=.22
      if(nearby||friends.has('koi')) {
        const k=water.nearest(player.x,player.z)
        near=hypot(X(k)-player.x,Z(k)-player.z)
        if(near<=1.54||friends.has('koi'))target=water.trace(player.x,player.z)
      }else near=Infinity
    }
    const quiet=nearby&&near<=1.54&&v<.52
    still=quiet?still+dt:max(0,still-3*dt)
    if(still>=3.2&&!friends.has('koi'))ctx.friend('koi')
    const shoal=target>=0&&(friends.has('koi')||still>.42)
    mesh.material.uniforms.time.value=t
    mesh.material.uniforms.lightPosition.value.copy(player)
    for(let i=0;i<fish.length;i++) {
      const f=fish[i]
      let angle=f.yaw, speed=.36+.22*cos(t*.75+i*5),turnRate=1.33
      let k=cell(f.x,f.z)
      if(!mask[k])k=water.nearest(f.x,f.z)
      if(shoal&&prev[k]!==-1){
        const dist=hypot(f.x-X(target),f.z-Z(target))
        const u=t*(.42+(i%6)*.042)*(i%5===0?-1:1)+i*2.4
        const r=.84+(i%7)*.36
        let aim=k
        if(water.visible(f.x,f.z,target))aim=target
        else for(let j=0;j<5&&prev[aim]!==-1;j++)aim=prev[aim]
        if(dist<5.3){
          const m=cell(X(target)+r*cos(u),Z(target)+r*sin(u))
          if(mask[m])aim=m
        }
        let dx=X(aim)-f.x,dz=Z(aim)-f.z
        for(const o of fish)if(o!==f){
          const x=f.x-o.x,z=f.z-o.z,d2=x*x+z*z
          if(d2<.64){
            const strength=.78/(d2+.084)-1
            dx+=x*strength;dz+=z*strength
          }
        }
        angle=Math.atan2(dz,dx)
        speed=clamp(hypot(dx,dz)*.83,.31,dist>6?2.7:1.82)
        turnRate=3
      } else {
        angle+=.64*sin(t*.72+i*31)+.24*cos(t*1.8+i)
        if(!mask[cell(f.x+cos(f.yaw)*1.64,f.z+sin(f.yaw)*1.64)])
          angle=f.yaw+(i%2===0?1.65:-1.65)
      }
      f.yaw+=clamp(turn(f.yaw,angle),-turnRate*dt,turnRate*dt)
      f.speed+=(speed-f.speed)*(1-Math.exp(-3*dt))
      const x=f.x+cos(f.yaw)*dt*f.speed,z=f.z+sin(f.yaw)*dt*f.speed
      if(mask[cell(x,z)]) {f.x=x; f.z=z}
      else {f.yaw+=(i%2===0?1:-1)*dt*4.9; f.speed*=.95}
      f.beat+=dt*(3.3+f.speed*4.6)
      swim.setXY(i,i,f.beat)
      tmp.position.set(f.x,f.depth+.028*sin(t+i*4.3),f.z)
      tmp.rotation.set(.07*sin(f.beat),-f.yaw,.039*cos(.72*t+i))
      tmp.scale.setScalar(f.scale)
      tmp.updateMatrix()
      mesh.setMatrixAt(i,tmp.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true; swim.needsUpdate=true
  }
  return move
}

// One set of geometry shared by all the egrets. Model axes are +X forward,
// +Z to the right. The head tucks on take-off and the legs stream behind.
function egretParts() {
  const plumage=0xf4f4ed, cream=0xfffff7, silver=0xcbd5db, ink=0x171b21
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x080e16})
  const pieces=[]
  function add(g,color) {
    const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<a.length;i+=3)c.toArray(a,i)
    g.setAttribute('color',new T.BufferAttribute(a,3))
    pieces.push(g)
  }
  function oval(color,x,y,z,rx,ry,rz,theta=0,yaw=0) {
    add(new T.SphereGeometry(1,12,8).scale(rx,ry,rz).rotateZ(theta).rotateY(yaw).translate(x,y,z),color)
  }
  function taper(color,a,b,r1,r2) {
    const d=b.clone().sub(a)
    const g=new T.CylinderGeometry(r2,r1,d.length(),7)
    const m=a.clone().lerp(b,.5)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
    add(g.translate(m.x,m.y,m.z),color)
  }
  function part() {
    const geom=mergeGeometries(pieces)
    pieces.length=0
    return ()=>new T.Mesh(geom,material)
  }
  oval(plumage,0,0,0,.27,.132,.119,.25)
  oval(cream,.149,.059,0,.122,.115,.092,.48)
  for(let i=-2;i<=2;i++)oval(silver,-.246,-.049,i*.022,.15,.018,.028,.086,i*.08)
  for(const side of [-1,1]){
    oval(plumage,-.025,.027,.074*side,.244,.098,.052,.12)
    for(let i=0;i<8;i++){
      const v=i/7
      oval(i%2?plumage:silver,-.159+.081*v,.08-.131*v,(.087+.019*sin(v*PI))*side,
        .207-.076*v,.023,.016,.285-.34*v,-.067*side)
    }
    oval(cream,.012,.047,.089*side,.19,.073,.047,.24)
    // The thin back plumes of an egret hang free of the folded primaries.
    for(let i=0;i<5;i++) {
      const a=V(.018,.119,.024*side), b=V(-.261,.093-.009*i,(.071+.01*i)*side)
      taper(cream,a,b,.012,.008)
      taper(cream,b,V(-.418+.014*i,.032-.009*i,(.089+.009*i)*side),.008,.0007)
    }
  }
  const body=part()
  oval(cream,0,0,0,.094,.064,.061,-.16)
  taper(0xd48a2c,V(.05,-.01,0),V(.285,-.033,0),.029,.001)
  taper(0x8f5a25,V(.057,-.016,0),V(.276,-.036,0),.017,.0005)
  for(const s of [-1,1]) {
    oval(0xdeb349,.042,.008,.049*s,.019,.017,.009)
    oval(ink,.045,.008,.055*s,.009,.011,.006)
    taper(plumage,V(0,.043,.009*s),V(-.195,.002,.036*s),.013,.001)
  }
  const head=part()
  for(const s of [-1,1]) {
    taper(ink,V(0,0,.051*s),V(-.06,-.23,.058*s),.016,.011)
    taper(ink,V(-.06,-.23,.058*s),V(-.003,-.59,.067*s),.011,.007)
    oval(ink,-.06,-.23,.058*s,.017,.021,.016)
    for(let i=-1;i<=1;i++)
      taper(0xbb8a35,V(-.003,-.59,.067*s),V(.111,-.605,.067*s+.049*i),.009,.002)
  }
  const legs=part()
  oval(cream,.042,.012,.19,.173,.054,.265,.08,-.14)
  for(let i=0;i<10;i++) {
    const u=i/9
    oval(i%2?plumage:silver,-.091,.003,.036+.324*u,.186-.044*u,.02,.051,.034,.3+.17*u)
  }
  const elbow=part()
  oval(cream,.039,.012,.094,.118,.041,.165,.06,.32)
  for(let i=0;i<11;i++) {
    const u=i/10, length=.40+.07*sin(PI*u)-.19*u
    const a=.06+u*1.32
    oval(i%2?plumage:0xdbe3e6,.08-.5*length*sin(a),-.012*u,.039+.5*length*cos(a),.049,.013,.5*length,0,-a)
  }
  const wrist=part()
  // A continuous S-shaped loft avoids seams where the neck changes direction.
  const spine=new T.CatmullRomCurve3([V(-.021,-.028),V(.052,.043),
    V(.071,.125),V(-.01,.27),V(.006,.348),V(.094,.391)])
  const tube=new T.TubeGeometry(spine,31,1,12,false)
  const a=tube.attributes.position
  for(let i=0;i<a.count;i++){
    const u=Math.floor(i/13)/31,p=spine.getPointAt(u)
    const r=.033+.048*(1-u)**2
    a.setXYZ(i,p.x+(a.getX(i)-p.x)*r,p.y+(a.getY(i)-p.y)*r,a.getZ(i)*r)
  }
  tube.computeVertexNormals()
  add(tube,cream)
  const neck=part()
  return {body,head,legs,elbow,wrist,neck}
}

// A faint double wake marks each bird's contact with the water. On launch
// the last circle expands and fades in place, instead of chasing the bird.
function wakes(scene,flock){
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec2 st;
      varying vec2 state;
      attribute vec2 phase;
      void main(){
        st=uv*2.-1.;
        state=phase;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 st;
      varying vec2 state;
      void main(){
        float r=length(st);
        float phase=r*29.-time*3.85+state.x+.29*sin(st.y*26.+time);
        float crest=pow(.5+.5*cos(phase),6.);
        vec3 tint=mix(vec3(.001,.009,.014),vec3(.16,.31,.39),crest);
        float alpha=(.12+.13*crest)*(1.-smoothstep(.18,.96,r));
        gl_FragColor=vec4(tint,state.y*alpha);
      }`
  })
  const geo=new T.PlaneGeometry(1.34,1.34).rotateX(-PI*.5)
  const phase=new T.InstancedBufferAttribute(new Float32Array(flock.length*2),2)
  geo.setAttribute('phase',phase)
  const rings=new T.InstancedMesh(geo,material,flock.length)
  rings.name='浅滩 · 鹭迹'
  rings.layers.set(1); rings.frustumCulled=false;rings.renderOrder=3
  scene.add(rings)
  const m=new T.Matrix4()
  return t=>{
    material.uniforms.time.value=t
    for(let i=0;i<flock.length;i++){
      const b=flock[i],landing=b.flight&&b.elapsed>b.flight-.26
      const p=b.flight?(landing?b.dest:b.start):b.pivot.position
      const fade=landing?1-(b.flight-b.elapsed)/.26:b.flight?clamp(1-b.elapsed*.71):1
      const size=b.flight&&!landing?1+b.elapsed*.47:1
      m.makeScale(size,1,size);m.setPosition(p.x,.016,p.z)
      rings.setMatrixAt(i,m);phase.setXY(i,3.8*i,fade)
    }
    rings.instanceMatrix.needsUpdate=phase.needsUpdate=true
  }
}

function egrets(ctx) {
  const {scene,player,friends}=ctx
  const parts=egretParts()
  const perches=[[1.45,15.82],[-18,12.61],[-29,7.3],[14,-19],[21.6,-9.5],[-8.6,14.2],[-24.6,-14.3],[21.7,10.2],[8,-13],[-4.4,-4.3],[.3,1.2],[10.7,-1.66]]
  const flock=[0,1,2,3,4].map((slot,i)=>{
    const pivot=new T.Group(), body=parts.body(), head=parts.head(), neck=parts.neck(), legs=parts.legs()
    pivot.name='白鹭'
    const [x,z]=perches[slot]
    pivot.position.set(x,.5,z)
    pivot.rotation.y=.47+i*2.27
    pivot.scale.setScalar(1.16+i*.023)
    scene.add(pivot)
    pivot.add(body,neck,head,legs)
    neck.position.set(.189,.085,0)
    legs.position.set(-.05,-.05,0)
    const wings=[-1,1].map(s=>{
      const hinge=new T.Group(),arm=parts.elbow(),hand=parts.wrist()
      hinge.scale.z=s; hinge.position.set(.02,.069,.072*s)
      pivot.add(hinge); hinge.add(arm); arm.add(hand); hand.position.set(-.006,.006,.357)
      return {hinge,arm,hand}
    })
    return {pivot,wings,neck,head,legs,slot,start:V(),dest:V(),arc:V(),flight:0,elapsed:0}
  })
  const ripple=wakes(scene,flock)
  let epoch=ctx.epoch,flushes=0,cool=0
  function startle(b) {
    const from=b.pivot.position
    let best=-Infinity, next=b.slot
    for(let j=0;j<perches.length;j++){
      if(flock.some(o=>o.slot===j))continue
      const [x,z]=perches[j],d=hypot(x-from.x,z-from.z)
      const score=min(15,hypot(player.x-x,player.z-z))-abs(13-d)
      if(score>best){best=score;next=j}
    }
    b.slot=next
    b.start.copy(from)
    b.dest.set(perches[next][0],.5,perches[next][1])
    b.arc.subVectors(b.dest,b.start)
    b.flight=1.65+b.arc.length()*.16; b.elapsed=0
    b.arc.set(-b.arc.z,0,b.arc.x).normalize().multiplyScalar(1.85)
    cool=1.45
    if(++flushes>=3)ctx.friend('egret')
  }
  function update(dt,t){
    if(epoch!==ctx.epoch){
      epoch=ctx.epoch;flushes=0;cool=0
      flock.forEach((b,i)=>{
        b.slot=i;b.flight=0;b.elapsed=0
        b.pivot.position.set(perches[i][0],.5,perches[i][1])
        b.pivot.rotation.set(0,.47+i*2.27,0)
      })
    }
    cool-=dt
    for(let i=0;i<flock.length;i++) {
      const b=flock[i],{pivot,legs,head,neck,wings}=b,p=pivot.position
      const d=p.distanceTo(player)
      if(!b.flight&&cool<=0&&d<4.1&&!friends.has('egret'))startle(b)
      let air=0, stretch=0
      if(b.flight) {
        b.elapsed+=dt
        const u=min(1,b.elapsed/b.flight), f=u*u*(3-2*u)
        const arc=sin(PI*f)
        const lift=sin(PI*u)**1.24
        air=clamp(min(u,1-u)*8)
        stretch=clamp(min(u,1-u)*4)
        p.lerpVectors(b.start,b.dest,f).addScaledVector(b.arc,arc)
        p.y+=lift*(3.84+.66*sin(i))+.083*air*cos(t*11.7+i)
        const yaw=-Math.atan2(b.dest.z-b.start.z+PI*b.arc.z*cos(PI*f),b.dest.x-b.start.x+PI*b.arc.x*cos(PI*f))
        pivot.rotation.y+=clamp(turn(pivot.rotation.y,yaw),-dt*6.3,dt*6.3)
        pivot.rotation.order='YXZ'
        pivot.rotation.z=stretch*(.34*cos(PI*u)-.19)
        pivot.rotation.x=.159*arc
        if(u===1)b.flight=0
      } else {
        p.y=.5+sin(t*2.4+i)*.007
        if(friends.has('egret')&&d<6.5) {
          const a=-Math.atan2(player.z-p.z,player.x-p.x)
          pivot.rotation.y+=clamp(turn(pivot.rotation.y,a),-dt*.78,dt*.78)
        }
      }
      legs.rotation.z=-stretch*1.43
      const fish=(.5+.5*cos(.66*t+i*3))**14*(1-stretch)*(d<3?0:1)
      neck.rotation.z=-.135+.079*sin(t*1.48+i)-.73*stretch-2.01*fish
      neck.scale.y=1-.51*stretch
      head.position.set(.094,.391*neck.scale.y,0)
      head.position.applyQuaternion(neck.quaternion).add(neck.position)
      head.rotation.z=-.11-1.2*fish+.063*sin(2*t+i)
      head.rotation.y=.4*sin(t*1.31+i)*(1-air)
      for(const {hinge,arm,hand} of wings){
        hinge.visible=air>.015
        if(hinge.visible) {
          const beat=t*11.7+i*.25
          hinge.scale.x=.56+.44*air
          hinge.scale.y=air
          hinge.scale.z=Math.sign(hinge.scale.z)*(.14+.86*air)
          arm.rotation.x=-.21-.63*sin(beat)
          hand.rotation.x=.48*cos(beat)+.29
          hand.rotation.y=-1.25*(1-air)-.17*cos(beat)
        }
      }
    }
    ripple(t)
  }
  return update
}

// Analytical linear-space glow. No low-alpha CPU gradients or textures.
// Instances have a world-size core with a small screen-space floor.
function glowCloud(scene,count) {
  const geo=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(2,2)
  geo.setIndex(quad.index)
  geo.setAttribute('position',quad.attributes.position)
  const pos=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  const color=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('centerRadius',pos)
  geo.setAttribute('radiance',color)
  const material=new T.ShaderMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 centerRadius;
      attribute vec4 radiance;
      varying vec2 st;
      varying vec4 c;
      void main(){
        st=position.xy;
        vec4 eye=viewMatrix*vec4(centerRadius.xyz,1.);
        float d=-eye.z;
        c=radiance;
        c.rgb*=smoothstep(.34,1.29,d)*(1.-smoothstep(31.,52.,d));
        eye.xy+=st*min(centerRadius.w+.0025*d,.11*d);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 st; varying vec4 c;
      void main(){
        float d=dot(st,st);
        float core=1.-smoothstep(.002,.020,d);
        float halo=.143*exp(-30.*d)+.020*exp(-5.*d);
        gl_FragColor=vec4(c.rgb*(core+halo*c.a),1.);
      }`
  })
  const cloud=new T.Mesh(geo,material)
  cloud.name='流萤'
  cloud.frustumCulled=false
  cloud.renderOrder=5
  cloud.layers.set(1)
  scene.add(cloud)
  let used=0
  return {
    put(p,r,red,g,b,halo=1) {
      pos.setXYZW(used,p.x,p.y,p.z,r)
      color.setXYZW(used++,red,g,b,halo)
    },
    flush(){
      geo.instanceCount=used; used=0
      pos.needsUpdate=color.needsUpdate=true
    }
  }
}

function trail(scene,n) {
  const geo=new T.BufferGeometry(),idx=[]
  const pos=new T.BufferAttribute(new Float32Array(6*n),3).setUsage(T.DynamicDrawUsage)
  const next=new T.BufferAttribute(new Float32Array(6*n),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(4*n),2)
  for(let i=0;i<n;i++) {
    const k=i*2,u=i/(n-1)
    uv.setXY(k,-1,u);uv.setXY(k+1,1,u)
    if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('other',next)
  geo.setAttribute('uv',uv)
  geo.setIndex(idx)
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 other;
      varying vec2 st;
      void main(){
        vec4 a=viewMatrix*vec4(position,1.);
        vec4 b=viewMatrix*vec4(other,1.);
        vec2 dir=a.xy-b.xy;
        vec2 tangent=dir/max(length(dir),.00001);
        a.xy+=vec2(tangent.y,-tangent.x)*uv.x*.038*(1.-uv.y*.8);
        st=uv;
        gl_Position=projectionMatrix*a;
      }`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        float f=exp(-12.*st.x*st.x)+.18*exp(-3.*st.x*st.x);
        gl_FragColor=vec4(vec3(.56,.96,.38)*f*pow(1.-st.y,1.6),1.);
      }`
  })
  const m=new T.Mesh(geo,mat)
  m.name='引路 · 萤迹';m.visible=false;m.layers.set(1);m.frustumCulled=false;m.renderOrder=4
  scene.add(m)
  function draw(points){
    m.visible=!!points
    if(!points)return
    for(let i=0;i<n;i++){
      const a=points[i],b=points[i+1]||points[i-1]
      for(let j=i*2;j<=i*2+1;j++) {
        pos.setXYZ(j,a.x,a.y,a.z)
        next.setXYZ(j,b.x,b.y,b.z)
      }
    }
    pos.needsUpdate=next.needsUpdate=true
  }
  return draw
}

function guideField(blocks){
  const grid=field(-56,-46,225,185,.5,(x,z)=>abs(x)<55.7&&abs(z)<45.7)
  const {X,Z,mask,cell}=grid
  for(const b of blocks||[]) {
    const lo=cell(b.x1-.43,b.z1-.43),hi=cell(b.x2+.43,b.z2+.43)
    const rowEnd=Math.floor(hi/225)*225
    for(let row=Math.floor(lo/225)*225;row<=rowEnd;row+=225){
      for(let j=lo%225;j<=hi%225;j++) {
        const i=row+j, y=ground(X(i),Z(i))+1.51
        if(b.y1<y+.24&&b.y2>y-.68)mask[i]=0
      }
    }
  }
  return grid
}

function wayfinder(ctx,cloud){
  const {player,scene}=ctx
  const n=53,history=Array.from({length:n},()=>V()),draw=trail(scene,n)
  const lead=V(),wing=V(),tmp=V(),last=V()
  let current=null,graph,root=-1,sample=0,age=0
  function update(dt,t,target){
    if(!target){
      if(current)draw(null)
      current=null
      return
    }
    const goal=target.point
    if(!graph)graph=guideField(ctx.blocks)
    const {X,Z,prev,nearest,cell,mask}=graph
    if(!current||target.age<age||!last.equals(goal)){
      current=target;last.copy(goal)
      lead.copy(player);lead.y+=.27
      root=graph.trace(goal.x,goal.z)
      for(const p of history)p.copy(lead)
    }
    age=target.age
    const aerial=player.y-ground(player.x,player.z)>3.1
    // Some sights are solids (notably the tall Taihu stone). A ground route
    // ends at its closest unobstructed cell rather than inside the sculpture.
    let x=aerial?goal.x:X(root),z=aerial?goal.z:Z(root)
    const d=hypot(x-lead.x,z-lead.z)
    const gap=hypot(player.x-lead.x,player.z-lead.z)
    const speed=clamp((7.9-gap)*.54,0,1)
    if(gap>11)lead.lerp(player,clamp(dt*2))
    if(!aerial&&d>1.1&&!graph.visible(lead.x,lead.z,root)) {
      let j=cell(lead.x,lead.z)
      if(!mask[j]) j=nearest(lead.x,lead.z)
      if(prev[j]!==-1){
        let aim=j
        for(let i=0;i<12&&aim!==root;i++) {
          const next=prev[aim]
          if(i>0&&!graph.visible(lead.x,lead.z,next))break
          aim=next
        }
        x=X(aim); z=Z(aim)
      }
    }
    const dx=x-lead.x,dz=z-lead.z
    const f=min(1,dt*speed*5.46/max(.01,hypot(dx,dz)))
    lead.x+=dx*f
    lead.z+=dz*f
    const floor=ground(lead.x,lead.z)
    const height=max(floor+1.83,player.y+.41)
    lead.y+=(height-lead.y)*(1-Math.exp(-dt*4.5))
    const drift=clamp(1-speed+.5*(d<1.03),.12,.73)
    tmp.copy(lead)
    tmp.x+=drift*sin(t*3.5)
    tmp.z+=drift*cos(t*3.5)
    if(!aerial&&!mask[cell(tmp.x,tmp.z)])tmp.copy(lead)
    tmp.y+=.17*sin(t*5.1)+.137*cos(t*2.3)
    sample+=dt
    while(sample>=1/46){
      for(let i=n-1;i>0;i--)history[i].copy(history[i-1])
      sample-=1/46
    }
    history[0].copy(tmp)
    draw(history)
    cloud.put(tmp,.41,1.95,2.65,.64,.87)
    for(let i=0;i<2;i++){
      wing.copy(tmp);wing.x+=(i?1:-1)*.041;wing.y+=.052*sin(t*36)
      cloud.put(wing,.145,.66,1,.59,.7)
    }
    for(let i=2;i<n-1;i+=2){
      const a=i/n,s=(1-a)**2
      wing.copy(history[i])
      wing.x+=.222*a*sin(t*4+i*21)
      wing.z+=.168*a*cos(t*2+i*81)
      wing.y+=.189*a*sin(t*3+i*6)
      cloud.put(wing,.108*(1.34-a),s,1.36*s,.54*s,.67)
    }
  }
  return update
}

function fireflies(ctx,rand) {
  const {scene,player,friends}=ctx
  const centers=[[-3.5,34.6],[2.2,32],[3.3,23.4],[-2.4,21.1],[-11.8,22.3],
    [-37,-13],[41,-29],[33,-25],[-36,-31],[-21,-37],[10,-25],[39,1],[35,8],
    ...plantings.lotus,...plantings.willow,...plantings.maple,...plantings.plum]
  const bugs=[]
  for(const [x,z] of centers) {
    const count=7+Math.floor(rand()*6)
    for(let j=0;j<count;j++) {
      const a=TAU*rand(),r=rand()**.7*2.45
      bugs.push({
        base:V(x+cos(a)*r,ground(x,z)+.36+1.69*rand(),z+r*sin(a)),
        pos:V(),seed:rand()*100,rate:.62+.72*rand(),
        size:.095+rand()*.098,hue:.53+rand()*.37
      })
    }
  }
  const cloud=glowCloud(scene,bugs.length+60)
  const guide=wayfinder(ctx,cloud)
  const guards=Array.from({length:5},()=>V())
  const aim=V()
  let epoch=ctx.epoch,proximity=0,escorting=false
  function update(dt,t,target) {
    if(epoch!==ctx.epoch){epoch=ctx.epoch;proximity=0;escorting=false}
    let closest=Infinity,origin=null
    for(const b of bugs){
      const {base,pos,seed,rate,size,hue}=b
      if(abs(base.x-player.x)>57||abs(base.z-player.z)>57)continue
      const u=t*rate+seed
      pos.x=base.x+.616*sin(u)+.36*cos(u*1.74)
      pos.y=base.y+.27*sin(u*1.37)+.13*cos(u*2.21)
      pos.z=base.z+.63*cos(u*.83)+.29*sin(u*2.05)
      const d=player.distanceToSquared(pos)
      if(d<closest){closest=d;origin=pos}
      const pulse=.078+2.23*(.5+.5*sin(u*2.621))**3
      cloud.put(pos,size,pulse*hue,pulse,pulse*.217,.77)
    }
    if(!friends.has('fly')){
      proximity=closest<6.25?proximity+dt:max(0,proximity-dt*2)
      if(proximity>1.43)ctx.friend('fly')
    }
    if(friends.has('fly')){
      if(!escorting){
        for(const p of guards)p.copy(origin&&closest<7?origin:player)
        escorting=true
      }
      for(let i=0;i<guards.length;i++){
        const a=t*(.86+i*.061)+i*TAU/5,r=.69+.49*(i%3)
        const p=guards[i]
        aim.set(player.x+r*cos(a),player.y+.54*sin(a*2+i)+.16+.22*cos(a*3.7),player.z+r*sin(a))
        p.lerp(aim,1-Math.exp(-dt*(1.8+.62*i)))
        p.y=max(p.y,.28)
        const power=.38+1.48*(.5+.5*sin(3*a+i*.9))**2
        cloud.put(p,.135,.77*power,power,.224*power,.72)
      }
    }else escorting=false
    guide(dt,t,target)
    cloud.flush()
  }
  return update
}

export function buildLife(ctx) {
  const rand=random(1217)
  const swim=school(ctx,rand), birds=egrets(ctx),flies=fireflies(ctx,rand)
  return (dt,t,target)=>{
    swim(dt,t)
    birds(dt,t)
    flies(dt,t,target)
  }
}
