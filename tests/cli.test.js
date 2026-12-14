import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { catalog } from '../kit/catalog.js'
import { compileScene } from '../kit/plan.js'

const script=fileURLToPath(new URL('../scripts/scene.mjs',import.meta.url))
const map={
  version:1, name:'桥边小屋', time:'day', size:[24,20],
  objects:[
    {id:'crossing',type:'path',points:[[0,-7],[0,7]]},
    {id:'河流',type:'river',points:[[-8,0],[8,0]]},
    {id:'wall',type:'wall',points:[[-7,4],[7,4]]},
    {id:'入口',type:'spawn',at:[0,6],tag:'start',data:{items:['a','b']}},
    {id:'barn',type:'cottage',at:[-4,-5],roof:'slate'}
  ]
}

// Use the installed Node binary and a different cwd. User paths belong to
// that cwd while the catalog and built-in scenes belong to the package.
function session(t) {
  const cwd=mkdtempSync(join(tmpdir(),'grove-cli-'))
  t.after(()=>rmSync(cwd,{force:true,recursive:true}))
  function run(status,...args) {
    const result=spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8',windowsHide:true})
    if(result.error) throw result.error
    assert.equal(result.status,status,args.join(' ')+'\n'+result.stdout+'\n'+result.stderr)
    return result
  }
  return {
    ok: (...args)=>run(0,...args).stdout,
    bad: (...args)=>run(1,...args).stderr,
    write: (file,obj)=>writeFileSync(join(cwd,file),'\uFEFF'+JSON.stringify(obj)),
    read: file=>JSON.parse(readFileSync(join(cwd,file),'utf8').replace(/^\uFEFF/,'')),
    exists: file=>existsSync(join(cwd,file))
  }
}

test('list, catalog and check can locate their bundled inputs from another cwd',t=>{
  const {ok,bad}=session(t)
  const scenes=JSON.parse(ok('list'))
  assert.ok(scenes.length>0)
  for(const scene of scenes) {
    assert.match(scene.file,/^scenes\/.+\.json$/)
    assert.ok(scene.name && Number.isInteger(scene.objectCount))
  }
  assert.deepEqual(JSON.parse(ok('catalog')),catalog)
  assert.deepEqual(JSON.parse(ok('catalog','tower')),catalog.tower)
  assert.match(bad('catalog','constructor'),/未知对象类型/)
  assert.match(ok('check'),/通过/)
  assert.match(bad('inspect'),/用法/)
})

test('new creates empty maps or independent template copies without replacing files',t=>{
  const {ok,bad,write,read,exists}=session(t)
  ok('new','子目录/第一张图.json')
  assert.deepEqual(read('子目录/第一张图.json').objects,[])
  write('样本.json',map)
  ok('new','复制.json','样本.json')
  assert.deepEqual(read('复制.json'),map)
  assert.match(bad('new','复制.json'),/未覆盖/)
  assert.deepEqual(read('复制.json'),map)
  write('bad.json',{...map,objects:[{type:'fir'}]})
  bad('new','reject.json','bad.json')
  assert.equal(exists('reject.json'),false)
})

test('patch replaces whole records by ID, preserves other records, and can target its input',t=>{
  const {ok,write,read}=session(t)
  write('map.json',map)
  const home={id:'barn',type:'cottage',at:[1,-4]}
  const river={id:'河流',type:'river',points:[[-8,-1],[8,-1]],width:3}
  const tree={id:'new-tree',type:'fir',at:[3,4]}
  write('ops.json',{set:{name:'新港',season:'winter',wind:0},remove:['wall'],upsert:[home,tree,river]})
  ok('patch','map.json','ops.json','out.json')
  const expected={...map,name:'新港',season:'winter',wind:0,objects:[map.objects[0],river,map.objects[3],home,tree]}
  assert.deepEqual(read('out.json'),expected)
  assert.deepEqual(read('map.json'),map)
  write('ops.json',{set:{time:'night'}})
  ok('patch','out.json','ops.json','out.json')
  assert.deepEqual(read('out.json'),{...expected,time:'night'})
  ok('check','map.json','out.json')
})

