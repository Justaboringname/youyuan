import * as T from 'three'
import {random,shore,island,inside,ground,paths,wet} from './plan.js'
export const moon=new T.Vector3(-.61,.35,-1).normalize()
const skyFS=`
varying vec3 ray;
uniform sampler2D field;
uniform vec3 moon;
uniform float time;
float noise(vec2 p){return texture2D(field,p/256.).r;}
float fbm(vec2 p){
 return noise(p)*.46+noise(p*2.15)*.27+noise(p*4.53)*.157+noise(p*10.)*.075+noise(p*21.3)*.038;
}
float stars(vec2 st){
 vec2 cell=floor(st);
 vec3 q=texture2D(field,(cell+.5)/256.).rgb;
 vec2 p=fract(st)-.15-.7*q.xy;
 float sz=.012+.046*pow(q.x,6.);
 return smoothstep(.91,1.,q.z)*exp(-dot(p,p)/(sz*sz+.00017))* (.46+q.y*.97+.18*sin(time*2.+q.z*113.));
}
void main(){
 vec3 v=normalize(ray);
 float h=clamp(v.y,0.,1.),md=distance(v,moon);
 float horizon=exp(-h*6.3);
 vec3 c=mix(vec3(.0032,.009,.033),vec3(.046,.120,.205),horizon);
 c+=vec3(.005,.017,.047)*exp(-abs(h-.24)*3.);
 vec2 st=v.xz/(.28+h);
 float s=stars(st*63.)+stars(st*119.)*.25;
 c+=s*vec3(.78,.89,1.)*smoothstep(.04,.28,h);
 vec2 coord=v.xz/(h+.07)*vec2(1.52,2.6)+vec2(time*.012,time*.0031);
 float f=fbm(coord+vec2(noise(coord*3.),.3));
 float cloud=smoothstep(.42,.76,f)*smoothstep(.0,.22,h);
 c=mix(c,vec3(.042,.107,.17)+.067*vec3(.85,.94,1.)*exp(-md*2.),cloud*.5);
 c+=vec3(.28,.5,.69)*(.23*exp(-md*7.3)+.34*exp(-md*25.));
 float disk=1.-smoothstep(.041,.0424,md);
 float pits=fbm(v.xz*130.);
 c=mix(c, vec3(1.98,2.32,2.49)*(1.16+(.48-pits)*1.8)*(.98-cloud*.19),disk);
 if(h<.18){
  float ridges=fbm(v.xz*11.);
  float range=.035+ridges*.16;
  c=mix(c,vec3(.045,.091,.151),1.-smoothstep(range-.004,range,h));
  range=fbm(v.zx*18.)*.148;
  c=mix(c,vec3(.028,.071,.116),1.-smoothstep(range-.003,range,h));
 }
 gl_FragColor=vec4(c,1.);
}`
const waterFS=`
varying vec3 point;
varying vec4 projected;
uniform sampler2D field,reflection;
uniform float time;
uniform vec3 lamp,moon;
vec2 drift(vec2 p){return texture2D(field,p).rg-.5;}
void main(){
 vec3 eye=cameraPosition-point;
 float distanceToEye=length(eye);
 eye/=distanceToEye;
 float d=distance(point.xz,lamp.xz);
 vec2 p=point.xz;
 vec2 wind=vec2(.005,-.003)*time;
 vec2 ripple=drift(p*.025+wind*.51)*.49+drift(p*.085-wind*1.22)*.25+drift(p*.27+wind*2.24)*.14;
 float wave=sin(d*14.-time*4.4)*exp(-d*.61)*smoothstep(0.,.38,d);
 float power=1.-smoothstep(.4,3.,lamp.y);
 ripple+=wave*power*(p-lamp.xz)/max(.1,d)*.88;
 vec2 uv=projected.xy/projected.w*.5+.5;
 uv+=ripple*vec2(.014,.052)*clamp(12./distanceToEye,.47,1.6);
 vec3 reflected=texture2D(reflection,clamp(uv,vec2(.002),vec2(.998))).rgb;
 vec3 normal=normalize(vec3(ripple.x*.24,1.,ripple.y*.24));
 float fres=pow(1.-max(.0,dot(eye,normal)),4.);
 vec3 col=mix(vec3(.003,.031,.036),reflected*vec3(.80,.915,.99),.51+fres*.38);
 vec3 h=normalize(eye+moon);
 float spec=pow(max(0.,dot(normal,h)),1650.);
 col+=vec3(1.6,2.06,2.8)*spec;
 vec3 direct=normalize(lamp-point);
 float highlight=pow(max(.0,dot(normal,normalize(eye+direct))),132.);
 col+=vec3(1.,.326,.06)*((.20+.12*wave*power)/(1.2+d*d+lamp.y*lamp.y*.6)+highlight*1.28*exp(-d*.35));
 float transparency=.31*smoothstep(.11,.88,eye.y)*exp(-distanceToEye*.022);
 gl_FragColor=vec4(col,1.-transparency*(1.-spec));
}`
export function flatShape(points,holes=[]){
 const path=poly=>poly.map(([x,z])=>new T.Vector2(x,-z))
 const shape=new T.Shape(path(points))
 for(const h of holes)shape.holes.push(new T.Path(path(h)))
 return new T.ShapeGeometry(shape).rotateX(-Math.PI/2)
}
export function atmosphere({scene,player},render){
 const rand=random(222)
 const data=new Uint8Array(256*256*4)
 for(let i=0;i<data.length;i++)data[i]=rand()*256
 const field=new T.DataTexture(data,256,256)
 field.wrapS=field.wrapT=T.RepeatWrapping;field.magFilter=field.minFilter=T.LinearFilter;field.needsUpdate=true
 const uniforms={time:{value:0},moon:{value:moon},field:{value:field},reflection:{value:render.reflection},vp:{value:render.vp},lamp:{value:player}}
 const sky=new T.Mesh(new T.SphereGeometry(298,36,24),new T.ShaderMaterial({uniforms,vertexShader:`
 varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(ray+cameraPosition,1.);}`,fragmentShader:skyFS,side:T.BackSide,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=10;scene.add(sky)
 const water=new T.Mesh(flatShape(shore,[island]),new T.ShaderMaterial({uniforms,vertexShader:`
 uniform mat4 vp; varying vec4 projected;varying vec3 point;void main(){
 point=position;projected=vp*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,fragmentShader:waterFS,transparent:true,depthWrite:true}))
 water.renderOrder=1;water.layers.set(1);scene.add(water)
 const bed=new T.Mesh(flatShape(shore,[island]),new T.MeshBasicMaterial({color:0x042526}))
 bed.position.y=-1.3;bed.layers.set(1);scene.add(bed)
 scene.fog=new T.FogExp2(0x284e70,.0145)
 scene.background=new T.Color(0x284e70)
 const light=new T.DirectionalLight(0xa4cdff,1.59)
 light.position.set(-55,78,-78);light.castShadow=true
 light.shadow.mapSize.set(4096,4096)
 Object.assign(light.shadow.camera,{left:-74,right:74,top:66,bottom:-66,near:5,far:205});light.shadow.camera.updateProjectionMatrix()
 light.shadow.normalBias=.04;light.shadow.bias=-.0002;light.shadow.radius=2.2
 scene.add(light,new T.HemisphereLight(0x90beff,0x716888,.84))
 return t=>{uniforms.time.value=t}
}
