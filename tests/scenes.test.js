import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileScene } from '../kit/plan.js'
import { checkRoutes } from '../kit/routes.js'

for(const file of ['01-windvale','02-rosekeep','03-ruins','04-harbor','05-mossbridge']) {
  test(file+' reaches triggers, waypoints, bridges and gates from every spawn',()=>{
    const source=new URL('../scenes/'+file+'.json',import.meta.url)
    const plan=compileScene(JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,'')))
    assert.deepEqual(plan.warnings,[])
    const report=checkRoutes(plan)
    for(const type of ['spawn','trigger','waypoint']) assert.ok(plan.markers.some(o=>o.type===type),'缺少 '+type)
    assert.deepEqual(report.errors,[])
    assert.ok(report.ok)
    for(const start of report.spawns) assert.equal(start.reachable.length,report.targets.length)
  })
}
