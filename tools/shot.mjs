import {webkit} from 'playwright'
import {fileURLToPath} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const args=process.argv.slice(2), arg=(k,f)=>args.find(a=>a.startsWith('--'+k+'='))?.split('=').slice(1).join('=')??f
const test=args.includes('--test')
if(!args.includes('--built'))await import('./build.mjs')
const scratch=fileURLToPath(new URL('../work/',import.meta.url))
await mkdir(scratch,{recursive:true})
process.env.TMPDIR=scratch
const browser=await webkit.launch()
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:+arg('w',1360),height:+arg('h',810)}})
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());if(msg.type()!=='debug')console.log(msg.type(),msg.text().slice(0,1800))})
 page.on('pageerror',e=>{console.error(e.message,e.stack);errors.push(e.message)})
 const url=new URL('../index.html',import.meta.url)
 url.search=new URLSearchParams(arg('url',''))
 for(let k of ['skip','all','cam','look','pos','only','hide','hdr','tour','q','release','sky'])if(arg(k))url.searchParams.set(k,arg(k))
 url.searchParams.set('mute','1');url.searchParams.set('test','1')
 const shot=async name=>{assert.match(name,/^[\w-]+$/);await page.screenshot({path:scratch+name+'.png'});console.log(name+'.png')}
 const state=()=>page.evaluate(()=>window.garden.status())
 await page.goto(url.href)
 await page.waitForFunction(()=>window.garden?.frames>3,null,{timeout:25000})
 if(test){
   const {play}=await import('./play.mjs')
   await play({page,shot,state})
 }else{
   await page.waitForTimeout(+arg('wait',1100))
   await shot(arg('name','garden'))
   console.log(await state())
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
