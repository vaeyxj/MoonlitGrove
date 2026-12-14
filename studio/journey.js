import * as T from 'three'
import { createAdventure } from '../kit/adventure.js'
import { times } from '../kit/catalog.js'
import { createEffects } from './effects.js'

const $=id=>document.getElementById(id)
export function createJourney(scene,walker,view,notify,dirty){
  const effects=createEffects(scene,walker)
  let time=scene.plan.data.time,focus=null,roomy=false,elapsed=0,lastTrigger='',silence=0,lastOcclusion=-1
  const cycle=()=>{
    const phases=['morning','day','sunset','night']
    time=phases[(phases.indexOf(time)+1)%4]
    scene.setTime(time);document.body.dataset.time=time
    $('phaseName').textContent=times[time];dirty()
  }
  const game=createAdventure(scene,walker,{
    notify:(text,duration)=>{silence=1.5;notify(text,duration)},
    emit:e=>{
      effects.emit(e)
      if(e.type==='tent')cycle()
      dirty()
      window.dispatchEvent(new CustomEvent('grove:interact',{detail:{
        id:e.id,type:e.type,event:e.event,data:structuredClone(e.data),first:e.first
      }}))
    }
  })
  const pin=new T.Mesh(new T.RingGeometry(.143,.19,36),new T.MeshBasicMaterial({color:0xffeb94,side:T.DoubleSide,transparent:true,depthTest:false}))
  pin.renderOrder=20;pin.rotation.x=-Math.PI/2;pin.visible=false
  scene.root.add(pin)
  const overlay=$('journey'),panel=$('places')
  overlay.hidden=false
  $('phaseName').textContent=times[time]
  $('placeName').textContent=scene.plan.data.name
  $('phase').onclick=cycle
  const close=()=>{panel.hidden=true;$('visits').setAttribute('aria-expanded','false')}
  const use=id=>{close();game.use(id);refresh()}
  const go=point=>{close();game.go(point);refresh()}
  const interact=()=>{
    if(game.route.length)game.cancel()
    else if(focus)use(focus.id)
    else walker.act('wave')
    refresh()
  }
  $('use').onclick=interact
  $('visits').onclick=()=>{
    if(!panel.hidden){close();return}
    const near=game.sorted()
    panel.replaceChildren();panel.hidden=false
    $('visits').setAttribute('aria-expanded','true')
    const p=document.createElement('p')
    p.textContent=near.length?'选一处，角色会走过去互动':'放置路牌、灯、长椅或小羊后就能互动。'
    panel.append(p)
    const total=new Map(),counts=new Map()
    for(const t of game.targets){
      const n=(total.get(t.label)??0)+1
      total.set(t.label,n);counts.set(t.id,n)
    }
    for(const t of near){
      const row=document.createElement('button'),label=document.createElement('span'),dist=document.createElement('small')
      row.className='row'
      label.textContent=(game.visited.has(t.id)?'✓  ':'')+game.label(t)+(total.get(t.label)>1?' · '+counts.get(t.id):'')
      dist.textContent=game.distance(t).toFixed(1)+' 米'
      row.title=t.name+' · '+t.id;row.onclick=()=>use(t.id)
      row.append(label,dist);panel.append(row)
    }
  }
  const overview=()=>{
    roomy=!roomy;view.zoom=roomy?1.52:3.25;view.pitch=roomy?.84:.36
    $('lookName').textContent=roomy?'近看':'俯瞰'
  }
  $('lookName').textContent='俯瞰'
  $('perspective').onclick=overview
  const focusAt=new T.Vector3()
  // Screen-space cue follows its world anchor and never steals a drag on the canvas.
  const cue=$('cue')
  cue.onclick=()=>focus&&use(focus.id)
  function refresh(){
    focus=walker.seated?game.byId.get(walker.seated.id):game.sorted()[0]
    let action='挥手'
    if(game.route.length)action='停止前往'+(game.destination?.name??'目的地')
    else if(focus)action=(game.distance(focus)>focus.range+.01&&!walker.seated?'去':'')+game.label(focus)
    if($('verb').textContent!==action)$('verb').textContent=action
    const status=game.visited.size+' / '+game.targets.length+' 处互动'
    if($('visitCount').textContent!==status)$('visitCount').textContent=status
    if(focus){
      const [x,z]=focus.at
      focusAt.set(x,scene.groundAt(x,z)+focus.y+.12,z)
      if(cue.title!==action)cue.title=action
    }
    pin.visible=!!game.route.length
    if(pin.visible){
      const [x,z]=game.route.at(-1)
      pin.position.set(x,scene.groundAt(x,z)+.04,z)
      pin.scale.setScalar(1+Math.sin(elapsed*6)*.11)
    }
  }
  const v=new T.Vector3(),ray=new T.Raycaster(),faded=new Map(),eye=new T.Vector3()
  const blockers=[]
  for(const [id,group] of scene.byId)for(const child of group.children){
    if(child.name.startsWith('crossing-')||child.name==='bridge')continue
    const bounds=new T.Box3().setFromObject(child)
    if(bounds.max.y-bounds.min.y>.6)blockers.push({child,bounds,id})
  }
  function restore(mat,state){
    Object.assign(mat,state);mat.needsUpdate=true;faded.delete(mat)
  }
  function reveal(camera){
    if(elapsed-lastOcclusion<.072)return
    lastOcclusion=elapsed
    const pos=walker.model.position
    eye.copy(pos);eye.y+=.56
    ray.ray.origin.copy(camera.position);ray.ray.direction.subVectors(eye,camera.position).normalize()
    ray.far=eye.distanceTo(camera.position)-.22
    const seen=new Set()
    for(const {child,bounds,id} of blockers){
      if(walker.seated?.id===id||!ray.ray.intersectsBox(bounds))continue
      const hits=ray.intersectObject(child,true)
      if(!hits.length)continue
      child.traverse(o=>{
        const m=o.material
        if(!m||Array.isArray(m))return
        seen.add(m)
        if(faded.has(m))return
        faded.set(m,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite})
        m.transparent=true;m.opacity=.095;m.depthWrite=false;m.needsUpdate=true
      })
    }
    for(const [m,s] of faded)if(!seen.has(m))restore(m,s)
  }
  function update(dt,keys){
    elapsed+=dt;silence-=dt
    const here=game.tick(dt,view.theta,keys)
    if(here!==lastTrigger){
      if(here&&silence<=0)notify(here)
      lastTrigger=here
    }
    const p=walker.model.position
    view.x=p.x;view.z=p.z;view.y=p.y+(roomy?.74:1.04)
    refresh()
  }
  function render(dt,camera){
    game.afterUpdate()
    effects.update(dt,camera)
    reveal(camera)
    v.copy(focusAt).project(camera)
    cue.hidden=silence>0||!focus||!!walker.seated||!!game.route.length||game.distance(focus)>5.5||v.z>1||v.z<0||Math.abs(v.x)>.94||Math.abs(v.y)>.78
    if(!cue.hidden){
      cue.style.left=(v.x+1)*50+'%'
      cue.style.top=(1-v.y)*50+'%'
    }
  }
  function dispose(){
    close();overlay.hidden=true;cue.hidden=true
    for(const [m,s] of faded)restore(m,s)
    scene.setTime(scene.plan.data.time)
    game.dispose();effects.dispose();pin.removeFromParent();pin.geometry.dispose();pin.material.dispose()
    for(const id of ['phase','visits','perspective','use','cue'])$(id).onclick=null
    panel.replaceChildren()
  }
  refresh()
  return {game,update,render,dispose,interact,use,go,close,overview,cycle}
}
