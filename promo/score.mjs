// "茶叶邮差" · twelve seconds out, twelve seconds home.
// An original, deterministic instrumental. No sample files or synthesizer plug-ins.
// Run node promo/score.mjs to render the 48 kHz 16-bit stereo master.
import { writeFileSync } from 'node:fs'

const sr=48000, duration=24, n=sr*duration, beat=60/120
const wave=seconds=>new Float64Array(Math.ceil(seconds*sr))
const left=wave(duration),right=wave(duration),send=wave(duration)
const tau=2*Math.PI, frequency=key=>440*2**((key-69)/12)
let seed=125901
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const around=v=>(2*random()-1)*v
function place(y,start,level,pan=0,space=.25){
  const offset=Math.round(start*sr)
  const gainL=level*Math.sqrt(.5-.5*pan),gainR=level*Math.sqrt(.5+.5*pan)
  for(let i=Math.max(-offset,0),k=i+offset;i<y.length&&k<n;i++,k++){
    const value=y[i]
    left[k]+=value*gainL; right[k]+=value*gainR; send[k]+=value*level*space
  }
}
// A resonant mode. Partial-specific decay lets the attack lose brightness naturally.
function mode(y,hz,amp,decay,phase=0){
  if(hz>16000)return
  const a=2*Math.cos(tau*hz/sr),r=Math.exp(-1/(decay*sr))
  let v=Math.sin(phase),w=Math.sin(phase-tau*hz/sr)
  for(let i=0,end=Math.min(y.length,Math.ceil(7*decay*sr));i<end;i++){
    y[i]+=amp*v
    const u=a*v-w;w=v;v=u;amp*=r
  }
}
function noise(y,amplitude,decay,cutLow,cutHigh){
  const a=1-Math.exp(-tau*cutLow/sr),b=1-Math.exp(-tau*cutHigh/sr),r=Math.exp(-1/(decay*sr))
  let l=0,h=0
  for(let i=0;i<y.length;i++){
    const s=around(1)
    l+=a*(s-l);h+=b*(s-h);y[i]+=(h-l)*amplitude;amplitude*=r
  }
}
function shape(y,rise,hold,release){
  for(let i=0;i<y.length;i++){
    const t=i/sr
    const a=Math.max(0,Math.min(1,t/rise,1-(t-hold)/release))
    y[i]*=a*a*(3-2*a)
  }
  return y
}
// Nylon strings with a slight pitch spread and a short body impulse.
function strings(t,key,volume,pan,hold=.55){
  const y=wave(hold+.15),f=frequency(key+around(.038)),contact=.184+around(.051)
  const softness=.6+random()*.4
  for(let k=1;k<=19;k++){
    const frequency=f*k*Math.sqrt(1+.000027*k*k)
    const amp=Math.sin(Math.PI*k*contact)/Math.sin(Math.PI*contact)*Math.sin(k*1.175)/k**1.48
    const decay=(.42+(550-f)*.00039)/(1+(k-1)*.46)
    const edge=k===1?1:softness
    const p=around(.17)
    mode(y,frequency,amp*edge*.81,decay,p)
    mode(y,frequency*1.0024,amp*edge*.32,decay*.69,p+.19)
  }
  for(const f0 of [169,276,372,518])mode(y,f0,.042,.031,around(2.8))
  noise(y,.19,.009,450,5200)
  place(shape(y,.0022,hold,.15),t,volume,pan,.34)
}
function bass(t,key,volume,hold){
  const y=wave(hold+.18),f=frequency(key)
  for(let k=0;k<5;k++){
    mode(y,f*(k+1),[1,.49,.23,.073,.025][k],.43/(1+.43*k),.2*k)
  }
  noise(y,.13,.018,80,1830)
  place(shape(y,.008,hold,.18),t,volume,0,.058)
}
function wood(t,key,volume,pan=.06,hold=.46){
  const y=wave(hold+.29),f=frequency(key+around(.016))
  for(const [ratio,a,d] of [[1,.88,.31],[1.0035,.26,.38],[2,.115,.14],[3.96,.105,.074],[8.62,.042,.023],[11.2,.011,.012]]){
    mode(y,f*ratio,a,d,around(.09))
  }
  noise(y,.21,.012,1140,4900)
  place(shape(y,.0038,hold,.29),t,volume,pan,.37)
}
function chime(t,key,amp,pan=0){
  const y=wave(1.85),f=frequency(key)
  for (const [ratio,a,d] of [[1,.75,.53],[1.0029,.27,.37],[2.011,.22,.28],[2.715,.125,.118],[4.16,.076,.116],[5.45,.045,.059]]){
    mode(y,f*ratio,a,d,around(.24))
  }
  place(shape(y,.005,1.41,.44),t,amp,pan,.56)
}
function air(t,key,amp,pan,hold=1.48){
  // Three bowed voices with individual swells.
  const y=wave(hold+.52)
  for(const detune of [-.086,0,.074]){
    const f=frequency(key+detune+around(.009))
    const phase=around(3.14)
    for(let i=1;i<=6;i++)mode(y,f*i,1/(3*i**1.69),3.73,phase*i)
  }
  place(shape(y,.28+around(.1),hold,.52),t,amp,pan,.41)
}
function brush(t,amp,pan){
  const y=wave(.13)
  noise(y,1,.033,3500,11700)
  place(shape(y,.008,.064,.066),t,amp,pan,.185)
}
function foot(t,amp,pan,high=false){
  const y=wave(.28)
  const tone=(high?344:158)+around(11)
  mode(y,tone,.64,.028)
  mode(y,tone*.66,.74,.045)
  mode(y,tone*2.64,.22,.012)
  mode(y,tone*4.76,.08,.009)
  noise(y,.91,.018,320,3600)
  place(shape(y,.0018,.16,.12),t,amp,pan,.23)
}
function pop(t,key,amp,pan){
  const y=wave(.27),f=frequency(key)
  for(let i=0;i<y.length;i++){
    const x=i/sr
    y[i]=Math.exp(-x/.052)*Math.sin(tau*f*(x+.014*Math.exp(-x/.039)))
  }
  place(shape(y,.004,.14,.13),t,amp,pan,.27)
}

