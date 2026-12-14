import { findPath } from './navigation.js'
import { catalog } from './catalog.js'

// One interaction session per visit. All state lives outside the authored map.
const kinds = {
  sign:['读路牌',1.02,1.52], sheep:['摸摸小羊',.82,.90], bench:['坐下休息',1.14,1.1],
  well:['打水喝',1.27,1.88], stall:['品尝苹果',1.44,2.12], campfire:['点燃营火',1.03,1.13],
  lantern:['点亮路灯',.91,1.93], mill:['停下风车',.96,1.86],
  inn:['敲旅店的门',.96,1.82], cottage:['敲门',.96,1.82], tower:['敲塔门',.96,1.82],
  keep:['敲城堡大门',.96,1.82], tent:['在帐篷小憩',1.34,1.8]
}
const motionKeys=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowUp','ArrowRight','ArrowDown']
const sprint=new Set(['KeyW','ShiftLeft']), idle=new Set()
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const words=(v,alt)=>typeof v==='string'&&v.trim()?v.trim().slice(0,240):alt

export function interactionOf(o, plan) {
  const spec=o.data?.interaction
  if(spec===false||!o.at||o.type==='spawn')return null
  const handoff=o.type==='trigger' && o.data?.event==='delivery.arrive'
  if(!kinds[o.type]&&!handoff&&(!spec||typeof spec!=='object'))return null
  const building=catalog[o.type].group==='建筑'
  const [label,range,y]=kinds[o.type]??[handoff?'交付'+words(o.data.cargo,'货物'):'查看',o.radius??1,.8]
  const scale=o.scale??1, yaw=(o.yaw??0)*Math.PI/180
  const offset=building?(o.depth??o.width)*.5+.12:0
  let at=[o.at[0]+offset*Math.sin(yaw),o.at[1]+offset*Math.cos(yaw)]
  // A tower may straddle the shoreline. Move its door prompt along the
  // same facade to the nearest dry jamb, without reaching across water.
  if(building && plan?.wet?.(...at) && !plan.walkable(...at,0)){
    const front=at
    for(let i=1;i<=5&&at===front;i++)for(const side of [1,-1]){
      const shift=side*o.width*i/12
      const next=[front[0]+shift*Math.cos(yaw),front[1]-shift*Math.sin(yaw)]
      if(plan.walkable(...next,0)){at=next;break}
    }
  }
  return {id:o.id,type:o.type,object:o,at,y:y*scale,range:o.type==='trigger'?range:range*scale+.22*(1-scale),
    name:words(o.tag,catalog[o.type].label),label:words(spec?.label,label),
    event:words(spec?.event,words(o.data?.event,o.type)),message:words(spec?.message,'')}
}

