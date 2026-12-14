import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { compileScene } from '../kit/plan.js'
import { findPath } from '../kit/navigation.js'

const scene=(...objects)=>compileScene({version:1,name:'寻路',size:[14,14],objects})
const wall={id:'wall',type:'wall',points:[[-9,0],[9,0]]}
const road={id:'road',type:'path',points:[[2,-6],[2,6]]}
const river={id:'river',type:'river',points:[[-9,3],[9,3]],width:1.6}

function trace(plan,start,end,range=0) {
  const route=findPath(plan,start,end,range)
  assert.ok(route,'no path to '+end)
  let [x,z]=start
  const samples=[]
  for(const [a,b] of route) {
    const dist=Math.hypot(a-x,b-z)
    assert.ok(dist>1e-8)
    const n=Math.ceil(dist/.012)
    for(let j=1;j<=n;j++) {
      const u=x+(a-x)*j/n, v=z+(b-z)*j/n
      assert.ok(plan.walkable(u,v,.17),`blocked at ${u},${v}`)
      samples.push([u,v])
    }
    x=a; z=b
  }
  if(range===0)assert.deepEqual([x,z],end)
  else assert.ok(Math.hypot(x-end[0],z-end[1])<=range+1e-8)
  return samples
}

test('straight lines preserve exact coordinates and reject invalid or off-island endpoints',()=>{
  const map=scene(),a=[-.273,.192],b=[1.12,-.934]
  assert.deepEqual(findPath(map,a,b),[b])
  assert.deepEqual(findPath(map,a,a),[])
  assert.deepEqual(findPath(map,a,b,2),[])
  for(const p of [[NaN,3],[10,0],[0,90],null,[3]]) assert.equal(findPath(map,a,p),null)
  assert.equal(findPath(map,a,b,-1),null)
})

test('a detour crosses the actual gate and bridge, removing the path severs both',()=>{
  const map=scene(wall,road,river), start=[-3,-3],end=[-2,5]
  const samples=trace(map,start,end)
  for(const z of [0,3])assert.ok(samples.some(([x,y])=>Math.abs(y-z)<.016&&Math.abs(x-2)<.88))
  assert.equal(findPath(scene(wall,river),start,end),null)
  assert.equal(findPath(map,start,[-5,3]),null)
})

test('interactions may reach the face of a solid target, never through a dividing wall',()=>{
  const box={id:'box',type:'crates',at:[0,1]},map=scene(wall,box)
  assert.equal(findPath(map,[0,3],box.at),null)
  assert.equal(findPath(map,[0,-1],box.at,2.2),null)
  trace(map,[0,4],box.at,.9)
  assert.deepEqual(findPath(map,[0,1.8],box.at,.9),[])
  trace(scene(wall,road,box),[0,-1],box.at,2.2)
})

test('bridge rails steer the traveler away from the outside edge of the deck',()=>{
  const map=scene(road,river),b=map.bridges[0]
  assert.ok(map.walkable(b.x,b.z,.17))
  assert.equal(map.walkable(b.x+b.width/2-.097,b.z,.17),false)
  const route=trace(map,[.1,-1],[.1,5])
  for(const [x,z] of route)if(Math.abs(z-b.z)<b.len/2)assert.ok(Math.abs(x-b.x)<b.width/2-.34)
})

const scenes=new URL('../scenes/',import.meta.url)
for(const file of readdirSync(scenes).filter(f=>f.endsWith('.json'))) {
  test(file+' has traversable smoothed paths to game markers and crossings',()=>{
    const map=compileScene(JSON.parse(readFileSync(new URL(file,scenes),'utf8').replace(/^\uFEFF/,'')))
    const goals=[...map.markers.filter(o=>o.type!=='spawn'),...map.gates,
      ...map.bridges.map(o=>({at:[o.x,o.z]}))]
    for(const spawn of map.markers.filter(o=>o.type==='spawn')) {
      for(const goal of goals)trace(map,spawn.at,goal.at,goal.radius??.2)
    }
  })
}