// D major, 3/4 with one pickup beat. Every second downbeat marks a new shot.
// Each bar holds bass, a four-string voicing, melody and an orchestration cue.
// Melody offsets are expressed in quarter-note beats.
const bars=[
  [38,[50,57,62,66],[[0,78],[1,76],[1.52,74],[2,69]],'a'],
  [43,[55,59,62,69],[[0,71],[1.53,74],[2,78],[2.53,81]],'a'],
  [35,[54,59,62,66],[[0,83],[.54,81],[1,78],[2,74]],'b'],
  [33,[52,57,61,66],[[0,76],[1.51,73],[2,69]],'b'],
  [43,[55,59,62,66],[[0,71],[.51,74],[1,78]],'a'],
  [42,[54,57,62,69],[[0,81],[1,78],[1.52,76],[2,74]],'a'],
  [40,[52,55,59,62],[[0,76],[.50,74],[1,71]],'b'],
  [33,[52,57,61,67],[[0,73],[1,69],[1.54,71],[2,73],[2.54,76]],'b'],
  [38,[50,57,61,66],[[0,78],[1.54,76],[2,74]],'soft'],
  [43,[55,59,62,66],[[0,71],[1.54,69],[2,74]],'soft'],
  [35,[54,59,62,66],[[0,78],[.5,81],[1,83],[2,86]],'b'],
  [33,[52,57,61,66],[[0,85],[1,81],[1.52,78],[2,76]],'b'],
  [43,[55,59,62,69],[[0,74],[.52,78],[1,79],[2,83]],'a'],
  [33,[52,57,61,67],[[0,81],[.54,76],[1,73],[1.54,69],[2,76]],'a'],
  [38,[50,57,62,66],[[0,74]],'last']
]
wood(.023,69,.23,-.05,.21)
wood(.27,74,.207,.07,.21)
strings(.031,57,.091,-.35,.33)
strings(.265,62,.093,-.24,.27)
for(const [index,[root,chord,melody,style]] of bars.entries()){
  const start=.5+index*3*beat, soft=style==='soft',last=style==='last'
  const gain=soft?.71:1
  const time=offset=>start+offset*beat+around(.006)
  bass(time(0),root,.207*gain,last?1.52:.7)
  if(!last&&!soft&&index!==4&&index!==6){
    bass(time(2.01),root+7,.093,.28)
  }
  const stroke=(b,up,v,hold)=>{
    const notes=up?[...chord].reverse():chord
    for(const [j,note] of notes.entries()){
      strings(time(b+j*.021),note,v*(1+around(.11)),(up?.34:-.33)+around(.11),hold)
    }
  }
  if(last){
    stroke(.018,false,.121,1.39)
    strings(time(.47),69,.10,.33,1.3)
    strings(time(.99),74,.09,.43,1.25)
    chime(time(1.04),86,.081,.25)
  }else{
    strings(time(0),chord[0],.122*gain,-.45,1.07)
    strings(time(.53),chord[1],.083*gain,-.46,.74)
    if(soft||style==='a') {
      strings(time(1),chord[3],.097,.38,.60)
      strings(time(1.54),chord[2],.083,.18,.48)
      if(soft)strings(time(2),chord[1],.075,-.31,.42)
      else stroke(2,true,.055,.163)
    }else{
      stroke(1,false,.071,.25)
      stroke(2,true,.062,.146)
    }
    if(index%2===0||index===7)strings(time(2.55),chord[2],.059,-.15,.164)
    if(!soft){
      foot(time(.014),.064,-.05)
      for(let k=0;k<6;k++)brush(time(k/2+(k%2?.03:0)),[.073,.049,.10,.037,.075,.044][k],.49+around(.08))
      if(style==='b')foot(time(1.02),.046,-.23,true)
    }
  }
  for(const [k,key] of chord.slice(0,3).entries()){
    air(time(0),key,last?.084:soft?.073:.063,[-.72,.59,-.31][k],last?1.27:1.33)
  }
  for(const [k,[b,key]] of melody.entries()){
    const hold=Math.min(.91,((melody[k+1]?.[0]??3)-b)*.495)
    const accent=(k===0?1:b%1>.3?.71:.88)*(1+around(.047))
    const gain=(soft?.17:.219)*accent*Math.min(1,1-(key-78)*.023)
    wood(time(b),key,gain,.048+around(.054),last?1.11:hold)
    strings(time(b+.01),key-12,gain*.32,-.208,hold)
    if([0,2,5,10,12,14].includes(index)&&k===0)chime(time(b+.009),key+12,.043,.32)
  }
}

