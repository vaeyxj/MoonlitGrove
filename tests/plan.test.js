import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, defaults, normalize, validate } from '../kit/catalog.js'
import { compileScene } from '../kit/plan.js'

const scene = (...objects) => ({version:1, name:'石桥溪谷', seed:783, size:[28,22], objects})
const line = (id,type,points,params={}) => ({id,type,points,...params})
const point = (id,type,at,params={}) => ({id,type,at,...params})
const near = (actual,expected) =>
  assert.ok(Math.abs(actual-expected)<1e-8, `expected ${expected}, received ${actual}`)

test('each catalog entry normalizes to valid defaults without mutating its input', () => {
  const objects=Object.values(catalog).map(({type,form})=>form==='line'
    ? line(type,type,[[0,0],[4,0]]) : point(type,type,[0,0]))
  const source=scene(...objects), before=structuredClone(source)
  const result=normalize(source)
  assert.deepEqual(validate(result).errors,[])
  assert.deepEqual(normalize(result),result)
  result.objects.forEach((o,i)=>assert.deepEqual(o,{...defaults(o.type),...objects[i]}))
  result.size[0]=24
  result.objects.find(o=>o.at).at[0]=11
  assert.deepEqual(source,before)
})

test('seeded flora, terrain and occupancy are deterministic across JSON round trips', () => {
  const source=scene(
    point('山坡','hill',[2,1],{height:1.2,radius:4}),
    point('松林','grove',[2,1],{count:14,radius:3}),
    point('rocky','rocks',[-5,-1],{count:8,radius:2}),
    point('起点','spawn',[2,1]),
    line('lane','path',[[-1,-8],[-1,8]]),
    line('brook','river',[[-8,-3],[8,-3]])
  )
  const a=compileScene(source), b=compileScene(JSON.parse(JSON.stringify(source)))
  assert.ok(a.placements.length>=10)
  for (const key of ['placements','boundary','colliders','spans','warnings']) assert.deepEqual(a[key],b[key])
  assert.notDeepEqual(a.placements,compileScene({...source,seed:0}).placements)
  for(const {at:[x,z]} of a.placements) {
    assert.equal(a.wet(x,z),false)
    assert.equal(a.road(x,z),false)
    assert.ok(Math.hypot(x-2,z-1)>=.82)
  }
})

test('path deletion closes gates and removes the automatic bridge, undo restores both', () => {
  const original=scene(
    line('城垣','wall',[[-6,-4],[6,-4]]),
    line('木栏','fence',[[6,0],[-6,0]]),
    line('河','river',[[-9,4],[9,4]],{width:2.4}),
    line('小路','path',[[1,-7],[1,7]],{width:1.2})
  )
  const saved=JSON.stringify(original)
  const a=compileScene(original)
  assert.equal(JSON.stringify(original),saved)
  assert.equal(a.gates.length,2)
  for (const [i,z] of [-4,0].entries()) {
    const gate=a.gates[i]
    near(gate.at[0],1); near(gate.at[1],z)
    assert.ok(gate.width>=1.2)
    assert.equal(a.walkable(1,z),true)
    assert.equal(a.walkable(-1,z),false)
    assert.equal(a.walkable(1,z,gate.width/2+.1),false)
  }
  assert.equal(a.bridges.length,1)
  const bridge=a.bridges[0]
  assert.equal(bridge.auto,true)
  assert.equal(bridge.river,'河')
  assert.equal(bridge.id,'小路')
  near(bridge.x,1); near(bridge.z,4)
  assert.ok(bridge.len>2.4)
  assert.equal(a.wet(1,4),true)
  assert.equal(a.walkable(-1,4),false)
  for(let z=-7;z<=7;z+=.1) assert.ok(a.walkable(1,z),`route blocked at ${z}`)
  near(a.groundAt(1,4),bridge.base+bridge.height+.075)

  const deleted=compileScene({...original,objects:original.objects.filter(o=>o.id!=='小路')})
  assert.deepEqual(deleted.gates,[])
  assert.deepEqual(deleted.bridges,[])
  for(const z of [-4,0,4]) assert.equal(deleted.walkable(1,z),false)
  assert.equal(deleted.wet(1,4),true)
  // Recompile the previous source snapshot, as the editor's undo operation does.
  const restored=compileScene(JSON.parse(saved))
  for(const key of ['gates','bridges','colliders','spans']) assert.deepEqual(restored[key],a[key])
  assert.ok(restored.walkable(1,4))
})

