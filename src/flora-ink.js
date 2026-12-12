import * as T from 'three'
import { random } from './plan.js'

// Each cell holds a branch, not a tree. The branch tips, leaf edges and leaf
// veins are drawn separately so that the silhouettes also hold up in close-up.
export function sprays() {
  const N=512, canvas=document.createElement('canvas')
  canvas.width=canvas.height=N*4
  const g=canvas.getContext('2d')
  const r=random(339), {sin,cos,PI}=Math, turn=2*PI
  const grey=v=>'rgb('+[v,v,v].join(',')+')'
  function tile(id,paint) {
    g.save()
    g.translate((id%4)*N,(id>>2)*N)
    g.scale(2,2)
    g.beginPath();g.rect(2,2,252,252);g.clip()
    g.lineCap='round'; g.lineJoin='round'
    paint()
    g.restore()
  }
  function stem(x,y,u,v,w,c,bend=0) {
    g.strokeStyle=c;g.lineWidth=w
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+u)/2+bend,(y+v)/2,u,v);g.stroke()
  }
  function leaf(x,y,angle,len,wide,c,b=0) {
    g.save();g.translate(x,y);g.rotate(angle)
    g.fillStyle=c
    g.beginPath();g.moveTo(0,0)
    g.quadraticCurveTo(len*.45,wide+b,len,b)
    g.quadraticCurveTo(len*.35,b-wide,0,0);g.fill()
    if(wide>6)stem(0,0,len*.83,b,0.65,'rgba(255,250,180,.6)')
    g.restore()
  }
  function maple(x,y,a,h,c) {
    g.save();g.translate(x,y);g.rotate(a);g.scale(h,h)
    g.fillStyle=c;g.beginPath()
    g.moveTo(0,.18)
    for(let k=-3;k<=3;k++){
      let b=.6*k, d=1-Math.abs(k)**2*.062
      g.lineTo(sin(b-.29)*.28,-cos(b-.29)*.28)
      g.lineTo(sin(b-.19)*d*.72,-cos(b-.19)*d*.72)
      g.lineTo(sin(b)*d,-cos(b)*d)
      g.lineTo(sin(b+.19)*d*.72,-cos(b+.19)*d*.72)
    }
    g.closePath();g.fill()
    for(let k=-2;k<=2;k++)stem(0,0,sin(k*.6)*.69,-cos(k*.6)*.69,.034,'rgba(255,217,138,.66)')
    g.restore()
  }
  function flower(x,y,d) {
    const a=r()*turn
    for(let i=0;i<5;i++){
      let b=a+i*turn/5
      g.beginPath();g.ellipse(x+cos(b)*d*.57,y+sin(b)*d*.57,d*.55,d*.48,b,0,turn)
      g.fillStyle='rgb(255,'+(196+r()*55)+','+(217+r()*38)+')';g.fill()
    }
    for(let i=0;i<7;i++){
      let b=a+i*turn/7
      stem(x,y,x+cos(b)*d*.38,y+sin(b)*d*.38,.9,'#dc8656')
    }
  }
  function leafyBranch(kind) {
    for(let j=0;j<9;j++){
      let a=(j-4)*.336
      let X=127+sin(a)*(84+r()*12), Y=143-cos(a)*(85+r()*13)
      stem(128,235,X,Y,kind===4?3.4:2.3,kind===4?'#60413c':'#806e62',r()*22-11)
      for(let k=0;k<7;k++){
        let t=.24+k*.116, b=a-PI/2+(.33+r())*(k%2?1:-1)
        let x=128+(X-128)*t,y=235+(Y-235)*t
        let l=15+r()*21, u=x+cos(b)*l,v=y+sin(b)*l
        stem(x,y,u,v,1.3,kind===4?'#704336':'#988158')
        for(let i=0;i<(kind===4?2:4);i++){
          let f=1-i*.23, p=x+(u-x)*f,q=y+(v-y)*f
          let angle=b+(i%2?1:-1)*r()*1.6, ink=grey(137+77*t+r()*60)
          if(kind===0)maple(p,q,angle+PI/2,9+11*r(),ink)
          else if(kind===4){
            if(r()<.81)flower(p,q,3.4+r()*6)
            else leaf(p,q,angle,9,7,'#de7593')
          }else if(kind===2){
            for(let m=0;m<16;m++)leaf(p,q,angle-.9+r()*1.8,9+r()*17,2.2+r()*2,grey(123+r()*119))
          }else leaf(p,q,angle,9+r()*19,kind===11?3.6:7+r()*7,ink,3)
        }
      }
    }
  }
  for(let id of [0,2,4,5,11])tile(id,()=>leafyBranch(id))
  tile(1,()=>{
    for(let k=0;k<10;k++){
      let h=108+r()*130, dx=(k-5)*5, x=24+k*23, y=3
      for(let n=0;n<24;n++){
        let v=4+h*(n+1)/24, u=24+k*23+dx*(1-v/h)**2+sin(k+v*.036)*3
        stem(x,y,u,v,1,grey(168))
        if(r()<.94)leaf(u,v,PI*.5+(n%2?1:-1)*(.3+r()*.57),8+r()*15,2.3+r()*2,grey(139+r()*116))
        x=u;y=v
      }
    }
  })
  tile(3,()=>{
    for(let i=-2;i<=2;i++) {
      let b=i*.49-PI/2, l=164-23*Math.abs(i)+42*r()
      stem(128,246,128+cos(b)*l,246+sin(b)*l,2.3,'#a9a56e',8)
      for(let n=3;n<=10;n++){
        let t=n*.098, x=128+cos(b)*l*t, y=246+sin(b)*l*t
        let a=b+(n%2?1:-1)*(.3+r()*1.38)
        leaf(x,y,a,34+r()*41,4.4+r()*7,grey(140+r()*116),13)
        leaf(x,y,a-.3,27+r()*35,4+r()*6,grey(162+r()*93),12)
      }
    }
  })
  for(let id of [6,7,14])tile(id,()=>{
    for(let n=0;n<(id===6?86:30);n++){
      const x=126+(r()-.5)*(id===14?189:126),h=65+r()*(id===7?88:170)
      let a=(x-126)*.010+(r()-.5)*.92
      leaf(x,255,a-PI/2,h,id===14?4:3+r()*8,grey(89+r()*165),24*sin(a))
    }
    if(id!==6)for(let n=0;n<8;n++){
      let x=24+n*29, y=45+r()*100
      stem(128,252,x,y,1.5,'#819044',r()*39)
      if(id===7){
        for(let k=0;k<7;k++)flower(x+r()*27-13,y+r()*27-13,5+r()*5)
      }else for(let k=0;k<42;k++)leaf(x+sin(y)*k*.32,y-k*.77,-PI/2+(r()-.5)*2,8+r()*15,1+r()*3,'#ffdea8')
    }
  })
  tile(8,()=>{
    for(let i=-1;i<=1;i+=2)for(let j=0;j<86;j++){
      let t=j/86,x=128+i*(92*Math.pow(sin(PI*t),.6)+r()*5)*(r()<.07?r():1)
      stem(128,249-210*t,x,242-214*t-17*sin(t*PI),4,grey(161+r()*87))
    }
    stem(128,254,128,31,5,'#f4ffc6')
  })
  tile(9,()=>{
    g.fillStyle='#f7f7f7';g.fillRect(0,0,256,256)
    for(let i=0;i<105;i++) {
      let x=r()*256
      stem(x,0,x,256,1,'rgba(50,70,50,.10)')
    }
    for(let i=0;i<10;i++){
      let y=14+i*25
      stem(0,y,256,y,1.7,'#969574')
      stem(0,y+1,256,y+1,1.4,'#ffffe6')
    }
  })
  tile(10,()=>maple(128,157,.1,146,'white'))
  tile(12,()=>{
    for(let i=-4;i<=4;i++){
      let a=i*.26,l=181+r()*46-Math.abs(i)*24
      let x=126+l*sin(a),y=249-l*cos(a)
      stem(126,249,x,y,2.5,'#aaa975')
      for(let j=4;j<24;j++)for(let s of [-1,1]){
        let t=j/24
        leaf(126+t*(x-126),249+t*(y-249),a-PI/2+s*1.18,20*(1-t*t)+3,4.5,grey(114+r()*70+t*72))
      }
    }
  })
  tile(13,()=>{
    for(let i=0;i<108;i++){
      let a=.056*i, d=119+sin(a*9)*3+sin(a*5)*3
      stem(128,128,128+cos(a)*d,128+sin(a)*d,9,grey(218+36*r()))
      if(i%6===0)stem(128,128,128+cos(a)*d,128+sin(a)*d,1.9,'#fcffe3')
    }
  })
  tile(15,()=>{leafyBranch(5);for(let j=0;j<27;j++)flower(38+r()*177,72+r()*129,5+r()*7)})
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Periodic, ridged fBm for the fissures and mineral stains of garden stone.
// Stretching the same grain vertically follows the fibres of old pine bark.
export function weathering(){
  const n=512, data=new Uint8Array(n*n*4), rand=random(18344)
  const scales=[5,11,21,49,91,176,315].map(d=>{
    const values=Array.from({length:d*d},()=>rand()-.5)
    return (x,y)=>{
      x*=d;y*=d
      const u=Math.floor(x),v=Math.floor(y)
      x-=u;y-=v;x=x*x*(3-2*x);y=y*y*(3-2*y)
      const a=(u+d)%d,b=(v+d)%d,c=(a+1)%d,e=(b+1)%d
      return (1-y)*((1-x)*values[a+d*b]+x*values[c+d*b])+y*((1-x)*values[a+d*e]+x*values[c+d*e])
    }
  })
  for(let i=0;i<n*n;i++){
    let u=(i%n)/n,v=(i/n|0)/n
    let a=scales[0](u,v), b=scales[1](u,v)
    u+=b*.089;v+=a*.092
    let c=scales[2](u,v),d=scales[3](u,v),e=scales[4](u,v),f=scales[5](u,v),g=scales[6](u,v)
    let ridge=Math.abs(.7*b+c*.56+d*.24+e*.16+f*.12+g*.06)
    let grain=rand()-.5
    let albedo=179+66*a+53*c+44*d+55*e+67*f+47*g+grain*49
    albedo+=Math.min(1,ridge*6)*47-Math.max(0,1-17*ridge)*86
    if(d+e+f+.58*g+grain>1.01)albedo-=76
    let moss=(a+b+e*1.2+f*.7+g*.62)>.76
    data[i*4]=Math.max(40,Math.min(255,albedo*(moss?.83:1)))
    data[i*4+1]=Math.max(40,Math.min(255,albedo))
    data[i*4+2]=Math.max(40,Math.min(255,albedo*(moss?.62:.98)))
    data[i*4+3]=255
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}
