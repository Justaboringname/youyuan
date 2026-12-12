// Alpha stores inverse highlight weight. The RGB bytes always hold the SDR image.
// The WebGL drawing buffer must be unpremultiplied for this transfer.
const displayShader = `
@group(0) @binding(0) var frame:texture_2d<f32>;
@group(0) @binding(1) var<uniform> peak:f32;
@vertex fn vertex(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return vec4f(p*2.-1.,0.,1.);
}
@fragment fn output(@builtin(position) p:vec4f) -> @location(0) vec4f {
 let c=textureLoad(frame,vec2i(p.xy),0);
 let rgb=select(pow((c.rgb+0.055)/1.055,vec3f(2.4)), c.rgb/12.92, c.rgb<=vec3f(0.04045));
 let p3 = mat3x3f(vec3f(0.82246,0.03319,0.01708),vec3f(0.17754,0.96681,0.07240),vec3f(0.,0.,0.91052))*rgb;
 let w=clamp((1.-c.a)/0.94,0.,1.);
 // Keep the SDR transform at zero weight. Normalise only intense P3 primaries.
 let boost=mix(1.,peak/max(0.80,max(p3.r,max(p3.g,p3.b))),w);
 return vec4f(p3*boost,1.);
}`
export function hdrBridge(src,dst,report,probe=false){
 let device,context,pipe,buffer,tex,bind,enabled=false,live=false,starting=false,failed=false,W=0,H=0,pending=false
 const media=matchMedia('(dynamic-range: high)')
 const state={active:false,available:!!navigator.gpu&&media.matches}
 function hide(){
  live=state.active=false; dst.hidden=true;src.style.visibility='visible';report(state)
 }
 function fail(e){
  state.reason=String(e?.message||e);failed=true;hide()
  console.warn('HDR unavailable',state.reason)
 }
 async function start(){
  starting=true
  try{
   const adapter=await navigator.gpu.requestAdapter()
   if(!adapter)throw Error('GPU adapter unavailable')
   device=await adapter.requestDevice()
   device.lost.then(info=>fail(info.message))
   device.addEventListener('uncapturederror',e=>fail(e.error))
   context=dst.getContext('webgpu')
   if(!context)throw Error('WebGPU canvas unavailable')
   device.pushErrorScope('validation')
   context.configure({device,format:'rgba16float',colorSpace:'display-p3',toneMapping:{mode:'extended'},alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|(probe?GPUTextureUsage.COPY_SRC:0)})
   let cfg=context.getConfiguration?.()
   if(cfg?.toneMapping?.mode!=='extended'||cfg.format!=='rgba16float')throw Error('Extended range unsupported')
   state.mode=cfg.toneMapping.mode
   const module=device.createShaderModule({code:displayShader})
   pipe=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'output',targets:[{format:'rgba16float'}]}})
   buffer=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
   const err=await device.popErrorScope()
   if(err)throw err
   live=enabled&&!failed;report(state)
  }catch(e){fail(e)}
  starting=false
 }
 function set(v){
  enabled=v&&media.matches&&!!navigator.gpu
  if(!enabled||failed)return hide()
  if(pipe&&!starting)live=true
  else if(!starting)start()
 }
 media.addEventListener('change',()=>{state.available=!!navigator.gpu&&media.matches;set(api.want)})
 const fp16=h=>((h&32768)?-1:1)*(h>>10&31?1+(h&1023)/1024:(h&1023)/512)*2**((h>>10&31)-15)
 function readback(enc,screen){
  // Copy the actual rgba16float presentation surface before it is presented.
  const width=W,height=H,stride=Math.ceil(width*8/256)*256
  const read=device.createBuffer({size:stride*H,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  enc.copyTextureToBuffer({texture:screen},{buffer:read,bytesPerRow:stride},[W,H])
  return async()=>{
   try{
    await read.mapAsync(GPUMapMode.READ)
    const px=new Uint16Array(read.getMappedRange())
    let max=0,count=0,xy,channels,warm=0,orange,center=0,centerRGB
    for(let y=0;y<height;y++)for(let x=0,i=y*stride/2;x<width;x++,i+=4){
      const hi=Math.max(px[i],px[i+1],px[i+2])
      if(hi>0x3c00)count++
      if(px[i]>warm&&px[i]>px[i+2]&&px[i]>px[i+1]){
        warm=px[i];orange=[px[i],px[i+1],px[i+2]].map(fp16)
      }
      if(x>.48*width&&x<.52*width&&y>.585*height&&y<.66*height&&hi>center){
        center=hi;centerRGB=[px[i],px[i+1],px[i+2]].map(fp16)
      }
      if(hi>max&&hi<0x7c00){max=hi;xy=[x,y];channels=[px[i],px[i+1],px[i+2]].map(fp16)}
    }
    state.pixels={width,height,max:fp16(max),aboveWhite:count,xy,channels,orange,centerRGB}
    read.unmap();read.destroy();report(state)
   }catch(e){state.error=String(e)}
  }
 }
 const api={state,want:true,get active(){return live},set(value){api.want=value;set(value)},sample(){pending=probe},
 present(peak){
  if(!live)return
  try{
   if(W!==src.width||H!==src.height){
    W=dst.width=src.width;H=dst.height=src.height
    tex?.destroy()
    tex=device.createTexture({size:[W,H],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
    bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:tex.createView()},{binding:1,resource:{buffer}}]})
   }
   const t=performance.now()
   device.queue.copyExternalImageToTexture({source:src},{texture:tex,premultipliedAlpha:false,colorSpace:'srgb'},[W,H])
   state.lastCopy=performance.now()-t
   device.queue.writeBuffer(buffer,0,new Float32Array([peak]))
   const enc=device.createCommandEncoder(),screen=context.getCurrentTexture()
   const pass=enc.beginRenderPass({colorAttachments:[{view:screen.createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
   pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.draw(3);pass.end()
   const after=pending&&readback(enc,screen);pending=false
   device.queue.submit([enc.finish()]);if(after)after()
   if(!state.active){dst.hidden=false;src.style.visibility='hidden';state.active=true;report(state)}
  }catch(e){fail(e)}
 }}
 return api
}