test('adjacent path segments share one opening and one crossing, manual bridges take precedence', () => {
  const base=[
    line('wall','wall',[[-5,0],[5,0]]),
    line('river','river',[[-8,3],[8,3]]),
    line('path','path',[[-4,-4],[0,0],[3,3],[6,6]],{width:1.1})
  ]
  const a=compileScene(scene(...base))
  assert.equal(a.gates.length,1)
  assert.ok(a.gates[0].width>1.1*Math.SQRT2)
  assert.equal(a.bridges.length,1)
  near(a.bridges[0].x,3); near(a.bridges[0].z,3)
  const b=compileScene(scene(...base,line('custom','bridge',[[1,1],[5,5]],{height:.66})))
  assert.deepEqual(b.bridges.map(o=>o.id),['custom'])
  assert.ok(b.walkable(3,3))
  near(b.groundAt(3,3),b.bridges[0].base+.66+.075)
})

test('rotated buildings, the shoreline, ponds and unreachable spawns affect movement', () => {
  const map=compileScene(scene(
    point('hall','cottage',[0,0],{width:6,depth:2,yaw:90}),
    point('pool','pond',[5,2],{radius:1.5}),
    point('badSpawn','spawn',[0,0]),
    point('goodSpawn','spawn',[4,0])
  ))
  assert.equal(map.walkable(0,2.6),false)
  assert.equal(map.walkable(2.6,0),true)
  assert.equal(map.walkable(5,2),false)
  assert.equal(map.walkable(17,0),false)
  assert.ok(map.warnings.some(s=>s.includes('badSpawn')))
  assert.ok(!map.warnings.some(s=>s.includes('goodSpawn')))
})

test('radius queries return only matching triggers, including overlapping boundaries and metadata', () => {
  const a=compileScene(scene(
    point('a','trigger',[0,0],{radius:2,tag:'market',data:{quest:23}}),
    point('b','trigger',[3,0],{radius:1}),
    point('node','waypoint',[2,0]),
    point('entry','spawn',[2,0])
  ))
  assert.deepEqual(a.triggersAt(2,0).map(t=>t.id),['a','b'])
  assert.deepEqual(a.triggersAt(2.01,0).map(t=>t.id),['b'])
  assert.deepEqual(a.triggersAt(6,0),[])
  assert.equal(a.triggersAt(0,0)[0].data.quest,23)
  assert.equal(a.triggersAt(0,0)[0].tag,'market')
  assert.ok(a.walkable(2,0))
})

test('invalid scene and object parameters fail validation before generation', () => {
  const invalid=[
    null, {}, {...scene(),version:2}, {...scene(),seed:-1}, {...scene(),size:[8,20]},
    {...scene(),season:'snow'}, {...scene(),wind:NaN}, {...scene(),objects:[null]},
    scene(point('bad','unknown',[0,0])), scene(point('9abc','fir',[0,0])),
    scene(point('a','fir',[0,0]),point('a','rock',[2,2])),
    scene(point('tree','fir',[0,Infinity])), scene(point('bad','birch',[1])),
    scene(point('bad','grove',[0,0],{count:3.5})), scene(point('bad','trigger',[0,0],{radius:0})),
    scene(point('bad','cottage',[0,0],{roof:'banana'})), scene(point('bad','rock',[0,0],{size:3})),
    scene(line('bad','wall',[[0,0],[.6,.4]])), scene(line('bad','path',[[0,0],[0,0]])),
    scene(line('bad','fence',[[0,0],[0,2]],{height:9})), scene(line('bad','bridge',[[1,1]])),
    scene(...Array.from({length:6},(_,i)=>point('forest'+i,'grove',[0,0],{count:60})))
  ]
  for(const [i,input] of invalid.entries()) {
    assert.ok(validate(input).errors.length,`invalid case ${i} accepted`)
    assert.throws(()=>normalize(input))
    assert.throws(()=>compileScene(input))
  }
})
