import * as T from 'three'
// Eight subpixel positions, centred over a full cycle. Accumulate in linear light.
// Camera motion reprojects world positions into the last *unjittered* frame.
// Clamp history in a local colour box so moving birds and lanterns leave no trail.
const offsets=[[0,-.167],[-.25,.167],[.25,-.389],[-.375,-.056],[.125,.278],[-.125,-.278],[.375,.056],[-.4375,.389]]
const resolve=`
varying vec2 uv0;
uniform sampler2D history, image, depth;
uniform mat4 oldClipFromNew;
uniform vec2 delta;
uniform float valid;
void main(){
 vec3 c=texture2D(image,uv0).rgb;
 float z=texture2D(depth,uv0).r;
 vec4 project=oldClipFromNew*vec4(uv0*2.-1.,z*2.-1.,1.);
 vec2 uv=project.xy/project.w*.5+.5;
 vec2 o=delta;
 vec3 l=texture2D(image,uv0-vec2(o.x,0)).rgb;
 vec3 r=texture2D(image,uv0+vec2(o.x,0)).rgb;
 vec3 b=texture2D(image,uv0-vec2(0,o.y)).rgb;
 vec3 t=texture2D(image,uv0+vec2(0,o.y)).rgb;
 vec3 lo=min(c,min(min(l,r),min(b,t)));
 vec3 hi=max(c,max(max(l,r),max(b,t)));
 vec3 a=texture2D(history,uv).rgb;
 vec3 extent=.035*(hi-lo)+.001;
 vec3 h=clamp(a,lo-extent,hi+extent);
 float speed=length((uv-uv0)/delta);
 float mixIn=mix(.882,.66,smoothstep(.08,6.,speed));
 if(project.w<=0. || any(greaterThan(abs(uv-.5),vec2(.49999))))mixIn=0.;
 // More responsive near transient emissive details and specular highlights.
 float change=max(abs(c.r-h.r),max(abs(c.g-h.g),abs(c.b-h.b)));
 mixIn*=1.-.28*smoothstep(.45,2.3,change);
 gl_FragColor=vec4(mix(c,h,mixIn*valid),1.);
}`
export function temporal(camera,full,pass,target){
 let read=target(),write=target(),i=0,ready=0
 const enabled=!location.search.includes('taa=0')
 const mat=pass(full,resolve),prev=new T.Matrix4(),now=new T.Matrix4()
 full.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
 const uniforms=Object.assign(mat.uniforms,{history:{value:null},depth:{value:full.depthTexture},valid:{value:0},oldClipFromNew:{value:new T.Matrix4()}})
 return {
  reset(){ready=0},
  size(w,h){if(!enabled)return;read.setSize(w,h);write.setSize(w,h);uniforms.delta.value.set(1/w,1/h);ready=0},
  start(){
   if(!enabled)return
   now.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   uniforms.oldClipFromNew.value.copy(now).invert().premultiply(prev)
   prev.copy(now)
   const [x,y]=offsets[i++%8]
   const e=camera.projectionMatrix.elements
   e[8]=2*(x+.05469)/full.width;e[9]=2*y/full.height
  },
  resolve(draw){
   if(!enabled)return full.texture
   camera.projectionMatrix.elements[8]=camera.projectionMatrix.elements[9]=0
   uniforms.valid.value=ready;uniforms.history.value=read.texture
   draw(mat,write);ready=1
   const temp=read;read=write;write=temp
   return read.texture
  }
 }
}
