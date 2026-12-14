import { closeSync, createReadStream, openSync, writeSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { endianness } from 'node:os'
import * as T from 'three'
import { createScene } from '../kit/runtime.js'
import { clamp, smooth } from '../src/world.js'

const mix = (a,b,t) => a + (b - a) * t
const fract = x => x - Math.floor(x)
function hash(x,z) {
  const a = fract(x * .1031), b = fract(z * .1031)
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  return fract((a + b + 2 * d) * (a + d))
}
function noise(x,z) {
  const i = Math.floor(x), j = Math.floor(z), t = smooth(x-i)
  return mix(mix(hash(i,j),hash(i+1,j),t),mix(hash(i,j+1),hash(i+1,j+1),t),smooth(z-j))
}

// Reproduce the soil shader at t=0. glTF COLOR_0 is in linear space.
function bakeSoil({ground,soil}) {
  const g = ground.geometry
  const {position:p,edgeFade} = g.attributes
  const colors = new T.BufferAttribute(new Float32Array(p.count * 3),3)
  const {x:tr,y:tg,z:tb} = soil.U.uTint.value, frost = soil.U.uFrost.value
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const path = smooth((soil.getField(x,z,0)-.02)/.83), water = soil.getField(x,z,1)
    const ao = soil.getField(x,z,3)
    const stain = noise(x*2.3,z*2.3), grain = noise(x*57,z*57), mot = noise(x*14,z*14)
    const moss = stain*.58 + mot*.26 + grain*.16, snow = .8 + .24*stain
    const dirt = mot*.37 + grain*.26 + stain*.44
    const fleck = .19 * smooth((noise(x*17,z*17)*.77 + grain*.23 - .7)/.09)
    let r = mix(mix(mix(.031,.25,moss)*tr,.71*snow,frost),mix(.33,.88,dirt)+fleck,path)
    let g = mix(mix(mix(.078,.38,moss)*tg,.80*snow,frost),mix(.161,.53,dirt)+fleck,path)
    let b = mix(mix(mix(.039,.074,moss)*tb,.88*snow,frost),mix(.081,.28,dirt)+fleck,path)
    if (water > .001) {
      const u = x*3.7, v = z*7
      const n1 = noise(u*.54,v*.54), n2 = noise(u+2*n1,v+2*n1)
      const n3 = noise(u*1.3+n2,v*2.8+n2)
      const wave = .5 + .5*Math.sin(z*20+n1*8+n2*3.5)
      const depth = smooth((water-.08)/.27), edge = 1-smooth((water-.27)/.71)
      const t = n1*.64 + n2*.28 + wave*.13
      const glint = smooth((n3*.38 + wave*.27 + n2*.35 - .755)/.11) + .35*edge*wave
      r = mix(r,1.14*(mix(.009,.067,t)+.047*n3*wave+.22*edge)+.5*glint,depth)
      g = mix(g,1.14*(mix(.079,.242,t)+.12*n3*wave+.42*edge)+.74*glint,depth)
      b = mix(b,1.14*(mix(.097,.218,t)+.12*n3*wave+.4*edge)+.72*glint,depth)
      p.setY(i,p.getY(i)-.035*water*edgeFade.getX(i))
    }
    colors.setXYZ(i,r*ao,g*ao,b*ao)
  }
  g.setAttribute('color', colors)
  g.computeVertexNormals()
  ground.material.vertexColors = true
}

