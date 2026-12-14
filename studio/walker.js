import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batch } from '../kit/batch.js'

const radius = .17, tau = Math.PI * 2
const hip = .2845
const durations = {wave:1.38,reach:.83,pet:1.47,cheer:1.08,drink:1.59}
const ease = (t,a,b) => T.MathUtils.smoothstep(t,a,b)
const slideAxes = Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
const leather = 0x693d32, walnut = 0x422d31, copper = 0xb76a36
const gold = 0xffc554, red = 0xdc492a, teal = 0x2e937f, skin = 0xffc280

function traveler() {
  const root = new T.Group()
  root.name = 'traveler'
  const ball = new T.SphereGeometry(1,14,10)
  const box = new RoundedBoxGeometry(1,1,1,2,.155)
  const tube = new T.CylinderGeometry(1,1,1,14)
  const solid = new Map()
  const part = name => {
    const group = new T.Group()
    group.name = name
    return group
  }
  function shape(parent,geometry,c,x,y,z,w,h,d) {
    if (!solid.has(c)) solid.set(c,new T.MeshLambertMaterial({color:c}))
    const mesh = new T.Mesh(geometry,solid.get(c))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  }
  const oval = (p,...args) => shape(p,ball,...args)
  const pack = (p,...args) => shape(p,box,...args)
  const cyl = (p,...args) => shape(p,tube,...args)

  // Assemble rigid pieces separately, so the joints survive material batching.
  const body=part('coat'), cape=part('cape'), head=part('head'), eyes=part('eyes')
  const legs=[], arms=[], knees=[], elbows=[]
  for (const side of [-1,1]) {
    const boot=part('boot'),thigh=part('thigh'),arm=part('sleeve'),hand=part('forearm')
    oval(thigh,0x374558,0,-.063,0,.068,.092,.071)
    cyl(boot,leather,0,-.177,0,.065,.104,.067)
    cyl(boot,copper,0,-.135,0,.073,.037,.073)
    pack(boot,walnut,0,-.263,.026,.144,.043,.202)
    oval(boot,0x935134,0,-.223,.028,.072,.052,.103)
    oval(boot,gold,side*.064,-.159,.004,.009,.016,.017)
    for(const mesh of boot.children)mesh.position.y+=.126
    boot.position.y=-.126
    thigh.position.set(side*.079,hip,0)
    knees.push(batch(boot))
    legs.push(batch(thigh).add(boot))

    oval(arm,0xb43928,0,-.072,0,.069,.114,.071)
    cyl(hand,0x713936,0,-.052,0,.058,.052,.060)
    cyl(hand,gold,0,-.042,0,.060,.016,.062)
    oval(hand,skin,0,-.102,.013,.051,.057,.054)
    oval(hand,skin,-side*.027,-.09,.048,.027,.035,.028)
    hand.position.y=-.105
    arm.position.set(side*.153,.519,0)
    arm.rotation.z=side*.15
    elbows.push(batch(hand))
    arms.push(batch(arm).add(hand))
  }

  shape(body,new T.CylinderGeometry(.129,.167,.27,14),0x256b6e,0,.407,0,1,1,.83)
  cyl(body,0xf1a83d,0,.281,0,.169,.022,.143)
  cyl(body,leather,0,.347,0,.163,.045,.139)
  pack(body,gold,0,.347,.142,.061,.045,.023)
  pack(body,walnut,0,.347,.155,.032,.020,.005)
  for(const sign of [-1,1]) {
    pack(body,leather,sign*.105,.464,.084,.027,.157,.025).rotation.z=-sign*.15
  }
  oval(body,teal,0,.562,.008,.186,.066,.156)
  oval(body,0x66c4a6,0,.544,.033,.161,.042,.141)
  oval(body,gold,0,.519,.169,.034,.034,.018)
  oval(body,0xf8eeab,0,.524,.184,.017,.017,.006)

  // A rolled wool blanket, two cinches and a brass clasp read from behind.
  const bag=part('backpack'),cup=part('cup')
  pack(bag,leather,0,.414,-.215,.267,.225,.152)
  pack(bag,copper,0,.398,-.254,.244,.172,.108)
  pack(bag,0xda8e44,0,.452,-.284,.255,.084,.071)
  pack(bag,leather,0,.415,-.320,.048,.105,.012)
  pack(bag,gold,0,.405,-.329,.051,.040,.008)
  cyl(bag,0x67af9c,0,.538,-.223,.055,.317,.055).rotation.z=Math.PI/2
  for(const sign of [-1,1]) {
    cyl(bag,walnut,sign*.093,.538,-.223,.059,.029,.059).rotation.z=Math.PI/2
    cyl(bag,0xb6d9a1,sign*.160,.538,-.223,.037,.007,.037).rotation.z=Math.PI/2
  }
  cyl(cup,teal,0,0,0,.054,.105,.054)
  cyl(cup,gold,0,.047,0,.059,.017,.059)
  cyl(cup,0x5ebdd4,0,.056,0,.046,.002,.046)
  cup.visible=false

  // Curved cloth with a scalloped gold hem. Its pivot is at the collar.
  const cloth = new T.BufferGeometry(), pos=[], indices=[], hues=[]
  const folds=18
  for(const [row,col] of [[0,0xa32b26],[.42,red],[.87,0xe44a28],[.88,gold],[.94,gold],[1,0x9f3325]]) {
    for(let i=0;i<=folds;i++) {
      const a=(i/folds-.5)*3.15, flute=Math.cos(a*12)
      const r=.166+row*(.073+.012*flute)
      pos.push(r*Math.sin(a), -row*(.335+.015*flute), -.017-.089*row-r*Math.cos(a)*.77)
      hues.push(...new T.Color(col).multiplyScalar(.92+.08*flute).toArray())
      const k=pos.length/3-1, j=k-folds-1
      if(i && j>0) indices.push(j-1,j,k-1,k-1,j,k)
    }
  }
  cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  cloth.setAttribute('color',new T.Float32BufferAttribute(hues,3))
  cloth.setIndex(indices);cloth.computeVertexNormals()
  const clothMesh=new T.Mesh(cloth,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  clothMesh.castShadow=clothMesh.receiveShadow=true
  cape.position.set(0,.545,0);cape.add(clothMesh)

  const hair=0x4f3026, ink=0x291f28
  oval(head,hair,0,.173,-.018,.218,.207,.192)
  oval(head,skin,0,.159,.033,.204,.176,.177)
  for(const side of [-1,1]) {
    oval(head,skin,side*.191,.143,.037,.035,.044,.03)
    oval(head,hair,side*.17,.211,.089,.044,.096,.058).rotation.z=side*.26
    oval(head,0xf28968,side*.116,.118,.174,.034,.014,.009).rotation.y=side*.63
    oval(eyes,ink,side*.074,0,.198,.020,.030,.013)
    oval(eyes,0xfff7dd,side*.074-.005,.011,.209,.006,.007,.004)
  }
  eyes.position.y=.164
  for (let i=-2;i<=2;i++) {
    oval(head,hair,.063*i,.264+.009*Math.abs(i),.161-i*i*.01,.051,.063,.032).rotation.z=-.56
  }
  for (const side of [-1,1]) {
    oval(head,0x863d32,side*.012,.103,.199,.016,.005,.004).rotation.z=side*.35
  }
  // A lopsided felt cap with a little pair of leaves pinned to the brim.
  oval(head,red,-.018,.326,-.031,.24,.129,.224).rotation.z=-.13
  oval(head,0xb23022,0,.292,-.021,.251,.056,.226)
  oval(head,red,0,.305,-.02,.255,.048,.229)
  oval(head,gold,-.161,.31,.162,.031,.03,.02)
  oval(head,0x77b84c,-.204,.357,.126,.029,.073,.022).rotation.z=.72
  oval(head,0xc6d957,-.17,.372,.13,.021,.057,.021).rotation.z=.19
  head.position.set(0,.593,.006)

  batch(head);batch(eyes);batch(body)
  head.add(eyes)
  body.add(head,cape,batch(bag),batch(cup),...arms)
  root.add(body,...legs)
  return {root,body,head,cape,eyes,legs,arms,knees,elbows,bag,cup}
}

function startPosition(runtime) {
  const free=(x,z)=>runtime.walkable(x,z,radius)
  const markers=runtime.plan.markers.filter(o=>o.type==='spawn')
  for(const marker of markers) if(free(...marker.at)) return marker
  if(free(0,0)) return {at:[0,0]}
  const extent=Math.hypot(...runtime.plan.data.size)*.55
  for(let ring=1;ring*.32<extent;ring++) {
    const count=ring*7
    for(let i=0;i<count;i++) {
      const a=tau*i/count,x=ring*.32*Math.sin(a),z=ring*.32*Math.cos(a)
      if(free(x,z)) return {at:[x,z]}
    }
  }
  return null
}

export function createWalker(runtime) {
  const {root:model,body,head,cape,eyes,legs,arms,knees,elbows,bag,cup}=traveler()
  const spawn=startPosition(runtime)
  const pos=model.position
  if(spawn) {
    const [x,z]=spawn.at
    pos.set(x,runtime.groundAt(x,z),z)
    model.rotation.y=(spawn.yaw??0)*Math.PI/180
  } else model.visible=false
  let clock=0, phase=0, motion=0, sprint=0, disposed=false
  let action=null, seated=null, returnTo=null, seatTime=0
  const idleKeys=new Set()

  function act(kind,targetXZ) {
    if(!spawn||disposed||!Object.hasOwn(durations,kind))return false
    const dx=(targetXZ?.[0]??targetXZ?.x)-pos.x
    const dz=(targetXZ?.[1]??targetXZ?.z)-pos.z
    action={kind,elapsed:0,yaw:Math.hypot(dx,dz)>.001?Math.atan2(dx,dz):null}
    return true
  }

  function sit(bench) {
    if(!spawn||disposed||bench?.type!=='bench'||!bench.at)return false
    if(!seated)returnTo={position:pos.clone(),yaw:model.rotation.y}
    seated=bench
    const [x,z]=bench.at, yaw=(bench.yaw??0)*Math.PI/180, s=bench.scale??1
    // Four planks end at local +Z .254. Keep the knees clear of this lip.
    const front=.254*s-.018
    const base=runtime.plan.height?.(x,z)??runtime.groundAt(x,z)
    pos.set(x+front*Math.sin(yaw),base+.445*s+.069-hip,z+front*Math.cos(yaw))
    model.rotation.y=yaw
    action=null
    motion=sprint=seatTime=0
    tick(0,0,idleKeys)
    return true
  }

  function stand() {
    if(!seated||disposed)return false
    pos.copy(returnTo.position)
    model.rotation.y=returnTo.yaw
    seated=returnTo=action=null
    tick(0,0,idleKeys)
    return true
  }

  function advance(dx,dz) {
    const x=pos.x+dx,z=pos.z+dz
    if(runtime.walkable(x,z,radius)) { pos.x=x;pos.z=z;return }
    // Project the step onto candidate tangents. Testing the longest available
    // projection also allows a single forward key to slide along a slanted wall.
    let best=.01*Math.hypot(dx,dz), mx=0, mz=0
    for(const [u,v] of slideAxes) {
      const length=dx*u+dz*v
      if(Math.abs(length)<=best) continue
      if(runtime.walkable(pos.x+length*u,pos.z+length*v,radius)) {
        best=Math.abs(length); mx=length*u; mz=length*v
      }
    }
    pos.x+=mx;pos.z+=mz
  }

  function tick(dt,theta,keys) {
    if(!spawn || disposed) return ''
    dt=T.MathUtils.clamp(dt,0,1)
    clock+=dt
    const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
    const right=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
    const forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
    const len=Math.hypot(right,forward), fast=keys.has('ShiftLeft')||keys.has('ShiftRight')
    if(seated&&len&&dt>0)stand()
    if(seated)seatTime+=dt
    const x=pos.x,z=pos.z
    if(len>0 && dt>0) {
      if(action)action.yaw=null
      const distance=dt*(fast?3.32:1.72), steps=Math.ceil(distance/.05)
      const c=Math.cos(theta),s=Math.sin(theta)
      const dx=(right*c-forward*s)*distance/(steps*len)
      const dz=(-right*s-forward*c)*distance/(steps*len)
      for(let i=0;i<steps;i++) advance(dx,dz)
      const yaw=Math.atan2(dx,dz)-model.rotation.y
      model.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-18*dt))
      pos.y=runtime.groundAt(pos.x,pos.z)
    } else if(!seated&&action?.yaw!=null) {
      const angle=action.yaw-model.rotation.y
      model.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-16*dt))
    }
    const travel=Math.hypot(pos.x-x,pos.z-z)
    motion=T.MathUtils.damp(motion,travel>.00001?1:0,15,dt)
    sprint=T.MathUtils.damp(sprint,fast&&travel>.00001?1:0,10,dt)
    phase=(phase+travel*tau/(.72+.26*sprint))%tau
    const swing=Math.sin(phase)*motion, bounce=Math.abs(Math.cos(phase))*motion
    const breath=Math.sin(clock*2.75)
    if(action) {
      action.elapsed+=dt
      if(action.elapsed>=durations[action.kind])action=null
    }
    const kind=action?.kind, t=action?action.elapsed/durations[kind]:0
    const weight=ease(t,0,.255)*(1-ease(t,.71,1))
    const stroke=Math.sin(5*tau*t/2)
    const cheer=kind==='cheer', sip=kind==='drink'
    const lean=kind==='pet'?.69+.062*stroke:kind==='reach'?.24:sip?-.076:0
    // Brief anticipation, ballistic flight and a soft landing, all relative
    // to the foot frame. World position stays available for collision queries.
    const u=T.MathUtils.clamp((t-.22)/.53,0,1)
    const jump=cheer&&!seated?.212*4*u*(1-u):0
    const squat=cheer&&!seated?.049*(Math.sin(Math.PI*ease(t,0,.22))+Math.sin(Math.PI*ease(t,.75,1))):0
    const settle=seated?.079*(1-ease(seatTime,0,.29)):0
    body.position.y=.006*breath+(.021+.018*sprint)*bounce
    body.rotation.x=.078*motion+.1*sprint+weight*lean+(seated?.071+settle:0)
    body.position.y+=jump-squat+settle+hip*(1-Math.cos(body.rotation.x))
    body.position.z=-hip*Math.sin(body.rotation.x)
    body.rotation.y=-.095*swing
    head.rotation.x=-.12-.022*breath-.065*motion+.025*bounce
    head.rotation.y=.14*Math.sin(clock*.88)*(1-motion)+.055*swing
    head.rotation.x+=weight*(sip?.013:cheer?-.17:kind==='pet'?.11:kind==='reach'?.14:0)
    head.rotation.z=weight*(kind==='wave'?.128:kind==='pet'?-.085:0)
    eyes.scale.y=1-.94*Math.max(0,1-Math.abs((clock%3.91)-3.59)/.091)
    cape.rotation.x=.032*Math.sin(clock*2.8)+.085*motion+.078*sprint+.035*bounce
    cape.rotation.x-=lean*weight*.79
    cape.scale.y=seated?.673:1
    bag.scale.z=cape.scale.z=seated?Math.min(1,.63*(seated.scale??1)):1
    for(let i=0;i<2;i++) {
      const sign=i===0?-1:1
      legs[i].rotation.x=seated?-1.539:sign*swing*(.56+.24*sprint)-jump*1.29
      legs[i].position.y=hip+Math.max(0,-sign*Math.cos(phase))*.038*motion+jump+settle
      knees[i].rotation.x=seated?1.48+sign*.092*Math.sin(clock*3.2):jump*2.27
      const arm=arms[i], elbow=elbows[i]
      const resting=seated?-.76:-sign*swing*(.63+.29*sprint)-.11
      arm.rotation.set(resting,0,sign*.15,'YXZ')
      elbow.rotation.set(seated?-.36:0,0,0)
      if(!action||(!cheer&&i===0))continue
      const pose=(pitch,yaw,roll,bend,twist=0)=>{
        arm.rotation.set(T.MathUtils.lerp(resting,pitch,weight),weight*yaw,
          T.MathUtils.lerp(sign*.15,roll,weight),'YXZ')
        elbow.rotation.set(T.MathUtils.lerp(elbow.rotation.x,bend,weight),0,twist*weight)
      }
      if(kind==='wave')pose(-2.15,0,.99,-.94,.52*stroke)
      if(kind==='reach')pose(-1.58,-.48,0,-.24)
      if(kind==='pet')pose(-1.38,-.53,.074,-.32+.233*stroke)
      if(cheer)pose(-2.41,0,sign*.702,-.32)
      if(sip)pose(-1.71,-.453,0,-.986-.121*Math.sin(tau*t))
    }
    cup.visible=sip&&weight>.001
    if(cup.visible) {
      // Follow the palm in coat coordinates but keep the cup upright until the sip.
      cup.position.set(-.029,-.105,.012).applyQuaternion(elbows[1].quaternion)
        .add(elbows[1].position).applyQuaternion(arms[1].quaternion).add(arms[1].position)
      cup.position.z+=.099
      cup.position.y+=.044
      cup.scale.setScalar(ease(weight,0,.52))
      cup.rotation.x=-.65*ease(t,.26,.49)*(1-ease(t,.62,.745))
    }
    return runtime.triggersAt(pos.x,pos.z).find(o=>o.tag)?.tag??''
  }
  function dispose() {
    if(disposed)return
    disposed=true
    seated=returnTo=action=null
    model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    model.removeFromParent()
    model.clear()
  }
  return {model,tick,dispose,act,sit,stand,get seated(){return seated}}
}
