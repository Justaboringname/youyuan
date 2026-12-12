// 4K HDR capture. Each part gets a fresh WebKit process and a short encoder
// queue. The muxer receives only finished parts, never a backlog of raw frames.
import {webkit} from 'playwright'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {randomBytes,createHash} from 'node:crypto'
import {readFile,mkdir,open,rename,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {freemem,totalmem} from 'node:os'
import assert from 'node:assert/strict'
const dir=fileURLToPath(new URL('../work/',import.meta.url))
const output=fileURLToPath(new URL('../work/youyuan-4k60-hdr.mp4',import.meta.url))
await mkdir(dir,{recursive:true})
process.env.TMPDIR=dir
const test=process.argv.includes('--sample')
process.argv.push('--film','--pq')
await import('./build.mjs')
const pageSource=await readFile(dir+'film.html')
const block=60
const key=createHash('sha256').update(pageSource).update(await readFile(new URL(import.meta.url))).digest('hex').slice(0,14)
const parts=dir+'hdr-'+key+'/'
await mkdir(parts,{recursive:true})
const GiB=1024**3
function headroom(){
 if(process.platform!=='darwin')return freemem()/GiB
 const stats=execFileSync('/usr/bin/vm_stat',{encoding:'utf8'})
 const page=Number(stats.match(/page size of (\d+)/)[1])
 const free=Number(stats.match(/Pages free:\s+(\d+)/)[1])
 const file=Number(stats.match(/File-backed pages:\s+(\d+)/)[1])
 const pressure=execFileSync('/usr/bin/memory_pressure',['-Q'],{encoding:'utf8'})
 const pct=Number(pressure.match(/(\d+)%/)[1])
 if(pct<50){console.warn('Memory pressure',pct);return 0}
 return (free+file)*page/GiB
}
const floor=Math.min(8,totalmem()*.24/GiB)
const N=3840*2160*3
const pcm=parts+'audio.s16le'
const getFrames=path=>Number(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',path],{encoding:'utf8'}))
const frames=test?120:5160
const files=[]
const start=performance.now()
const tags=['-color_range','tv','-color_primaries','bt2020','-color_trc','smpte2084','-colorspace','bt2020nc']
async function part(first,end,path){
 const token='/'+randomBytes(24).toString('hex')
 let expected=first,proc,browser,fail,closed=false,watch,done
 const tmp=path+'.tmp.mp4'
 let min=headroom()
 if(min<floor+2)throw Error('Low memory. Run again to resume.')
 const check=()=>{
   min=Math.min(min,headroom())
   if(min<floor){
    fail=Error('Memory guard stopped capture. Finished parts are safe.')
    console.warn('Memory limit reached at frame',expected,'headroom',min)
    proc?.stdin.destroy();proc?.kill('SIGKILL')
    server.closeAllConnections()
    browser?.close().catch(()=>{})
    clearInterval(watch)
   }
 }
 const server=createServer(async(req,res)=>{
  try{
   if(req.method==='GET'&&req.url.split('?')[0]===token+'/'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(pageSource);return
   }
   if(req.method!=='POST'||req.url!==token+'/'+expected||Number(req.headers['content-length'])!==N||!proc||closed||fail){
    res.writeHead(404);res.end();return
   }
   let len=0
   for await(const chunk of req){
    if(fail)throw fail
    len+=chunk.length
    if(!proc.stdin.write(chunk))await once(proc.stdin,'drain')
   }
   assert.equal(len,N)
   expected++
   res.end('ok')
  }catch(e){fail=e;res.writeHead(500);res.end(e.message)}
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 try{
  browser=await webkit.launch()
  watch=setInterval(check,750)
  const p=await browser.newPage({viewport:{width:3840,height:2160},deviceScaleFactor:1})
  p.on('pageerror',err=>{fail=err;console.error(err)})
  p.on('console',msg=>{if(msg.type()==='error'){fail=Error(msg.text());console.error(msg.text().slice(0,2500))}})
  await p.goto('http://127.0.0.1:'+server.address().port+token+'/?test=1&skip=1&mute=1&hdr=0')
  await p.waitForFunction(()=>window.take!=null,null,{timeout:20000})
  assert.deepEqual(await p.evaluate(()=>[document.querySelector('#garden').width,document.querySelector('#garden').height,window.seconds]),[3840,2160,86])
  if(!existsSync(pcm)){
   const bytes=await p.evaluate(()=>window.mix())
   const audio=await open(pcm+'.tmp','w')
   try{for(let i=0;i<bytes;i+=262144)await audio.write(Buffer.from(await p.evaluate(n=>window.chunk(n),i),'base64'))}
   finally{await audio.close()}
   await rename(pcm+'.tmp',pcm)
  }
  if(first)await p.evaluate(n=>{
   // Preserve every simulation step and the eight-sample jitter phase.
   for(let i=0;i<n;i++)window.take(i/60,i===Math.max(0,n-24-(n%8)),i<n-24-(n%8)?1:2)
  },first)
  check()
  if(fail)throw fail
  proc=spawn('ffmpeg',['-nostdin','-hide_banner','-v','error','-y','-filter_threads','1','-threads','1','-thread_queue_size','1','-f','rawvideo','-pixel_format','yuv420p10le','-video_size','3840x2160','-framerate','60',...tags,'-i','pipe:0','-an','-c:v','hevc_videotoolbox','-profile:v','main10','-pix_fmt','p010le','-realtime','1','-b:v','64M','-g','60','-bf','0','-bsf:v','hevc_metadata=colour_primaries=9:transfer_characteristics=16:matrix_coefficients=9:video_full_range_flag=0:chroma_sample_loc_type=1',...tags,'-tag:v','hvc1',tmp],{stdio:['pipe','ignore','inherit']})
  proc.stdin.on('error',e=>{fail=e})
  done=once(proc,'exit').then(([code])=>{closed=true;return code})
  await p.evaluate(async([start,end])=>{
    // Send in a dedicated worker. The renderer waits for each encoder write.
    const blob=new Blob([`onmessage=async e=>{
     try{
      const [url,frame]=e.data
      const r=await fetch(url,{method:'POST',body:frame,cache:'no-store'})
      postMessage(r.ok?await r.text():'Frame rejected')
     }catch(err){postMessage(String(err))}
    }`],{type:'text/javascript'})
    const worker=new Worker(URL.createObjectURL(blob))
    for(let i=start;i<end;i++){
     const frame=window.take(i/60,i===0)
     const ack=new Promise((ok,bad)=>{worker.onmessage=e=>e.data==='ok'?ok():bad(Error(e.data));worker.onerror=e=>bad(Error(e.message))})
     worker.postMessage([location.href.split('?')[0]+i,frame])
     await ack
    }
    worker.terminate()
  },[first,end])
  proc.stdin.end()
  assert.equal(await done,0);assert.equal(expected,end)
  if(fail)throw fail
  assert.equal(getFrames(tmp),end-first)
  await rename(tmp,path)
  console.log(end,'frames, minimum free + file cache',min.toFixed(1),'GiB, elapsed',Math.round((performance.now()-start)/1000),'s')
 }catch(e){throw fail||e}
 finally{
  clearInterval(watch)
  if(proc&&!closed){proc.stdin.destroy();proc.kill('SIGKILL');await done}
  server.closeAllConnections();server.close();await browser?.close()
 }
}
console.log('Render parts',key,'at 3840 × 2160, 60 fps. Memory guard',floor,'GiB')
async function capture(first,end){
 const file='part-'+first+'-'+end+'.mp4'
 if(!existsSync(parts+file)||getFrames(parts+file)!==end-first||!existsSync(pcm)){
  try{await part(first,end,parts+file)}
  catch(e){
   if(!/Memory guard/.test(e.message)||end-first<30)throw e
   await new Promise(resolve=>setTimeout(resolve,1800))
   const mid=first+Math.floor((end-first)/2)
   await capture(first,mid);await capture(mid,end)
   return
  }
 }
 files.push("file '"+file+"'")
}
for(let first=0;first<frames;first+=block){
 await capture(first,Math.min(frames,first+block))
}
await writeFile(parts+'list.txt',files.join('\n')+'\n')
const temp=parts+'final.mp4'
execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','concat','-safe','1','-i',parts+'list.txt','-f','s16le','-ar','48000','-ac','2','-i',pcm,'-map','0:v','-map','1:a','-c:v','copy',...tags,'-tag:v','hvc1','-c:a','aac','-b:a','256k','-t',String(frames/60),'-movflags','+faststart+write_colr','-metadata','title=游园 · 姑苏夜游 · 4K HDR',temp],{stdio:'inherit'})
assert.equal(getFrames(temp),frames)
const target=test?dir+'pq-sample.mp4':output
await rename(temp,target)
console.log('Saved',target)