export function createAdventure(scene,walker,{notify=()=>{},emit=()=>{}}={}){
  const targets=scene.plan.data.objects.map(o=>interactionOf(o,scene.plan)).filter(Boolean)
  const byId=new Map(targets.map(t=>[t.id,t])),visited=new Set(),stopped=new Map()
  const here=()=>[walker.model.position.x,walker.model.position.z]
  const distance=t=>dist(here(),t.at)
  const sorted=()=>targets.slice().sort((a,b)=>distance(a)-distance(b))
  const label=t=>{
    if(walker.seated?.id===t.id)return '起身'
    if(t.type==='campfire'&&scene.isLit(t.id))return '熄灭营火'
    if(t.type==='lantern'&&scene.isLit(t.id))return '熄灭路灯'
    if(t.type==='mill'&&stopped.has(t.id))return '启动风车'
    if(t.event==='delivery.arrive'&&visited.has(t.id))return '查看交付回执'
    return t.label
  }
  const routeTo=t=>findPath(scene.plan,here(),t.at,t.range)
  const canUse=t=>distance(t)<=t.range+.001 && routeTo(t)?.length===0
  let route=[],destination=null,stuck=0,cooldown=0,disposed=false
  function cancel(){route=[];destination=null;stuck=0}
  function activate(t){
    if(!t||disposed||cooldown>0)return false
    const {id,type,object:o}=t
    if(!canUse(t))return false
    let message='',pose='reach',effect='spark'
    const first=!visited.has(id)
    switch(type){
      case 'sign': {
        const places=targets.filter(x=>['inn','mill','stall','campfire','bench','well'].includes(x.type))
        const list=places.sort((a,b)=>dist(t.at,a.at)-dist(t.at,b.at)).slice(0,3)
        message=list.map(x=>x.name+' '+dist(t.at,x.at).toFixed(1)+' 米').join('　·　')||scene.plan.data.name
        pose='wave';effect='read';break
      }
      case 'sheep': pose='pet';effect='heart';message='小羊开心地蹦了起来';break
      case 'well': pose='drink';effect='water';message='喝了一口清凉的井水';break
      case 'stall': pose='cheer';effect='apple';message='摊主送给你一个红苹果';break
      case 'bench': walker.sit(o);pose=null;effect='rest';message='坐下歇一会儿，移动即可起身';break
      case 'lantern':case 'campfire':{
        const lit=!scene.isLit(id)
        scene.setLit(id,lit)
        message=(type==='lantern'?'路灯':'营火')+(lit?'已点亮':'已熄灭')
        effect=lit?'spark':'mist';break
      }
      case 'mill': {
        if(stopped.has(id)){stopped.delete(id);message='风车又转起来了'}
        else{
          scene.find(id)?.traverse(n=>{if(n.userData.spinZ)stopped.set(id,{n,angle:n.rotation.z})})
          message='风车停下了'
        }
        break
      }
      case 'inn':case 'cottage':case 'tower':case 'keep':
        effect='knock';message='笃笃，窗里亮起了暖光';break
      case 'tent': pose='wave';effect='rest';message='在帐篷旁休息，时光流转';break
      default:
        if(t.event==='delivery.arrive'){
          message=words(o.data?.cargo,'货物')+(first?'已送达，收到了店主的感谢':'已签收')
          pose='cheer';effect='heart'
        }else{message=t.name;pose='wave'}
    }
    if(pose)walker.act(pose,t.at)
    visited.add(id)
    cooldown=.52
    emit({id,type,event:t.event,data:o.data??{},first,effect,target:t})
    notify(t.message||message,type==='sign'?4200:2400)
    return true
  }
  function use(id){
    if(disposed)return false
    cancel()
    if(walker.seated){
      const seat=walker.seated.id
      walker.stand()
      if(!id||seat===id){notify('继续出发');return true}
    }
    const t=byId.get(id)
    if(!t)return false
    const path=routeTo(t)
    if(!path){notify('暂时没有通往这里的路');return false}
    if(!path.length)return activate(t)
    route=path;destination=t;cooldown=0
    return true
  }
  function go(point){
    if(disposed)return false
    cancel();walker.stand()
    const path=findPath(scene.plan,here(),point)
    if(path===null){notify('这里无法落脚，试试旁边的小路');return false}
    route=path
    return true
  }
  function tick(dt,theta,keys){
    if(disposed)return ''
    cooldown=Math.max(0,cooldown-dt)
    if(motionKeys.some(key=>keys.has(key)))cancel()
    if(!route.length)return walker.tick(dt,theta,keys)
    let budget=dt,tag=''
    while(budget>0&&route.length){
      const [x,z]=here(),[a,b]=route[0],len=Math.hypot(a-x,b-z)
      // Navigation stops just inside the interaction radius. Even a tiny
      // unfinished step can leave a trigger outside its mathematical boundary.
      if(len<1e-8){route.shift();continue}
      const step=Math.min(len/3.32,budget)
      tag=walker.tick(step,Math.atan2(x-a,z-b),sprint)
      budget-=step
      const remaining=dist(here(),[a,b])
      if(remaining<1e-8)route.shift()
      stuck=remaining>len-step*.3?stuck+step:0
      if(stuck>0){stuck+=budget;budget=0}
      if(stuck>.32){cancel();notify('小路被挡住了');return tag}
    }
    if(!route.length){
      const t=destination;cancel()
      if(t&&!activate(t))notify('还差一点，试试从另一边靠近')
      if(budget>0)tag=walker.tick(budget,theta,idle)
    }
    return tag
  }
  // Called after the environment animation in the host's frame.
  function afterUpdate(){ for(const {n,angle} of stopped.values())n.rotation.z=angle }
  return {targets,byId,visited,sorted,distance,canUse,label,go,use,tick,cancel,afterUpdate,
    get route(){return route},get destination(){return destination},
    dispose(){if(disposed)return;disposed=true;cancel();walker.stand();scene.resetLights();stopped.clear()}
  }
}
