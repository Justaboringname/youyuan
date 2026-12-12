import {wet, shore, island, random} from './plan.js'

// Squared distance to the nearest segment, including the inner shore.
function waterDistance(x, z) {
  if (wet(x, z)) return 0
  let best = Infinity
  for (const loop of [shore, island]) {
    let [a, b] = loop[loop.length-1]
    for (const [c, d] of loop) {
      const dx=c-a, dz=d-b
      const k=Math.max(0, Math.min(1, ((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
      best=Math.min(best, (x-a-dx*k)**2+(z-b-dz*k)**2)
      a=c; b=d
    }
  }
  return Math.sqrt(best)
}

const silent = {update(){},volume(){},note(){}}
const scale = [146.83, 164.81, 196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.26, 783.99, 880, 987.77]

// Called only from a user gesture. Test URLs never create an audio device.
export function createAudio(offline=null) {
  if (!offline&&new URLSearchParams(location.search).get('mute') === '1') return silent
  const WebAudio = window.AudioContext || window.webkitAudioContext
  if (!WebAudio) return silent
  let ctx
  try { ctx=offline||new WebAudio() } catch { return silent }
  const rng=random(262), sr=ctx.sampleRate
  let at=0
  const nowAt=()=>offline?at:ctx.currentTime
  const ramp=(p,v,t=.2)=>p.setTargetAtTime(v,nowAt(),t)
  function gain(to, v=1) {
    const n=ctx.createGain()
    n.gain.value=v
    n.connect(to)
    return n
  }
  function pan(to, v) {
    if (!ctx.createStereoPanner) return to
    const n=ctx.createStereoPanner()
    n.pan.value=v
    n.connect(to)
    return n
  }
  function filter(to, mode, f, q=.65){
    const n=ctx.createBiquadFilter()
    n.type=mode; n.frequency.value=f; n.Q.value=q; n.connect(to)
    return n
  }
  const master=gain(ctx.destination,0), sum=gain(master,.82), notes=gain(sum)
  const ir=ctx.createBuffer(2, Math.ceil(sr*2.05),sr)
  for (let c=0;c<2;c++) {
    const data=ir.getChannelData(c)
    for(let i=0;i<data.length;i++) {
      const t=i/sr
      data[i]=t>.026 ? (rng()*2-1)*Math.exp(-3*t) : 0
    }
  }
  const hall=ctx.createConvolver()
  hall.buffer=ir
  hall.connect(filter(gain(sum,.24),'lowpass',4100))
  notes.connect(hall)
  const river=gain(sum,0), stage=gain(notes,0)
  // Separate looping buffers keep the two banks from moving in unison.
  function noise(to, seconds){
    const b=ctx.createBuffer(1,Math.ceil(sr*seconds),sr)
    const a=b.getChannelData(0)
    for(let i=0;i<a.length;i++) a[i]=rng()*2-1
    const src=ctx.createBufferSource()
    src.buffer=b; src.loop=true; src.connect(to); src.start()
    return src
  }
  const wind1=filter(gain(pan(sum,-.45),.12),'bandpass',230,.62)
  const wind2=filter(gain(pan(sum,.5),.075),'bandpass',465,.74)
  noise(wind1,5.43); noise(wind2,6.95)
  const brook=filter(gain(pan(river,-.35),.09),'bandpass',740,.7)
  const wash=filter(gain(pan(river,.42),.04),'bandpass',2100,.6)
  noise(brook,3.73); noise(wash,4.47)
  // Only the sustained breath is noise. Vibrato is shared between partials.
  const breath=filter(gain(stage,.06),'bandpass',2400,1.9)
  noise(breath,3.12)
  function tone(to,f,t,d,level,{attack=.008,end=f,bow=false,phase=0}={}){
    const v=gain(to,0), o=ctx.createOscillator()
    o.type='sine'
    o.frequency.setValueAtTime(f,t)
    o.frequency.exponentialRampToValueAtTime(end,t+Math.min(bow?.16:d*.45,.32))
    if (bow) {
      for(let i=.17;i<d;i+=.024)
        o.frequency.linearRampToValueAtTime(end*(1+.004*Math.sin(i*31+phase)*Math.min(1,2*i)),t+i)
    }
    v.gain.setValueAtTime(0,t)
    v.gain.linearRampToValueAtTime(level,t+attack)
    if (bow) {
      v.gain.linearRampToValueAtTime(level*.72,t+d*.62)
      v.gain.setTargetAtTime(0,t+d*.69,d*.066)
    } else v.gain.exponentialRampToValueAtTime(.000005,t+d)
    o.connect(v); o.start(t); o.stop(t+d+.035)
  }
  function pluck(n,t,level=.125,side=rng()*.55-.275) {
    const f=scale[n], out=pan(notes,side)
    // Stiff string: short bright attack and a subtle beating fundamental.
    const partials=[1,.295,.16,.075,.032,.025]
    for(let h=1;h<=partials.length;h++) {
      const harmonic=f*h*(1+.00021*h*h)
      tone(out,harmonic*1.007,t,3.45/Math.sqrt(h),level*partials[h-1],
        {end:harmonic,attack:.005})
    }
    tone(out,f*1.003,t+.008,2.23,level*.22)
    tone(out,f*.49,t,.089,level*.115)
  }
  function flute(t) {
    const songs=[[5,6,7,6,5,3],[8,7,5,6,5],[6,7,8,10,8,7]]
    const seq=songs[Math.floor(rng()*songs.length)]
    let prev=scale[seq[0]]*.95
    for(const n of seq) {
      const f=scale[n], d=.68+rng()*.92
      const slide=f*.78+prev*.22, ph=rng()*6
      for (const [h,v] of [[1,.108],[2,.026],[3,.01]])
        tone(stage,h*slide,t,d,v,{attack:.106,end:h*f,bow:true,phase:ph})
      t+=d*.85; prev=f
    }
  }
  function insect(t) {
    const side=pan(sum,(rng()>.5?1:-1)*(.3+rng()*.63))
    const base=2650+1120*rng(), pulses=3+Math.floor(3*rng())
    const level=.003+.003*rng()
    for(let i=0;i<pulses;i++){
      tone(side,base,t,.105,level,{end:base*1.044,attack:.023})
      tone(side,base*1.036,t+.007,.083,level*.38,{end:base*1.06,attack:.018})
      t+=.079+rng()*.02
    }
  }
  let chirps=1, phrase=7, drops=.8, breeze=0, melody=1, creek=0
  function update(dt,t,p) {
    const now=nowAt()+.015
    if ((breeze-=dt)<=0) {
      const dist=waterDistance(p.x,p.z)
      creek=1/(1+(dist/5)**2+(p.y/5.7)**2)
      ramp(river.gain,creek,.32)
      ramp(stage.gain,.42/(1+((p.x-26)**2+(p.z+3.5)**2+p.y*p.y)/60),.58)
      ramp(wind1.frequency,220+53*Math.sin(t*.28)+46*Math.sin(t*.72))
      ramp(wind2.frequency,429+80*Math.cos(t*.44)+82*Math.cos(t*.14))
      ramp(wash.frequency,1900+260*Math.sin(2.4*t))
      ramp(brook.frequency,705+97*Math.cos(1.47*t))
      breeze=.1
    }
    if((chirps-=dt)<0){insect(now); chirps=.87+rng()*4.65}
    if((drops-=dt)<0){
      if (creek>.05) {
        const f=435+rng()*530
        tone(pan(river,rng()*1.64-.82),f,now,.13,.009+rng()*.016,{end:f*(1.51+rng()*.4)})
      }
      drops=.27+rng()*1.48
    }
    if((phrase-=dt)<0) {
      pluck(Math.floor(3+rng()*8),now,.042)
      if(rng()<.47) pluck(Math.floor(3+rng()*5),now+.76,.034)
      phrase=9+rng()*16
    }
    if((melody-=dt)<0){
      if((p.x-26)**2+(p.z+3.5)**2<24*24){
        flute(now); melody=9+rng()*7
      } else melody=1
    }
  }
  function note(type,index=0) {
    const now=nowAt()+.012
    if(type==='light') {
      pluck([3,5,7,6,8,5,7,4,6,3,2,4,7,5][index]??5,now)
      phrase=Math.max(phrase,5)
    }
    if(type==='friend') [7,8,10].forEach((n,i)=>pluck(n,now+i*.196,.077,i*.16-.16))
    if(type==='guide') [10,12].forEach((n,i)=>tone(notes,scale[n],now+.14*i,.97,.025))
    if(type==='finish') [0,2,5,7,8,10,12].forEach((n,i)=>pluck(n,now+.85+i*.49,.084,Math.sin(i)*.48))
  }
  function volume(v) {
    const value=Math.min(1,Math.max(0,v))
    if(!offline&&value>0&&ctx.state==='suspended')ctx.resume().catch(()=>{})
    ramp(master.gain,value,.037)
  }
  return {update,note,volume,score:offline?{seek(t){at=t},pluck,flute}:undefined}
}
