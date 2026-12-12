import {temporal} from './temporal.js'
import * as T from 'three'
import {hdrBridge} from './hdr.js'
const quadVS=`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blurFS=`varying vec2 uv0; uniform sampler2D image;uniform vec2 delta;
vec3 at(float offset){return texture2D(image,uv0+delta*offset).rgb;}
void main(){
vec3 c=at(0.)*.19648+(at(1.41)+at(-1.41))*.29691+(at(3.29)+at(-3.29))*.09447+(at(5.18)+at(-5.18))*.01038;
gl_FragColor=vec4(c,1.);}`
const brightFS=`varying vec2 uv0;uniform sampler2D image;uniform vec2 delta;
vec3 threshold(vec2 o){
 vec3 c=texture2D(image,uv0+delta*o).rgb;
 float m=max(c.r,max(c.g,c.b));
 return c*(min(max(m-.48,0.),.76)/max(.48,m));
}
void main(){
 gl_FragColor=vec4(.25*(threshold(vec2(1,1))+threshold(vec2(-1,1))+threshold(vec2(1,-1))+threshold(vec2(-1,-1))),1.);
}`
const postFS=`varying vec2 uv0;uniform sampler2D image,soft;uniform vec2 delta;uniform float hdr,grain;
float high(vec3 c){return max(c.r,max(c.g,c.b));}
void main(){
 vec3 scene=texture2D(image,uv0).rgb;
 float m=high(scene);
 float gain=smoothstep(1.04,2.42,m);
 vec3 b=texture2D(soft,uv0).rgb;
 vec3 color=scene;
 color+=b*.155;
 vec2 p=uv0-.5;float vignette=1.-.36*dot(p,p);
 color*=vignette;
 float mx=high(color);
 // Compress the shoulder without bleaching strongly coloured lights.
 float scaled=mx*1.29;
 float shoulder=scaled<.48?scaled: .48+.52*(1.-exp(-1.92*(scaled-.48)));
 color*=shoulder/max(.00001,mx);
 color=pow(max(color,vec3(0.)),vec3(.454545));
 float g=fract(52.982*fract(dot(gl_FragCoord.xy+grain,vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(clamp(color+g*.012,0.,1.),1.-hdr*gain*.94);
}`
export function makeRenderer(scene,camera,options,onHDR,probe){
 const gl=document.querySelector('#garden')
 const r=new T.WebGLRenderer({canvas:gl,antialias:false,alpha:true,premultipliedAlpha:false,powerPreference:'high-performance'})
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
 r.info.autoReset=false
 // Soft 1.75 m radius. Cap lit surfaces below the emissive band.
 T.ShaderChunk.lights_pars_begin=T.ShaderChunk.lights_pars_begin.replace(/1\.0 \/ max\( pow\( lightDistance, decayExponent \), 0\.01 \)/,'1.0 / (lightDistance * lightDistance + 3.15)')
 T.ShaderChunk.opaque_fragment=T.ShaderChunk.opaque_fragment.replace('gl_FragColor =',`
 #ifdef LAMBERT
 outgoingLight /= max(1.0, max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)) / .92);
 #endif
 gl_FragColor =`)
 T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace('fogColor, fogFactor','fogColor, min(fogFactor,.64)')
 const hdr=hdrBridge(gl,document.querySelector('#hdr'),onHDR,probe)
 hdr.set(options.hdr)
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(4,4,{depthBuffer,type:T.HalfFloatType})
 const full=target(true),quarter=target(),eighth=target(),glow=target(),reflect=target(true)
 const mirror=new T.PerspectiveCamera(),vp=new T.Matrix4()
 const screen=new T.Mesh(new T.PlaneGeometry(2,2));screen.frustumCulled=false
 const screenCamera=new T.Camera()
 const pass=(input,fragmentShader)=>new T.ShaderMaterial({uniforms:{image:{value:input.texture},soft:{value:glow.texture},delta:{value:new T.Vector2()},hdr:{value:0},grain:{value:0}},vertexShader:quadVS,fragmentShader,depthTest:false,depthWrite:false})
 const down=pass(full,brightFS),hor=pass(quarter,blurFS),vert=pass(eighth,blurFS),post=pass(full,postFS)
 const aa=temporal(camera,full,pass,target)
 function resize(){
  const bench5k=probe&&location.search.includes("size=5k"),aspect=bench5k?16/9:innerWidth/innerHeight
  const native=bench5k?Math.sqrt(6500000*aspect)/innerWidth:Math.min(devicePixelRatio,Math.sqrt(6500000/(innerWidth*innerHeight)))
  const scale=options.quality?native*options.quality:Math.min(native,Math.sqrt((options.hdr&&hdr.state.available?4450000:6500000)*aspect)/innerWidth)
  const w=Math.max(16,Math.floor(innerWidth*scale/2)*2),h=Math.max(16,Math.floor(innerWidth/aspect*scale/2)*2)
  r.setSize(w,h,false);full.setSize(w,h);aa.size(w,h);quarter.setSize(w>>2,h>>2);eighth.setSize(w>>3,h>>3);glow.setSize(w>>3,h>>3)
  const k=Math.min(.55,1344/w)
  reflect.setSize(Math.floor(w*k),Math.floor(h*k))
  camera.aspect=aspect;camera.updateProjectionMatrix()
  down.uniforms.delta.value.set(1/w,1/h);post.uniforms.delta.value.set(1/w,1/h)
  hor.uniforms.delta.value.set(4.9/w,0);vert.uniforms.delta.value.set(0,4.9/h)
 }
 addEventListener('resize',resize);resize()
 const dir=new T.Vector3(),frustum=new T.Frustum(),matrix=new T.Matrix4()
 const lake=new T.Box3(new T.Vector3(-42,-.1,-23),new T.Vector3(29,.1,18))
 const surface=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
 let lastReflection=-Infinity
 function render(t){
  r.info.reset();camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(frustum.intersectsBox(lake)&&t-lastReflection>.021){
   lastReflection=t
   mirror.position.copy(camera.position);mirror.position.y*=-1
   camera.getWorldDirection(dir);dir.y*=-1;mirror.lookAt(dir.add(mirror.position))
   mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.updateMatrixWorld()
   vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   // Oblique near plane clips the underwater part of the bank and bridge piers.
   surface.setComponents(0,1,0,.008).applyMatrix4(mirror.matrixWorldInverse)
   clip.set(...surface.normal.toArray(),surface.constant)
   const e=mirror.projectionMatrix.elements
   corner.set(Math.sign(clip.x)/e[0],Math.sign(clip.y)/e[5],-1,(1+e[10])/e[14])
   clip.multiplyScalar(2/clip.dot(corner))
   e[2]=clip.x;e[6]=clip.y;e[10]=1+clip.z;e[14]=clip.w
   r.setRenderTarget(reflect);r.render(scene,mirror)
  }
  aa.start()
  r.setRenderTarget(full);r.render(scene,camera)
  const draw=(material,target)=>{screen.material=material;r.setRenderTarget(target);r.render(screen,screenCamera)}
  post.uniforms.image.value=down.uniforms.image.value=aa.resolve(draw)
  draw(down,quarter);draw(hor,eighth);draw(vert,glow)
  post.uniforms.hdr.value=+hdr.active
  post.uniforms.grain.value=(t*12)%100
  draw(post,null)
  hdr.present(options.peak)
 }
 return {render,hdr,resize,cut(){lastReflection=-Infinity;aa.reset()},reflection:reflect.texture,vp,renderer:r}
}