// Bake each species in bounded batches, so even many flower beds do not need
// a giant temporary mesh. Preserve all flower instances and thin only grass.
function* instanceBatches(mesh,soil) {
  const grass = mesh.name === 'meadow'
  const {position,normal,color} = mesh.geometry.attributes
  const index = mesh.geometry.index, n = position.count
  const limit = Math.floor(65535/n)
  const total = grass ? Math.min(1100,mesh.count) : mesh.count
  const {uTint,uFrost} = soil.U
  const matrix = new T.Matrix4(), normalMatrix = new T.Matrix3()
  const v = new T.Vector3(), tint = new T.Color(), size = new T.Vector3()
  for (let start=0;start<total;start+=limit) {
    const count = Math.min(limit,total-start)
    const p = new Float32Array(n*count*3), normals = new Float32Array(p.length), c = new Float32Array(p.length)
    const indices = new Uint16Array(index.count*count)
    let used = 0
    for (let j=0;j<count;j++) {
      const id = Math.floor((start+j)*mesh.count/total)
      mesh.getMatrixAt(id,matrix)
      const x = matrix.elements[12], z = matrix.elements[14]
      const ao = soil.getField(x,z,3)
      if (grass) {
        const f = 1-smooth((Math.max(soil.getField(x,z,0),soil.getField(x,z,1))-.05)/.6)
        if (f < .04) continue
        matrix.scale(size.set(f,f*(soil.getField(x,z,2)*2.03+.13),f))
      }
      normalMatrix.getNormalMatrix(matrix)
      if (mesh.instanceColor) mesh.getColorAt(id,tint)
      for (let k=0;k<n;k++) {
        const off = (used*n+k)*3
        v.fromBufferAttribute(position,k).applyMatrix4(matrix).toArray(p,off)
        v.fromBufferAttribute(normal,k).applyNormalMatrix(normalMatrix).toArray(normals,off)
        v.fromBufferAttribute(color,k)
        if (grass) {
          v.x *= tint.r; v.y *= tint.g; v.z *= tint.b
          v.x = mix(v.x*uTint.value.x,.39+.51*v.x,uFrost.value)*mix(.44,1,ao)
          v.y = mix(v.y*uTint.value.y,.54+.51*v.y,uFrost.value)*mix(.58,1,ao)
          v.z = mix(v.z*uTint.value.z,.61+.51*v.z,uFrost.value)*mix(.51,1,ao)
        } else v.multiplyScalar(.6+.4*ao)
        v.toArray(c,off)
      }
      for (let k=0;k<index.count;k++) indices[used*index.count+k] = used*n+index.getX(k)
      used++
    }
    if (!used) continue
    const g = new T.BufferGeometry()
    for (const [name,data] of [['position',p],['normal',normals],['color',c]]) {
      g.setAttribute(name,new T.BufferAttribute(data.subarray(0,n*used*3),3))
    }
    g.setIndex(new T.BufferAttribute(indices.subarray(0,index.count*used),1))
    yield g
  }
}

// Standard glTF 2.0 accessors without a browser, textures or loader extensions.
// The BIN section is spooled to disk until its final size and offsets are known.
const padding = n => (4-n%4)%4
const littleEndian = endianness() === 'LE'
const elementType = new Map([[Float32Array,5126],[Uint8Array,5121],[Uint16Array,5123],[Uint32Array,5125]])
class Writer {
  constructor(scene,fd) {
    this.scene = scene
    this.fd = fd
    this.offset = this.triangles = 0
    this.materialIds = new Map()
    this.markers = new Map(scene.plan.markers.map(m=>[m.id,m]))
    this.doc = {
      asset:{version:'2.0',generator:'Moonlit Grove'},scene:0,
      scenes:[{name:scene.plan.data.name,nodes:[0]}],nodes:[],meshes:[],materials:[],
      accessors:[],bufferViews:[],buffers:[],
    }
  }

  accessor(array,components,target,extra = {}) {
    let bytes = Buffer.from(array.buffer,array.byteOffset,array.byteLength)
    if (!littleEndian && array.BYTES_PER_ELEMENT > 1) {
      bytes = Buffer.from(bytes)
      if (array.BYTES_PER_ELEMENT===2) bytes.swap16()
      else bytes.swap32()
    }
    const bufferView = this.doc.bufferViews.push({buffer:0,byteOffset:this.offset,byteLength:bytes.length,target})-1
    let pos = 0
    while (pos < bytes.length) pos += writeSync(this.fd,bytes,pos,bytes.length-pos)
    const pad = padding(bytes.length)
    if (pad) writeSync(this.fd,Buffer.alloc(pad))
    this.offset += bytes.length+pad
    return this.doc.accessors.push({
      bufferView,componentType:elementType.get(array.constructor),
      count:array.length/components,type:['','SCALAR','VEC2','VEC3','VEC4'][components],...extra,
    })-1
  }

  material(m) {
    const lit = m.userData.window
    const source = {
      name:lit?'windows':'painted',
      pbrMetallicRoughness:{baseColorFactor:[...m.color.toArray(),m.opacity],metallicFactor:0,roughnessFactor:.91},
      doubleSided:m.side===T.DoubleSide,
    }
    if (m.transparent) source.alphaMode = 'BLEND'
    if (lit) {
      source.extras = {window:true}
      source.emissiveFactor = m.emissive.toArray().map(x=>clamp(x*m.emissiveIntensity))
    }
    const key = JSON.stringify(source)
    if (!this.materialIds.has(key)) this.materialIds.set(key,this.doc.materials.push(source)-1)
    return this.materialIds.get(key)
  }

