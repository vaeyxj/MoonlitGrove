import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { exportGLB } from '../scripts/glb.mjs'

async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(),'moonlit-glb-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  return dir
}

function inspect(bytes) {
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(4),2)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  assert.equal(bytes.toString('ascii',16,20),'JSON')
  const pos = bytes.readUInt32LE(12)+20
  assert.equal(pos%4,0)
  const doc = JSON.parse(bytes.toString('utf8',20,pos))
  assert.equal(doc.asset.version,'2.0')
  assert.equal(doc.buffers.length,1)
  assert.equal(doc.buffers[0].uri,undefined)
  assert.equal(bytes.toString('ascii',pos+4,pos+8),'BIN\0')
  assert.equal(bytes.readUInt32LE(pos),doc.buffers[0].byteLength)
  assert.equal(pos+8+doc.buffers[0].byteLength,bytes.length)
  assert.ok(!JSON.stringify(doc).includes('EXT_mesh_gpu_instancing'))
  assert.equal(doc.extensionsRequired,undefined)
  for (const a of doc.accessors) {
    const view = doc.bufferViews[a.bufferView]
    const components = {SCALAR:1,VEC3:3,VEC4:4}[a.type]
    const width = {5121:1,5123:2,5125:4,5126:4}[a.componentType]
    assert.equal(view.byteOffset%4,0)
    assert.ok(a.count>0)
    assert.equal(view.byteLength,components*width*a.count)
    assert.ok(view.byteOffset+view.byteLength<=doc.buffers[0].byteLength)
  }
  return doc
}

function load(bytes) {
  const array = bytes.byteOffset===0 && bytes.byteLength===bytes.buffer.byteLength
    ? bytes.buffer : bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  return new GLTFLoader().parseAsync(array,'')
}

test('Windvale exports a self-contained GLB with its anchors and static prefabs', async t => {
  const dir = await workspace(t)
  const input = JSON.parse(await readFile(new URL('../scenes/01-windvale.json',import.meta.url),'utf8'))
  const before = structuredClone(input)
  const result = await exportGLB(input,join(dir,'场景','windvale.glb'))
  assert.deepEqual(input,before)
  const bytes = await readFile(result.outputPath)
  assert.equal(result.bytes,bytes.length)
  const doc = inspect(bytes)
  assert.equal(result.nodes,doc.nodes.length)
  assert.equal(result.meshes,doc.meshes.length)
  assert.deepEqual(doc.scenes[0].nodes,[0])
  assert.equal(doc.nodes[0].name,'geometry')
  assert.equal(doc.scenes[0].name,input.name)
  const objects = new Map(doc.nodes.filter(n=>n.extras?.id).map(n=>[n.extras.id,n]))
  for (const o of input.objects) {
    const node = objects.get(o.id)
    assert.equal(node.name,o.id)
    assert.equal(node.extras.type,o.type)
    if (o.type==='trigger') {
      assert.equal(node.extras.radius,o.radius)
      assert.equal(node.extras.tag,o.tag)
      assert.deepEqual(node.extras.data,o.data??{})
    }
    if (['spawn','waypoint','trigger'].includes(o.type)) {
      assert.deepEqual([node.translation[0],node.translation[2]],o.at)
    }
  }
  assert.ok(doc.nodes.some(n=>n.extras?.chimney))
  assert.ok(doc.nodes.some(n=>n.extras?.spinZ && n.children?.length))
  assert.ok(doc.nodes.some(n=>n.extras?.kind==='fir'))
  assert.ok(doc.nodes.some(n=>n.name==='flowers' && n.mesh!=null))
  assert.ok(doc.materials.some(m=>m.extras?.window && m.emissiveFactor[0]>0))
  const {scene} = await load(bytes)
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].name,'geometry')
  let triangles=0
  scene.traverse(node=>{
    assert.ok(!node.isInstancedMesh && !node.isLight && !node.isCamera)
    if (!node.isMesh) return
    const {attributes:{position,normal,color},index} = node.geometry
    assert.equal(position.count,normal.count)
    if (color) assert.equal(color.count,position.count)
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(normal.array.every(Number.isFinite))
    if (index) assert.ok(index.array.every(i=>i<position.count))
    triangles += (index?.count??position.count)/3
  })
  assert.equal(triangles,result.triangles)
  assert.ok(triangles>100000)
  assert.deepEqual(await readdir(join(dir,'场景')),['windvale.glb'])
})

test('baked path, water and meadow are distinguishable without custom shaders', async t => {
  const dir = await workspace(t)
  const demo = {version:1,name:'试色',size:[16,16],objects:[
    {id:'path',type:'path',points:[[-5,0],[-1,0]],width:1.6},
    {id:'lake',type:'pond',at:[3,0],radius:1.7},
    {id:'start',type:'spawn',at:[0,3],yaw:90},
  ]}
  const {outputPath} = await exportGLB(demo,join(dir,'soil.glb'))
  const {scene} = await load(await readFile(outputPath))
  const {position,color} = scene.getObjectByName('ground').geometry.attributes
  const sample = (x,z) => {
    let r=0,g=0,b=0,y=0,n=0
    for (let i=0;i<position.count;i++) {
      if (Math.hypot(position.getX(i)-x,position.getZ(i)-z)>.36) continue
      r+=color.getX(i); g+=color.getY(i); b+=color.getZ(i); y+=position.getY(i); n++
    }
    assert.ok(n>5)
    return {r:r/n,g:g/n,b:b/n,y:y/n}
  }
  const dirt=sample(-3,0), water=sample(3,0), grass=sample(0,3)
  assert.ok(dirt.r>dirt.g && dirt.g>dirt.b)
  assert.ok(water.b>water.r && water.g>water.r)
  assert.ok(Math.abs(water.y+.035)<.001)
  assert.ok(grass.g>grass.r && grass.g>grass.b)
  assert.ok(Math.abs(scene.getObjectByName('start').quaternion.y-Math.SQRT1_2)<1e-7)
})

test('invalid scene leaves the previous destination untouched', async t => {
  const dir = await workspace(t), path = join(dir,'previous.glb')
  await writeFile(path,'prior')
  await assert.rejects(exportGLB({version:1,objects:[]},path),/name/)
  assert.equal(await readFile(path,'utf8'),'prior')
})
