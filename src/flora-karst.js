// Smooth surface nets over a perforated, vertically weathered limestone field.
// One vertex per intersected cell, shared by all adjacent ribbons of stone.
import {Vector3} from 'three'
const {sin, cos, sqrt, min, max, abs} = Math
const hulls=[
  [0,.38,.02,1.05,.53,.7],[-.13,1.2,-.02,.62,1.12,.53],
  [-.33,1.9,.09,.95,.74,.69],[.52,2,-.11,.83,1,.5],
  [.36,3.13,.03,1,1.29,.64],[-.47,3.04,.04,.81,.9,.69],
  [-.43,4.37,.14,.86,1.15,.7],[-1.22,4.97,.18,.71,.9,.44],
  [.44,4.76,.02,1,1.04,.74],[1.21,5.28,-.15,.66,1.11,.58],
  [-.2,5.85,-.03,.78,.92,.48],[-.81,5.86,.12,.73,.31,.47],
  [.7,5.4,-.2,.95,.55,.76],[-1.43,1.54,-.25,.46,.79,.53],
  [-1.24,2.88,.26,.45,1.14,.33],[1.31,3.65,.16,.34,.61,.35]
]
const holes=[[-.49,2.12,.42,.45,.16],[.63,2.7,.37,.52,-.27],[-.09,3.69,.39,.66,.22],
  [-1.11,4.92,.28,.36,-.24],[.57,4.95,.55,.54,.19],[1.23,5.81,.2,.29,-.1],[-.22,5.84,.18,.29,.1],[.14,1.05,.18,.23,.08]]
function field(x,y,z) {
  const X=x+.1*sin(y*4+z*3)+.055*sin(8*z+y),Y=y+.13*cos(x*5+2*z),Z=z+.1*sin(4*x-y*3)
  let dist=10
  for(let i=0;i<hulls.length;i++){
    const [a,b,c,u,v,w]=hulls[i]
    if(abs(Y-b)>v+.5)continue
    let f=(X-a)/u,g=(Y-b)/v,h=(Z-c)/w
    dist=min(dist,f*f+g*g+h*h-1)
  }
  for(let i=0;i<holes.length;i++){
    const [a,b,u,v,s]=holes[i]
    if(abs(Y-b)>v+.5)continue
    let f=(X-a+s*z)/u,g=(Y-b-s*z)/v
    dist=max(dist,1-f*f-g*g)
  }
  // Jagged fluting and small dimples are independent of the silhouette.
  return dist+.22*sin(x*17+y*5+2*sin(z*7))*sin(11*z-y*4)+.087*sin(y*29+x*13)*cos(z*27-x*17)
}
function gradient(x,y,z){
  const d=.026
  return new Vector3(field(x+d,y,z)-field(x-d,y,z),field(x,y+d,z)-field(x,y-d,z),field(x,y,z+d)-field(x,y,z-d)).normalize()
}
export function karst(vertex,quad,step=.12){
  const X=Math.ceil(5/step),Y=Math.ceil(8/step),Z=Math.ceil(3/step)
  const values=new Float32Array(X*Y*Z), indices=new Uint32Array(values.length)
  let axis=[1,X,X*Y],shift=[0,1,X,X+1,X*Y,X*Y+1,X*Y+X,X*Y+X+1]
  for(let k=0,p=0;k<Z;k++)for(let j=0;j<Y;j++)for(let i=0;i<X;i++,p++){
    values[p]=field(i*step-2.5,j*step-.45,k*step-1.5)
  }
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
    const p=i+X*(j+Y*k)
    let mask=0
    for(let q=0;q<8;q++)if(values[p+shift[q]]<0)mask|=1<<q
    if(!mask||mask===255)continue
    let dx=0,dy=0,dz=0,n=0
    for(let q=0;q<8;q++)for(let a=0;a<3;a++){
      if(q&(1<<a))continue
      const h=p+shift[q], s=values[h], t=values[h+axis[a]]
      if((s<0)===(t<0))continue
      const f=s/(s-t)
      dx+=(q&1)+(a===0?f:0);dy+=((q>>1)&1)+(a===1?f:0);dz+=(q>>2)+(a===2?f:0);n++
    }
    let x=(i+dx/n)*step-2.5,y=(j+dy/n)*step-.45,z=(k+dz/n)*step-1.5
    const normal=gradient(x,y,z)
    const ao=min(1,max(.25,.39+field(x+normal.x*.17,y+normal.y*.17,z+normal.z*.17)*.75))
    indices[p]=vertex(new Vector3(x,y,z),normal,ao)
    for(let a=0;a<3;a++){
      if((values[p]<0)===(values[p+axis[a]]<0))continue
      const u=axis[(a+1)%3],v=axis[(a+2)%3]
      if(values[p]<0)quad(indices[p],indices[p-u],indices[p-u-v],indices[p-v])
      else quad(indices[p],indices[p-v],indices[p-u-v],indices[p-u])
    }
  }
}