  primitive(g,m) {
    const {position,normal,color} = g.attributes
    g.computeBoundingBox()
    const bounds = {min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}
    const attributes = {POSITION:this.accessor(position.array,3,34962,bounds)}
    if (normal) {
      const n = new T.Vector3()
      for (let i=0;i<normal.count;i++) {
        n.fromBufferAttribute(normal,i)
        if (n.lengthSq()<1e-12) n.set(0,1,0)
        else n.normalize()
        normal.setXYZ(i,n.x,n.y,n.z)
      }
      attributes.NORMAL = this.accessor(normal.array,3,34962)
    }
    if (color && m.vertexColors) {
      const rgba = new Uint8Array(4*color.count)
      for (let i=0;i<color.count;i++) {
        rgba[4*i] = Math.round(255*clamp(color.getX(i)))
        rgba[4*i+1] = Math.round(255*clamp(color.getY(i)))
        rgba[4*i+2] = Math.round(255*clamp(color.getZ(i)))
        rgba[4*i+3] = 255
      }
      attributes.COLOR_0 = this.accessor(rgba,4,34962,{normalized:true})
    }
    const primitive = {attributes,material:this.material(m)}
    if (g.index) primitive.indices = this.accessor(g.index.array,1,34963)
    this.triangles += (g.index?.count ?? position.count)/3
    return primitive
  }

  node(o) {
    const node = {name:o.name || o.parent?.name || 'object'}
    const id = this.doc.nodes.push(node)-1
    const marker = this.markers.get(o.userData.id)
    if (Object.keys(o.userData).length) node.extras = {...o.userData,...marker}
    if (o.position.lengthSq()) node.translation = o.position.toArray()
    if (o.quaternion.w !== 1) node.rotation = o.quaternion.toArray()
    if (marker?.yaw) node.rotation = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),marker.yaw*Math.PI/180).toArray()
    if (o.scale.x!==1 || o.scale.y!==1 || o.scale.z!==1) node.scale = o.scale.toArray()
    if (o.isMesh) {
      const primitives = []
      const geometries = o.isInstancedMesh ? instanceBatches(o,this.scene.soil) : [o.geometry]
      for (const g of geometries) {
        if (g.attributes.position.count) primitives.push(this.primitive(g,o.material))
      }
      if (primitives.length) node.mesh = this.doc.meshes.push({name:node.name,primitives})-1
    }
    if (o.children.length) node.children = o.children.map(child=>this.node(child))
    return id
  }
}

export async function exportGLB(input,outputPath) {
  const output = outputPath instanceof URL ? fileURLToPath(outputPath) : resolve(outputPath)
  const scene = createScene(input,{quality:'draft',environment:false})
  let dir
  try {
    await mkdir(dirname(output),{recursive:true})
    dir = await mkdtemp(join(dirname(output),'.grove-'))
    const bin = join(dir,'geometry.bin'), draft = join(dir,'scene.glb')
    const fd = openSync(bin,'wx')
    const writer = new Writer(scene,fd)
    try {
      bakeSoil(scene)
      writer.node(scene.geometry)
    } finally {
      closeSync(fd)
    }
    const {doc,offset,triangles} = writer
    doc.buffers.push({byteLength:offset})
    const json = Buffer.from(JSON.stringify(doc))
    const pad = padding(json.length)
    const bytes = 28+json.length+pad+offset
    if (bytes > 0xffffffff) throw new Error('Scene exceeds the 4 GiB GLB size limit')
    const header = Buffer.alloc(20), chunk = Buffer.alloc(8)
    header.write('glTF')
    header.writeUInt32LE(2,4)
    header.writeUInt32LE(bytes,8)
    header.writeUInt32LE(json.length+pad,12)
    header.write('JSON',16)
    chunk.writeUInt32LE(offset)
    chunk.write('BIN',4)
    async function* parts() {
      yield header
      yield json
      if (pad) yield Buffer.alloc(pad,0x20)
      yield chunk
      yield* createReadStream(bin)
    }
    await writeFile(draft,parts())
    await rename(draft,output)
    return {outputPath:output,bytes,nodes:doc.nodes.length,meshes:doc.meshes.length,triangles}
  } finally {
    scene.dispose()
    if (dir) await rm(dir,{recursive:true,force:true})
  }
}
