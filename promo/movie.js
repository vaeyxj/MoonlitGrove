import * as T from 'three'
import {createScene} from '../kit/runtime.js'
import {createWalker} from '../studio/walker.js'
import {createAdventure} from '../kit/adventure.js'
import {createEffects} from '../studio/effects.js'
import {titles} from './titles.js'

const movie=__MOVIE__,maps=JSON.parse(__MAPS__)
const status=document.getElementById('status')
const stage=document.createElement('canvas'),sheet=document.createElement('canvas')
const W=1080,H=1920,fps=30
stage.width=W;stage.height=H;sheet.width=5*288;sheet.height=4*512
const ctx=stage.getContext('2d',{alpha:false}),atlas=sheet.getContext('2d',{alpha:false})
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.setSize(W,H,false)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
stage.style.height='88vh';document.body.append(stage)
const world=new T.Scene(),camera=new T.PerspectiveCamera(41,W/H,.045,180)
const steps=[
  [0,3.5,0],
  [3.5,3,0,[.03,7.03,180]],
  [6.5,3,0,[5.86,7.14,126],'pasture',1.05],
  [9.5,3,4,[-.28,.76,-123],'lamp-west',1.15],
  [12.5,3,0,[-3.58,5.94,164],'seat',.54],
  [15.5,1.5,2],
  [17,1.5,3],
  [18.5,3,4,[-.4,-.75,180],'delivery',1.3],
  [21.5,2.5,1]
]
const skies={day:['#86c4c9','#faefd8','#fff2d7'],sunset:['#bd8299','#ffd5ab','#f4b589'],morning:['#a1bdda','#f7e8d9','#d0e8f5'],night:['#212338','#655978','#d19b8a']}
const post=async (path,body=null)=>{
  const res=await fetch('/'+path,{method:'POST',body})
  if(!res.ok)throw Error(path+' '+await res.text())
}
async function send(path,canvas=stage){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.978))
  if(!blob)throw Error('Empty frame')
  return post(path,blob)
}
const lerp=(a,b,f)=>a+(b-a)*f
const smooth=u=>u*u*(3-2*u)
const idle=new Set(),walk=new Set(['KeyW'])
function look(x,y,z,dist,angle,pitch){
  camera.position.set(x+dist*Math.sin(angle)*Math.cos(pitch),y+dist*Math.sin(pitch),z+dist*Math.cos(angle)*Math.cos(pitch))
  camera.lookAt(x,y,z)
  camera.updateMatrixWorld()
}
function pose(i,u,t,p,cover){
  const k=smooth(u),drift=.67*k+.33*u
  switch(i){
    case 0:look(-.9+drift*1.2,cover?5.73:lerp(4.64,5.94,drift),1.4,cover?40.5:lerp(38,22,drift),lerp(.47,.02,drift),lerp(.46,.34,drift));break
    case 1:look(p.x,p.y+.78,p.z,lerp(4.7,3.88,drift),lerp(-.22,.26,drift),.21+.10*drift);break
    case 2:look(6.19,.88,6.92,lerp(4.8,4.03,drift),lerp(.36,1.04,drift),.29+.045*u);break
    case 3:look(-.59,1.04,.5,lerp(5.5,4.12,drift),lerp(-.58,.02,drift),.25+.055*u);break
    case 4:look(-3.81,.91,6.51,lerp(4.05,6.43,drift),lerp(2.02,.52,drift),.11+.22*drift);break
    case 5:look(-2,2.5,-1,lerp(27,22,u),lerp(.45,.14,u),.36);break
    case 6:look(1.86,2,0,lerp(30,23,u),lerp(.14,-.205,u),.48);break
    case 7:look(-.48,.94,p.z-.14,lerp(5.6,4.55,drift),lerp(-.58,.25,drift),lerp(.25,.13,drift));break
    case 8:look(-.95,5.36,0,lerp(31,38,drift),lerp(-.33,.175,drift),.32+.1*drift);break
  }
}
function composite(i,t,d,time,cover=false){
  const h=cover?1440:H
  if(stage.height!==h)stage.height=h
  const sky=skies[time]
  const g=ctx.createLinearGradient(0,0,0,h*.8)
  g.addColorStop(0,sky[0]);g.addColorStop(.46,sky[1]);g.addColorStop(1,sky[2])
  ctx.fillStyle=g;ctx.fillRect(0,0,W,h)
  if(i===0||i===8){
    ctx.save();ctx.translate(540,h*.72);ctx.scale(1,.21)
    const s=ctx.createRadialGradient(0,0,0,0,0,660)
    s.addColorStop(0,'#35333478');s.addColorStop(1,'#322a3100');ctx.fillStyle=s
    ctx.fillRect(-670,-670,1340,1340);ctx.restore()
  }
  ctx.drawImage(renderer.domElement,0,0,W,h)
  const shade=ctx.createRadialGradient(W*.5,h*.5,250,W*.5,h*.5,1130)
  shade.addColorStop(0,'#25131300');shade.addColorStop(1,'#240c2131')
  ctx.fillStyle=shade;ctx.fillRect(0,0,W,h)
  titles(ctx,i,t,d,h)
}
async function start(){
  await document.fonts.ready
  if(movie)await post('begin')
  let cell=0,frames=0
  for(const [i,[start,d,id,spawn,action,trigger]] of steps.entries()){
    const map=createScene(maps[id]),actor=createWalker(map),p=actor.model.position
    const fx=createEffects(map,actor)
    const game=createAdventure(map,actor,{emit:event=>fx.emit(event)})
    const time=i===3?'night':map.plan.data.time
    world.add(map.root,actor.model)
    map.setTime(time)
    if(i===3)map.setLit(action,false)
    actor.model.visible=!!spawn
    if(spawn){
      p.set(spawn[0],map.groundAt(...spawn.slice(0,2)),spawn[1])
      actor.model.rotation.y=spawn[2]*Math.PI/180
    }
    if(i===7)actor.model.rotation.y=2.91
    // Cut away the foreground wall and its two attached lamps for the interior courtyard shot.
    if(i===7){
      for(const key of ['stone-gate','lamp-east','lamp-west']){
        map.find(key).visible=false
        if(key!=='stone-gate')map.setLit(key,false)
      }
    }
    const fill=new T.HemisphereLight(0xfff5db,0xffcac2,time==='night'?.66:time==='sunset'?.22:.08)
    world.add(fill)
    world.fog=new T.FogExp2(skies[time][1],i===3?.035:spawn?.021:.005)
    const sample=i===0?[8,53,100]:i===2?[17,53,77]:i===7?[0,64]:[Math.round(d*fps*.09),Math.round(d*fps*.74)]
    const paint=(t,cover=false)=>{
      const h=cover?1440:H
      if(renderer.domElement.height!==h){renderer.setSize(W,h,false);camera.aspect=W/h;camera.updateProjectionMatrix()}
      pose(i,t/d,t,p,cover)
      map.update(start+t+4,h/(2*Math.tan(camera.fov*Math.PI/360)))
      game.afterUpdate()
      fx.update(0,camera)
      renderer.render(world,camera)
      composite(i,t,d,time,cover)
    }
    if(i===0&&!movie){paint(.68,true);await send('cover.jpg')}
    for(let f=0;f<d*fps;f++){
      const t=f/fps
      if(action&&f===Math.round(trigger*fps)){
        if(!game.use(action)||game.route.length)throw Error(action+' cannot interact from '+[p.x,p.z])
      }
      game.tick(1/fps,0,i===1||(i===7&&t<1.3)?walk:idle)
      fx.update(1/fps,camera)
      if(!movie&&!sample.includes(f))continue
      paint(t)
      if(movie){
        await send('frame')
        if(++frames%15===0)status.textContent='正在导出 '+frames+' / 720'
      }else{
        atlas.drawImage(stage,cell%5*288,Math.floor(cell/5)*512,288,512);cell++
        status.textContent='正在检查构图 '+cell+' / 20'
      }
    }
    game.dispose();fx.dispose();actor.dispose();map.dispose();world.remove(fill)
  }
  if(movie)await post('finish')
  else await send('sheet.jpg',sheet)
  status.textContent=movie?'导出完成 · 共 720 帧':'分镜检查图已保存'
  renderer.dispose()
}
start().catch(e=>{status.textContent=e.message;post('error',e.stack||e.message);console.error(e)})
