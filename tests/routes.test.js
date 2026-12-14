import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileScene } from '../kit/plan.js'
import { checkRoutes } from '../kit/routes.js'

const scene=(...objects)=>({version:1,name:'通行验证',size:[12,12],objects})
const left={type:'spawn',id:'left',at:[-2,0]}
const divider={type:'river',id:'river',points:[[0,-8],[0,8]],width:1.3}
const goal={type:'waypoint',id:'dock',at:[2,0]}

test('reports reachable, isolated and blocked spawns independently',()=>{
  const plan=compileScene(scene(left,divider,goal,{...left,id:'right',at:[3,0]},
    {...left,id:'blocked',at:[0,0]},{type:'trigger',id:'zone',at:[0,0],radius:1}))
  const {ok,spawns:[a,b,c]}=checkRoutes(plan)
  assert.equal(ok,false)
  assert.deepEqual(a.unreachable,['waypoint:dock'])
  assert.deepEqual(a.reachable,['trigger:zone'])
  assert.deepEqual(b.unreachable,[])
  assert.equal(c.walkable,false)
  assert.equal(c.unreachable.length,2)
})

test('separate gates on one wall and bridges on one road have distinct keys',()=>{
  const plan=compileScene(scene(left,divider,goal,
    {type:'wall',id:'rampart',points:[[-3,-5],[-3,5]]},
    {type:'path',id:'road',points:[[-4,-2],[4,-2],[4,2],[-4,2]]}))
  const report=checkRoutes(plan)
  assert.equal(report.ok,true)
  assert.equal(report.targets.length,5)
  assert.equal(new Set(report.spawns[0].reachable).size,5)
  for(const type of ['gate','bridge']) assert.equal(report.targets.filter(o=>o.type===type).length,2)
})

test('routes CLI returns JSON and a nonzero status on missing spawn, blocked routes or invalid input',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'grove-routes-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const script=fileURLToPath(new URL('../scripts/scene.mjs',import.meta.url))
  function run(map,status) {
    writeFileSync(join(cwd,'地图.json'),'\uFEFF'+JSON.stringify(map))
    const p=spawnSync(process.execPath,[script,'routes','地图.json'],{cwd,encoding:'utf8',windowsHide:true})
    assert.equal(p.status,status,p.stderr)
    const result=JSON.parse(p.stdout)
    assert.equal(result.ok,status===0)
    return result
  }
  assert.match(run(scene(goal),1).errors[0],/spawn/)
  assert.deepEqual(run(scene(left,divider,goal),1).spawns[0].unreachable,['waypoint:dock'])
  assert.ok(run({},1).errors.length)
  assert.deepEqual(run(scene(left,goal),0).spawns[0].reachable,['waypoint:dock'])
})
