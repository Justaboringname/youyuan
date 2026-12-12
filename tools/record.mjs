import {webkit} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {writeFile,mkdir,open} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {performance} from 'node:perf_hooks'
process.argv.push('--film')
await import('./build.mjs')
const preview=process.argv.includes('--proof')
const dir=fileURLToPath(new URL('../work/',import.meta.url))
const dest=fileURLToPath(new URL('../work/youyuan-1080p60.mp4',import.meta.url))
await mkdir(dir+'film',{recursive:true})
process.env.TMPDIR=dir
const argument=(k,def)=>Number(process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]||def)
const width=argument('width',preview?832:1920),rate=argument('rate',60)
const browser=await webkit.launch()
const errors=[]
try{
 const p=await browser.newPage({viewport:{width,height:width*9/16}})
 p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
 p.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
 await p.goto(pathToFileURL(dir+'film.html').href+'?test=1&skip=1&mute=1&hdr=0')
 await p.waitForFunction(()=>window.take!=null,null,{timeout:12000})
 const sec=await p.evaluate(()=>window.seconds)
 console.log('WebKit',sec,'seconds',width,'x',width*9/16,rate,'fps')
 if(!process.argv.includes('--no-audio')){
  let bytes=await p.evaluate(()=>window.mix())
  const audio=await open(dir+'film/sound.pcm','w')
  for(let i=0;i<bytes;i+=262144)await audio.write(Buffer.from(await p.evaluate(n=>window.chunk(n),i),'base64'))
  await audio.close();console.log('Offline stereo PCM',bytes)
 }
 const start=performance.now()
 if(preview){
  const times=[1.8,5.4,8.6,11.9,13.3,14.5,16.7,17.72,19.75,21.77,23.6,27.29,30.4,33.69,36.85,39.9,41,43.9,47,50,52,54.5,57.49,60.68,63.32,66.98,70,72.9,74.6,76.42,78.99,80.9,83.28]
  for(let t of times){
   const img=await p.evaluate(t=>window.take(t,true),t)
   await writeFile(dir+'film/frame'+Math.round(t*100)+'.jpg',Buffer.from(img,'base64'))
  }
 }else{
  const file=await open(dir+'film/replay.mjpeg','w')
  for(let i=0;i<sec*rate;i+=3){
   const imgs=await p.evaluate(([n,fps])=>[0,1,2].filter(j=>n+j<window.seconds*fps).map(j=>window.take((n+j)/fps,n+j===0)),[i,rate])
   for(const b of imgs)await file.write(Buffer.from(b,'base64'))
   if(i%120===0||i===30)console.log(i,'/',sec*rate,((i+3)*1000/(performance.now()-start)).toFixed(1),'frames/s')
   if(errors.length)throw Error(errors.join(' '))
  }
  await file.close()
 }
 if(errors.length)throw Error(errors.join(' '))
 console.log('Rendered in',Math.round((performance.now()-start)/1000),'s')
}finally{await browser.close()}
if(!preview){
 const result=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','mjpeg','-framerate',String(rate),'-i',dir+'film/replay.mjpeg','-f','s16le','-ar','48000','-ac','2','-i',dir+'film/sound.pcm','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','fast','-crf','16','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=游园 · 姑苏夜游',dest],{stdio:'inherit'})
 const [status]=await once(result,'exit')
 if(status)throw Error('ffmpeg exited '+status)
 console.log(dest)
}
