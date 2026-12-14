import test from 'node:test'
import assert from 'node:assert/strict'
import { createScene } from '../kit/runtime.js'

const input={version:1,name:'溪岸灯火',time:'day',size:[16,16],objects:[
  {type:'campfire',id:'pit',at:[1,2]},
  {type:'bench',id:'seat',at:[-2,3]},
  ...Array.from({length:7},(_,i)=>({type:'lantern',id:'lamp'+i,at:[i*2-6,-2],yaw:i*17}))
]}
function scene(t,options) {
  const world=createScene(input,{quality:'draft',...options})
  t.after(()=>world.dispose())
  return world
}

test('light overrides survive animation and time changes until reset',t=>{
  const w=scene(t)
  const glass=w.find('lamp6').children[0].children.find(m=>m.material?.userData.fixture).material
  const offColor=glass.color.getHex()
  const flames=w.find('pit').getObjectByName('flames')
  const halo=w.root.getObjectByName('light-halos')
  const active=()=>w.root.children.filter(o=>o.isPointLight && o.intensity>0)
  assert.equal(halo.visible,false)
  assert.equal(flames.visible,false)
  assert.equal(w.isLit('lamp6'),false)
  assert.equal(w.setLit('seat',true),false)
  assert.equal(w.setLit('unknown',true),false)
  assert.equal(w.setLit('lamp6',true),true)
  assert.notEqual(glass.color.getHex(),offColor)
  assert.ok(glass.emissiveIntensity>1)
  assert.equal(active().length,1)
  assert.equal(halo.visible,true)
  assert.ok(halo.geometry.attributes.energy.getX(7)>0)
  w.setTime('night')
  w.update(4,42)
  assert.equal(flames.visible,true)
  assert.equal(w.isLit('lamp1'),true)
  assert.equal(active().length,6)
  assert.ok(active().some(o=>o.position.x>5))
  assert.ok(halo.geometry.attributes.energy.array.every(n=>n>0))
  w.setLit('pit',false)
  w.setLit('lamp1',false)
  w.update(12)
  w.setTime('sunset')
  assert.equal(flames.visible,false)
  assert.equal(w.isLit('lamp1'),false)
  assert.equal(halo.geometry.attributes.energy.getX(0),0)
  assert.equal(halo.geometry.attributes.energy.getX(2),0)
  w.setTime('morning')
  assert.equal(w.isLit('lamp6'),true)
  assert.equal(w.isLit('lamp0'),false)
  w.resetLights()
  assert.equal(active().length,0)
  assert.equal(glass.color.getHex(),offColor)
  assert.equal(glass.emissiveIntensity,0)
  w.setTime('night')
  assert.equal(w.isLit('pit'),true)
  assert.equal(w.isLit('lamp1'),true)
  assert.equal(input.time,'day')
})

test('mesh-only scenes have no effect nodes and still support extinguishing the fire',t=>{
  const w=scene(t,{environment:false})
  const pit=w.find('pit'),flames=pit.getObjectByName('flames')
  w.root.traverse(o=>assert.ok(!o.isLight&&!o.isPoints))
  w.setLit('pit',true)
  assert.equal(flames.visible,true)
  w.setLit('pit',false)
  assert.equal(flames.visible,false)
  assert.ok(pit.children[0].children.some(o=>o.isMesh&&o.visible))
})
