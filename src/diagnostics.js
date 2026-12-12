// Opt-in, silent benchmark. Safari exposes this document's name via Apple Events,
// so no developer menu or "JavaScript from Apple Events" preference is needed.
export function diagnostics(render,settings,query) {
 const {hdr,renderer}=render
 const report={display:[screen.width,screen.height,devicePixelRatio],viewport:[innerWidth,innerHeight],rounds:[]}
 const title=phase=>document.title=phase+' '+JSON.stringify({...report,hdr:hdr.state})
 let start=0,count=0,phase=0,settle=0,copy=0,previous=0,gaps=[],hidden=0,blurred=0
 const cases=query.has('compare')?[[true,1],[false,1],[true,0],[true,.75]]:[[settings.hdr,settings.quality]]
 function change(){
  const [on,ratio]=cases[phase]
  settings.hdr=on;hdr.set(on);settings.quality=ratio;render.resize()
 }
 change();title('Init')
 return (now)=>{
  if(phase>=cases.length)return
  if(!settle){settle=now;return}
  if(now-settle<1300)return
  if(!start){
   report.viewport=[innerWidth,innerHeight]
   start=previous=now;copy=0;gaps=[];hidden=blurred=0;title('Run');return
  }
  gaps.push(now-previous);previous=now
  if(document.hidden)hidden++
  if(!document.hasFocus())blurred++
  copy+=hdr.state.lastCopy||0
  count++
  if(now-start<(query.has('compare')?3200:6500))return
  gaps.sort((a,b)=>a-b)
  const w=renderer.domElement.width,h=renderer.domElement.height
  report.rounds.push({w,h,count,hidden,blurred,medianMs:+gaps[Math.floor(count*.5)].toFixed(2),p95Ms:+gaps[Math.floor(count*.95)].toFixed(2),maxMs:+gaps[count-1].toFixed(2),hdr:hdr.state.active,fps:+(count*1000/(now-start)).toFixed(2),copyMs:hdr.state.active?+(copy/count).toFixed(3):null})
  if(phase===0)hdr.sample()
  phase++;start=settle=count=0
  if(phase>=cases.length)setTimeout(()=>title('Done'),950)
  else setTimeout(change,375)
 }
}