test('patch refuses bad changes before mutating the destination',t=>{
  const {bad,write,read}=session(t)
  write('map.json',map)
  const original={...map,name:'请保留'}
  write('out.json',original)
  const [item]=map.objects
  for(const operations of [
    {remove:['missing']}, {remove:['入口','入口']}, {upsert:[item,item]},
    {remove:[item.id],upsert:[item]}, {upsert:[{id:'barn',roof:'moss'}]},
    {upsert:[{...item,id:''}]}, {set:{wind:4}}, {set:{objects:[]}},
    {delete:['入口']}, {remove:'入口'}, {set:null}, null
  ]) {
    write('ops.json',operations)
    assert.match(bad('patch','map.json','ops.json','out.json'),/错误/)
    assert.deepEqual(read('out.json'),original)
  }
})

test('inspect is JSON with coordinates, computed crossings, gameplay metadata and warnings',t=>{
  const {ok,bad,write}=session(t)
  const unsafe={id:'badSpawn',type:'spawn',at:[2,0]}
  write('input.json',{...map,objects:[...map.objects,unsafe]})
  const result=JSON.parse(ok('inspect','input.json'))
  assert.equal(result.bridges[0].auto,true)
  assert.deepEqual(result.gates[0].at,[0,4])
  assert.deepEqual(result.objects[0].points,map.objects[0].points)
  assert.deepEqual(result.markers[0].data,map.objects[3].data)
  assert.ok(result.warnings.some(message=>message.includes(unsafe.id)))
  ok('check','input.json')
  write('dup.json',{...map,objects:[unsafe,unsafe]})
  const errors=bad('check','missing.json','dup.json','input.json')
  assert.match(errors,/missing.json/)
  assert.match(errors,/重复 ID/)
  assert.match(errors,/badSpawn/)
})

test('export samples the playable surface, including gates and bridges, in XZ order',t=>{
  const {ok,write,read,exists}=session(t)
  write('input.json',map)
  ok('export','input.json','game files')
  assert.ok(exists('game files/scene.glb'))
  assert.deepEqual(read('game files/scene.json'),map)
  const plan=compileScene(map)
  const game=read('game files/game.json')
  for(const key of ['markers','colliders','gates','bridges']) {
    assert.deepEqual(game[key],JSON.parse(JSON.stringify(plan[key])))
  }
  const {origin,step,cols,rows,walkable,height}=game.grid
  assert.equal(step,.25)
  assert.equal(walkable.length,cols*rows)
  assert.equal(height.length,cols*rows)
  for(const [x,z] of [[0,0],[3,0],[0,4],[2,4],[-4,-5],[1.25,-2.5]]) {
    const k=(z-origin[1])/step*cols+(x-origin[0])/step
    assert.equal(walkable[k],Number(plan.walkable(x,z)))
    assert.ok(Math.abs(height[k]-plan.groundAt(x,z))<.00001)
  }
})
test('play and build export the same map with different initial modes',t=>{
  const {ok,write}=session(t)
  const dir=mkdtempSync(join(tmpdir(),'grove-play-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  write('demo.json',{...map,objects:[...map.objects,{id:'friend',type:'sheep',at:[-3,1]}]})
  const info=JSON.parse(ok('inspect','demo.json'))
  assert.equal(info.interactions.find(t=>t.id==='friend').label,'摸摸小羊')
  for(const cmd of ['play','build']){
    const file=join(dir,cmd+'.html')
    ok(cmd,'demo.json',file)
    const html=readFileSync(file,'utf8')
    assert.equal(html.includes('<body data-play>'),cmd==='play')
    assert.ok(html.includes('friend'))
  }
})
