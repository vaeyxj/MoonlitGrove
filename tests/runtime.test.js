import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createScene, compileScene } from '../kit/runtime.js'
import { createWalker } from '../studio/walker.js'
import { checkRoutes } from '../kit/routes.js'
import { bundle } from '../scripts/studio.mjs'

const guide = readFileSync(new URL('../docs/guide.md',import.meta.url),'utf8')
const [ferry,patch] = Array.from(guide.matchAll(/```json\s*([\s\S]+?)```/g),m=>JSON.parse(m[1]))

test('the guide examples have a playable crossing before and after the night edit',()=>{
  const ids = new Set(patch.upsert.map(o=>o.id))
  const night = {...ferry,...patch.set,objects:[...ferry.objects.filter(o=>!ids.has(o.id)),...patch.upsert]}
  for (const input of [ferry,night]) {
    const plan=compileScene(input)
    assert.deepEqual(plan.warnings,[])
    assert.equal(plan.bridges.length,1)
    assert.equal(plan.gates.length,1)
    assert.deepEqual(checkRoutes(plan).errors,[])
  }
})

test('maps own their fields, lights and clock and can be unloaded independently',t=>{
  const first=createScene(ferry,{quality:'draft'})
  const second=createScene({...ferry,season:'winter'},{quality:'draft'})
  t.after(()=>second.dispose())
  assert.notEqual(first.soil.U.uField.value,second.soil.U.uField.value)
  assert.notEqual(first.find('inn'),second.find('inn'))
  first.setTime('night')
  first.setWind(.8)
  first.update(2)
  assert.equal(first.soil.U.uWind.value,.8)
  assert.equal(second.soil.U.uTime.value,0)
  assert.equal(second.soil.U.uWind.value,ferry.wind)
  assert.notEqual(first.root.children.find(c=>c.isDirectionalLight).intensity,
    second.root.children.find(c=>c.isDirectionalLight).intensity)
  first.dispose()
  assert.equal(first.root.children.length,0)
  assert.equal(first.byId.size,0)
  second.update(4)
  assert.equal(second.soil.U.uTime.value,4)
  assert.equal(second.find('welcome').userData.data.quest,7)
})

test('the traveler can walk the Mossbridge route in order and receive the delivery trigger',t=>{
  const input=JSON.parse(readFileSync(new URL('../scenes/05-mossbridge.json', import.meta.url),'utf8'))
  const scene=createScene(input,{quality:'draft'})
  const walker=createWalker(scene)
  t.after(()=>{walker.dispose();scene.dispose()})
  const pos=walker.model.position
  const advance = (key,n)=>{
    let tag=''
    for(let i=0;i<n;i++) {
      tag=walker.tick(1/60,0,new Set([key]))
      assert.ok(scene.walkable(pos.x,pos.z,.17))
      assert.equal(pos.y,scene.groundAt(pos.x,pos.z))
    }
    return tag
  }
  advance('KeyA',14)
  advance('KeyW',154)
  assert.ok(scene.plan.wet(pos.x,pos.z) && Math.abs(pos.z-scene.plan.bridges[0].z)<.05)
  advance('KeyW',119)
  assert.ok(Math.abs(pos.z-scene.plan.gates[0].at[1])<.05)
  advance('KeyW',110)
  const tag=advance('KeyA',33)
  assert.match(tag,/春茶/)
  assert.equal(scene.triggersAt(pos.x,pos.z)[0].data.event,'delivery.arrive')
})

test('standalone bundle embeds one scene safely even when labels contain HTML',async()=>{
  const html=await bundle([{...ferry,name:'小岛</script><script>test()</script>'}])
  assert.equal(html.match(/<\/script>/gi)?.length,1)
  assert.doesNotMatch(html,/<script\s+src=|<link\s+rel="stylesheet"/i)
  assert.ok(html.includes('inn.arrive'))
})