// Short foley accents. The two wooden taps alternate with the traveler's gait.
for(let i=0;i<8;i++)foot(3.699+i*.33+around(.018),.036+around(.006),i%2?.22:-.22,i%2===0)
pop(7.55,79,.125,-.21)
pop(7.693,83,.108,.24)
chime(7.82,86,.063,.42)
chime(10.65,88,.122,-.22)
chime(10.753,95,.057,.24)
pop(13.06,74,.047,-.28)
for(let i=0;i<7;i++)pop(14.28+random()*.93,[81,83,86,90][i%4],.018+random()*.013,around(.69))
for(let i=0;i<4;i++)chime(15.51+i*.106,[90,93,95,98][i],.045-i*.005,-.53+i*.33)
for(let i=0;i<3;i++)chime(19.8+i*.105,[83,86,91][i],.074,(-1+i)*.35)

// Diffuse stereo room. An orthogonal feedback network plus varied early reflections.
const taps=[[.019,.21,.057],[.027,.042,.241],[.039,.167,.018],[.052,.048,.136],[.066,.109,.025],[.079,.043,.094]]
for(const [seconds,l,r] of taps){
  const delay=Math.round(seconds*sr)
  for(let i=delay;i<n;i++){left[i]+=l*send[i-delay];right[i]+=r*send[i-delay]}
}
const lengths=[1447,1613,1933,2381,2539,2833,3019,3371]
const feedback=lengths.map(d=>10**(-3*d/(sr*1.39)))
const rings=lengths.map(d=>new Float64Array(d)),damped=new Float64Array(8)
for(let i=0;i<n;i++){
  let sum=0
  for(let k=0;k<8;k++){
    const delayed=rings[k][i%lengths[k]]
    damped[k]+=.47*(delayed-damped[k]);sum+=damped[k]
  }
  for(let k=0;k<8;k++){
    rings[k][i%lengths[k]]=send[i]*.45+feedback[k]*(damped[k]-.25*sum)
  }
  left[i]+=.235*(damped[0]+damped[1]-damped[2]-damped[3])
  right[i]+=.235*(damped[4]-damped[5]+damped[6]-damped[7])
}
const drive=1.78,level=.81
for(const channel of [left,right]){
  let dc=0
  for(let i=0;i<n;i++){
    dc+=.0035*(channel[i]-dc)
    const a=Math.min(1,i/700,(n-1-i)/(sr*.59))
    channel[i]=level*Math.tanh((channel[i]-dc)*drive)*a*a*(3-2*a)
  }
}
const file=Buffer.alloc(44+n*4)
file.write('RIFF');file.writeUInt32LE(file.length-8,4);file.write('WAVEfmt ',8)
file.writeUInt32LE(16,16);file.writeUInt16LE(1,20);file.writeUInt16LE(2,22)
file.writeUInt32LE(sr,24);file.writeUInt32LE(sr*4,28);file.writeUInt16LE(4,32)
file.writeUInt16LE(16,34);file.write('data',36);file.writeUInt32LE(n*4,40)
for(let i=0;i<n;i++){
  file.writeInt16LE(Math.round(32767*left[i]+around(.48)),44+4*i)
  file.writeInt16LE(Math.round(32767*right[i]+around(.48)),46+4*i)
}
writeFileSync(new URL('score.wav',import.meta.url),file)
