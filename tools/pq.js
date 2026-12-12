// Offscreen cinema output. Feed the resolved RGBA16F scene into the same
// highlight curve as the game, before any conversion to the SDR drawing buffer.
import * as T from 'three'
const vertexShader=`
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const pqShader=`
 varying vec2 v;
 uniform sampler2D linearFrame, bloom, captions;
 vec3 decode(vec3 c){
   return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
 }
 float high(vec3 c){return max(c.r,max(c.g,c.b));}
 vec3 pq(vec3 cd){
   vec3 l=pow(max(cd/10000.,vec3(0.)),vec3(2610./16384.));
   return pow((3424./4096.+(2413./128.)*l)/(1.+(2392./128.)*l),vec3(2523./32.));
 }
 void main(){
   vec3 scene=texture2D(linearFrame,v).rgb;
   float gain=smoothstep(1.04,2.42,high(scene));
   vec2 p=v-.5;
   vec3 c=(scene+texture2D(bloom,v).rgb*.155)*(1.-.36*dot(p,p));
   float x=high(c),u=1.29*x;
   float shoulder=u<.48?u:.48+.52*(1.-exp(-1.92*(u-.48)));
   c=decode(pow(max(c*(shoulder/max(1e-6,x)),vec3(0.)),vec3(1./2.2)));
   vec3 p3=mat3(.82246,.03319,.01708,.17754,.96681,.0724,0.,0.,.91052)*c;
   c*=mix(1.,4./max(.8,high(p3)),gain);
   vec4 glyph=texture2D(captions,v);
   c=mix(c,decode(glyph.rgb),glyph.a);
   const mat3 to2020=mat3(.627404,.069097,.0163916,.329283,.919540,.0880132,.043313,.011363,.8955952);
   vec3 rgb=pq(203.*(to2020*c));
   float y=dot(rgb,vec3(.2627,.678,.0593));
   gl_FragColor=vec4(y,(rgb.b-y)/1.8814,(rgb.r-y)/1.4746,1.);
 }`
// RGBA8 is only a byte container here. Each output texel holds TWO lossless
// little-endian 10-bit samples. Bottom-to-top GPU readback becomes Y, Cb, Cr.
const packShader=`
 uniform sampler2D pqImage;
 vec2 bytes(float n){
  float k=floor(n+.5);return vec2(mod(k,256.),floor(k/256.))/255.;
 }
 float sampleAt(int x,int y){
   if(y<2160){
     float l=texelFetch(pqImage,ivec2(x,2159-y),0).r;
     float rnd=fract(52.9829189*fract(dot(vec2(x,y),vec2(.06711056,.00583715))));
     return 64.+876.*l+(rnd-.5)*.73;
   }
   int row=2*(y-2160)+x/1920;
   vec2 uv=vec2((float(x%1920)+.5)/1920.,1.-(float(row%1080)+.5)/1080.);
   vec2 c=texture2D(pqImage,uv).gb;
   return 512.+896.*(row<1080?c.x:c.y);
 }
 void main(){
  ivec2 xy=ivec2(gl_FragCoord.xy);
  gl_FragColor=vec4(bytes(sampleAt(xy.x*2,xy.y)),bytes(sampleAt(xy.x*2+1,xy.y)));
 }`
export function pqWriter(render,canvas){
 const r=render.renderer
 if(canvas.width!==3840||canvas.height!==2160)throw Error('UHD target required')
 const captions=new T.CanvasTexture(canvas)
 captions.generateMipmaps=false;captions.minFilter=T.LinearFilter
 const hdr=new T.WebGLRenderTarget(3840,2160,{depthBuffer:false,type:T.HalfFloatType})
 const packed=new T.WebGLRenderTarget(1920,3240,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const material=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false})
 const uniforms={linearFrame:render.colorFrame,bloom:render.glowFrame,captions:{value:captions}}
 const pq=material(pqShader,uniforms),pack=material(packShader,{pqImage:{value:hdr.texture}})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pq);quad.frustumCulled=false
 const cam=new T.Camera(),buffers=Array.from({length:3},()=>new Uint8Array(3840*2160*3))
 let n=0
 return ()=>{
  captions.needsUpdate=true
  quad.material=pq;r.setRenderTarget(hdr);r.render(quad,cam)
  quad.material=pack;r.setRenderTarget(packed);r.render(quad,cam)
  const buf=buffers[n++%3]
  r.readRenderTargetPixels(packed,0,0,1920,3240,buf)
  return buf
 }
}
