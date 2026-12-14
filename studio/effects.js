import * as T from 'three'

const {sin,cos,PI}=Math, tau=PI*2
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const pop=t=>ease(t,0,.14)*(1-ease(t,.73,1))*(1+.12*Math.exp(-((t-.18)**2)/.006))
const arc=t=>t>0&&t<1?4*t*(1-t):0

// Raised enamel shapes retain their warm colors at night. The bevel is
// shaded locally so the curved highlight stays on top when orbiting.
function enamel(heart){
  const s=new T.Shape()
  if(heart){
    s.moveTo(0,-.46)
    s.bezierCurveTo(-.14,-.32,-.48,-.11,-.48,.17)
      .bezierCurveTo(-.48,.46,-.16,.54,0,.30)
      .bezierCurveTo(.16,.54,.48,.46,.48,.17)
      .bezierCurveTo(.48,-.11,.14,-.32,0,-.46)
  }else{
    s.moveTo(0,.55)
    s.quadraticCurveTo(.065,.06,.39,0).quadraticCurveTo(.065,-.06,0,-.55)
      .quadraticCurveTo(-.065,-.06,-.39,0).quadraticCurveTo(-.065,.06,0,.55)
  }
  const g=new T.ExtrudeGeometry(s,{depth:.08,bevelSize:heart?.043:.009,bevelThickness:heart?.08:.016,
    bevelSegments:4,curveSegments:heart?15:6})
  g.translate(0,0,-.04)
  const {position:p,normal:n}=g.attributes
  const a=new T.Color(heart?0xc51139:0xff8908),b=new T.Color(heart?0xff627c:0xfff593)
  const shine=new T.Color(heart?0xffc6b8:0xfffce4),c=new T.Color(),colors=[]
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),k=-.43*n.getX(i)+.8*n.getY(i)+.3*n.getZ(i)
    c.copy(a).lerp(b,ease(y,-.51,.43)).lerp(shine,Math.max(0,k)**3).multiplyScalar(.90+.21*k)
    colors.push(c.r,c.g,c.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

export function createEffects(scene,walker) {
  const root=new T.Group()
  root.name='interaction-effects'
  scene.root.add(root)
  const active=new Map(),resources=new Set()
  let disposed=false
  function owned(item){resources.add(item);return item}
  const solid=color=>owned(new T.MeshBasicMaterial({color}))
  const ball=owned(new T.SphereGeometry(1,14,10))
  const heart=owned(enamel(true)),star=owned(enamel(false))
  const glaze=owned(new T.MeshBasicMaterial({vertexColors:true}))
  const white=solid(0xfff6cd),leaf=solid(0x9ed352),wood=solid(0x774031)
  const red=solid(0xff4936),aqua=solid(0x80ebff)
  const haze=owned(new T.MeshBasicMaterial({transparent:true,opacity:.22,color:0xdfded9,depthWrite:false}))
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    o.raycast=()=>{}
    parent.add(o)
    return o
  }
  function oval(parent,mat,x,y,z,w,h,d){
    const m=mesh(parent,ball,mat,x,y,z)
    m.scale.set(w,h,d)
    return m
  }
  const cameraRotation=new T.Quaternion(),worldRotation=new T.Quaternion()
  function emit({id,effect,type,target}){
    if(disposed||!target)return
    active.get(id)?.finish()
    const source=scene.find(id),scale=target.object?.scale??1
    const [x,z]=target.at,origin=new T.Group()
    const tasks=[],revert=[]
    origin.name=effect+'-'+id
    origin.position.set(x,scene.groundAt(x,z),z)
    root.add(origin)
    let elapsed=0,duration=0
    function at(start,length,fn){
      duration=Math.max(duration,start+length)
      tasks.push(t=>fn(T.MathUtils.clamp((t-start)/length,0,1)))
    }
    function finish(){
      for(const undo of revert)undo()
      origin.removeFromParent()
      active.delete(id)
    }
    function update(dt){
      elapsed+=dt
      if(elapsed>=duration){finish();return}
      origin.quaternion.copy(cameraRotation)
      for(const tick of tasks)tick(elapsed)
    }
    let y=target.y
    if(type==='lantern'||type==='campfire'){
      source?.traverse(n=>{
        if(n.material?.userData.fixture) scene.root.worldToLocal(n.getWorldPosition(origin.position))
      })
      y=0
    }
    if(effect==='heart'&&type==='sheep'){
      const sheep=source?.children[0]
      if(sheep){
        const h=sheep.position.y,s=sheep.scale.clone(),r=sheep.rotation.clone()
        revert.push(()=>{sheep.position.y=h;sheep.scale.copy(s);sheep.rotation.copy(r)})
        at(0,1.25,t=>{
          const hop=arc((t-.16)/.365),skip=arc((t-.59)/.235)
          const squash=arc((t-.05)/.11)+arc((t-.525)/.065)+.6*arc((t-.825)/.12)
          const stretch=1-.13*squash+.075*(hop+skip)
          sheep.position.y=h+scale*(.265*hop+.109*skip)
          sheep.scale.set(s.x/Math.sqrt(stretch),s.y*stretch,s.z/Math.sqrt(stretch))
          sheep.rotation.z=r.z+.155*hop-.084*skip
          sheep.rotation.x=r.x-.18*hop+.112*skip
        })
      }
    }
    if(effect==='heart'||effect==='apple'||effect==='rest'){
      if(type!=='sheep'){
        origin.position.copy(walker.model.position)
        y=1.12
      }else y=.88*scale
    }
    if(effect==='heart'){
      for(const [i,side] of [0,-1,1].entries()){
        const m=mesh(origin,heart,glaze)
        m.name='heart'
        oval(m,white,-.278,.315,.117,.093,.043,.017).rotation.z=.47
        oval(m,white,-.382,.211,.117,.025,.026,.015)
        at(.17+i*.132,1.39,t=>{
          const k=pop(t)
          m.scale.setScalar(k*(i?.173:.327))
          m.position.set(side*(.19+.29*t)+.05*sin(t*tau+i),y+.19+(i?0:.12)+.71*t+.12*sin(PI*t),.03)
          m.rotation.set(.09*cos(t*tau),.37*sin(t*tau+i),-.25*side+.13*sin(8*t+i))
        })
      }
    }
    if(effect==='knock'){
      source?.traverse(n=>{
        if(!n.material?.userData.window)return
        const mat=n.material,lit=mat.clone()
        lit.emissive.setHex(0xffc56c)
        n.material=lit
        at(.18,2.65,t=>{lit.emissiveIntensity=mat.emissiveIntensity+2.35*pop(t)})
        revert.push(()=>{if(n.material===lit)n.material=mat;lit.dispose()})
      })
      y=1.1
    }
    if(effect==='apple'){
      const m=new T.Group()
      origin.add(m)
      for(const k of [-1,1])oval(m,red,k*.044,0,0,.107,.135,.131).rotation.z=-k*.158
      oval(m,wood,0,.142,0,.012,.059,.012).rotation.z=-.19
      oval(m,leaf,.061,.165,0,.076,.03,.037).rotation.z=.43
      oval(m,white,-.088,.061,.104,.022,.036,.015).rotation.z=-.36
      at(.14,1.59,t=>{
        m.scale.setScalar(pop(t))
        m.position.y=y+.15+.34*arc(t)
        m.rotation.set(.08,.47*sin(t*tau),.18*sin(t*tau))
      })
    }
    if(effect==='mist'){
      for(let i=0;i<7;i++){
        const m=mesh(origin,ball,haze)
        at(i*.081,1.06,t=>{
          m.scale.setScalar(.147*pop(t)*(.53+t))
          m.position.set(.073*sin(7*t+i)+.23*t*t,y+.11+t*.94,.08*cos(i))
        })
      }
    } else if(effect==='water'){
      for(let i=0;i<18;i++){
        const m=mesh(origin,ball,aqua),a=i*2.4,h=.32+.4*cos(i)**2
        oval(m,white,-.31,.39,.81,.19,.25,.106)
        at(i*.027,.78,t=>{
          const s=(.022+.017*sin(i)**2)*pop(t)
          m.scale.set(s,s*1.48,s)
          const r=.17+.63*t
          m.position.set(cos(a)*r,.41*scale+h*arc(t)-.41*t*t,sin(a)*r)
          m.rotation.z=-.74*cos(a)*(1-2*t)
        })
      }
    } else {
      const rest=effect==='rest',love=effect==='heart'
      const count=rest?6:effect==='spark'?14:9
      const center=y+(love?.61:rest?.04:effect==='apple'?.39:.04)
      for(let i=0;i<count;i++){
        const a=i*2.4+.67
        const m=mesh(origin,star,glaze)
        mesh(m,star,white,0,0,.031).scale.setScalar(.62)
        at(.135+.077*i,rest?1.23:.91,t=>{
          const r=(love?.345:.118)+(.29+.149*cos(i)**2)*(1-(1-t)**2)
          m.scale.setScalar(pop(t)*(.074+.077*sin(i*1.25)**2))
          m.position.set(r*cos(a),center+r*sin(a)*.77+.33*t,.128*sin(2*a))
          m.rotation.z=.38*sin(PI*t+.3*i)
        })
      }
    }
    active.set(id,{finish,update})
    update(0)
  }
  function update(dt,camera){
    if(disposed||!active.size)return
    if(camera){
      scene.root.getWorldQuaternion(cameraRotation).invert()
      cameraRotation.multiply(camera.getWorldQuaternion(worldRotation))
    }
    for(const item of active.values())item.update(dt)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const item of active.values())item.finish()
    root.removeFromParent()
    for(const item of resources)item.dispose()
    resources.clear()
  }
  return {emit,update,dispose}
}
