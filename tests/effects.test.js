import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createScene } from '../kit/runtime.js'
import { createWalker } from '../studio/walker.js'
import { createAdventure,interactionOf } from '../kit/adventure.js'
import { createEffects } from '../studio/effects.js'

const input={version:1,name:'特效回归',size:[15,15],objects:[
  {type:'spawn',id:'visitor',at:[0,0]},
  {type:'sheep',id:'lamb',at:[.7,0],scale:.91},
  {type:'lantern',id:'lamp',at:[1,-3],scale:.8,yaw:90},
  {type:'cottage',id:'house',at:[-3,0]}
]}
function fixture(t){
  const scene=createScene(input,{quality:'draft'})
  const walker=createWalker(scene)
  const fx=createEffects(scene,walker)
  const camera=new T.PerspectiveCamera()
  camera.position.set(1,3,6)
  camera.lookAt(0,.6,0)
  const root=scene.root.getObjectByName('interaction-effects')
  t.after(()=>{fx.dispose();walker.dispose();scene.dispose()})
  const event=(id,effect)=>{
    const target=interactionOf(scene.plan.data.objects.find(o=>o.id===id))
    fx.emit({target,id,type:target.type,effect})
  }
  return {scene,walker,fx,camera,root,event}
}

test('petting a sheep animates the live prefab and the three hearts face the camera',t=>{
  const {scene,walker,fx,camera,root}=fixture(t)
  const lamb=scene.find('lamb').children[0]
  const base=lamb.position.clone(),scale=lamb.scale.clone(),rotation=lamb.rotation.clone()
  const session=createAdventure(scene,walker,{emit:fx.emit})
  assert.ok(session.use('lamb'))
  fx.update(.43,camera)
  assert.ok(lamb.position.y>base.y+.19)
  assert.ok(root.children[0].quaternion.angleTo(camera.quaternion)<1e-6)
  const hearts=root.getObjectsByProperty('name','heart')
  assert.equal(hearts.length,3)
  fx.update(.32,camera)
  assert.ok(hearts.every(h=>h.scale.x>.14))
  assert.ok(hearts[0].geometry.attributes.color.array.every(Number.isFinite))
  assert.ok(new T.Box3().setFromObject(hearts[0]).max.y>base.y+1)
  fx.update(2,camera)
  assert.equal(root.children.length,0)
  assert.ok(lamb.scale.equals(scale)&&lamb.position.equals(base)&&lamb.rotation.equals(rotation))
  session.dispose()
})

test('overlapping bursts restore the source model, latest time of day and materials',t=>{
  const {scene,fx,camera,root,event}=fixture(t)
  const window=scene.find('house').getObjectByName('window-panes'),mat=window.material
  const start=scene.find('lamb').children[0].position.clone()
  const glass=scene.find('lamp').children[0].children.find(n=>n.material?.userData.fixture)
  let releases=0
  mat.addEventListener('dispose',()=>releases++)
  event('house','knock')
  event('lamp','spark')
  event('lamb','heart')
  fx.update(.48,camera)
  assert.notEqual(window.material,mat)
  assert.ok(window.material.emissiveIntensity>mat.emissiveIntensity)
  assert.ok(root.getObjectByName('spark-lamp').position.distanceTo(glass.getWorldPosition(new T.Vector3()))<1e-6)
  scene.setTime('night')
  event('lamb','heart')
  event('lamp','mist')
  assert.equal(root.children.length,3)
  fx.update(.37,camera)
  fx.dispose()
  assert.equal(root.parent,null)
  assert.equal(releases,0)
  assert.equal(window.material,mat)
  assert.ok(window.material.emissiveIntensity>1.5)
  assert.ok(scene.find('lamb').children[0].position.equals(start))
})
