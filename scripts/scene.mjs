#!/usr/bin/env node
import { readdir, readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { catalog, idPattern, validate } from '../kit/catalog.js'
import { compileScene } from '../kit/plan.js'
import { interactionOf } from '../kit/adventure.js'
import { checkRoutes } from '../kit/routes.js'

const library = fileURLToPath(new URL('../scenes/', import.meta.url))
const usage = {
  list: 'list                              列出内置地图',
  catalog: 'catalog [类型]                   查询对象参数',
  new: 'new 输出.json [模板.json]          新建空地图或复制模板',
  check: 'check [地图.json ...]            检查指定地图，默认检查全部内置地图',
  routes: 'routes 地图.json                 检查每个出生点到触发区、路标、门和桥的可达性',
  inspect: 'inspect 地图.json                查看对象、桥、门和游戏标记',
  patch: 'patch 输入.json 修改.json 输出.json  按 ID 移除、替换或新增对象',
  play: 'play 地图.json 输出.html          构建直接进入角色模式的网页',
  build: 'build 地图.json 输出.html         构建独立网页',
  export: 'export 地图.json 输出目录          导出 scene.glb、scene.json 和 game.json'
}
const help = [
  '用法　node scripts/scene.mjs <命令> [参数]',
  ...Object.values(usage).map(line=>'  '+line),
  '修改文件可含 set、remove、upsert。set 可修改 name、time、season、size、wind、seed。',
  'remove 为 ID 数组。upsert 为完整对象数组，同 ID 原位替换，新 ID 追加到末尾。'
].join('\n')
const json = value => JSON.stringify(value,null,2)+'\n'
const show = value => process.stdout.write(json(value))
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const fail = message => { throw new Error(message) }

async function builtins() {
  const names=(await readdir(library,{withFileTypes:true}))
    .filter(item=>item.isFile() && /\.json$/i.test(item.name)).map(item=>item.name).sort()
  if (!names.length) fail('scenes 目录中没有内置地图')
  return names.map(name=>join(library,name))
}

async function readJSON(file) {
  const raw=await readFile(file,'utf8')
  try { return JSON.parse(raw.replace(/^\uFEFF/,'')) }
  catch (error) { fail(file+' 的 JSON 格式有误。'+error.message) }
}

// Patch can target its own input. Write next to the destination so a failed
// validation or interrupted write never leaves the old scene half-written.
async function saveJSON(file, data, exclusive=false) {
  await mkdir(dirname(file),{recursive:true})
  if (exclusive) return writeFile(file,json(data),{flag:'wx'})
  const temp=join(dirname(file),'.scene-'+randomUUID()+'.tmp')
  try {
    await writeFile(temp,json(data),{flag:'wx'})
    await rename(temp,file)
  } finally {
    await rm(temp,{force:true})
  }
}

function compile(input) {
  const {errors,warnings}=validate(input)
  if(errors.length) fail(errors.join('\n'))
  const plan=compileScene(input)
  plan.warnings=[...new Set([...warnings,...plan.warnings])]
  return plan
}
function report(plan) {
  for(const warning of plan.warnings) console.error('警告　'+warning)
}
function summary({data,bridges,gates,markers,warnings}) {
  const {version,name,size,seed,time,season,wind,objects}=data
  const counts={}
  for(const obj of objects) counts[obj.type]=(counts[obj.type]??0)+1
  return {version,name,size,seed,time,season,wind,objectCount:objects.length,counts,
    bridgeCount:bridges.length,gateCount:gates.length,markerCount:markers.length,warnings}
}

function checkKeys(obj,allowed,label) {
  if(!isRecord(obj)) fail(label+' 必须是对象')
  for (const key of Object.keys(obj)) if(!allowed.includes(key)) fail(label+' 不支持字段 '+key)
}

function patch(input,change) {
  checkKeys(change,['set','remove','upsert'],'修改文件')
  const {set={},remove=[],upsert=[]}=change
  checkKeys(set,['name','time','season','size','wind','seed'],'set')
  if(!Array.isArray(remove)||!Array.isArray(upsert)) fail('remove 和 upsert 必须是数组')
  const byId=new Map(input.objects.map(obj=>[obj.id,obj]))
  const touched=new Set(), pattern=new RegExp(idPattern)
  function touch(id,path) {
    if(typeof id!=='string'||!pattern.test(id)) fail(path+' 需要合法的对象 ID')
    if(touched.has(id)) fail('同一次修改不能多次操作 ID '+id)
    touched.add(id)
  }
  for(const [i,id] of remove.entries()) {
    touch(id,'remove['+i+']')
    if(!byId.delete(id)) fail('无法移除不存在的 ID '+id)
  }
  for(const [i,obj] of upsert.entries()) {
    touch(obj?.id,'upsert['+i+'].id')
    // Map.set preserves the element's original position for existing keys.
    byId.set(obj.id,obj)
  }
  return {...input,...set,objects:[...byId.values()]}
}

function interactions(plan) {
  return plan.data.objects.map(o=>interactionOf(o,plan)).filter(Boolean)
    .map(({id,type,at,range,label,event,message,object})=>({id,type,at,range,label,event,message,data:object.data??{}}))
}

function gameData(plan) {
  const {data,markers,colliders,gates,bridges,warnings,boundary}=plan
  // Sample world coordinates, including the island's irregular rim. Keep the
  // origin on a grid vertex so a spawn at (0, 0) always maps to an exact cell.
  const step=.25
  const half=(axis,size)=>Math.ceil(Math.max(size/2,...boundary.map(p=>Math.abs(p[axis])))/step)+1
  const nx=half('x',data.size[0]),nz=half('z',data.size[1])
  const cols=nx*2+1, rows=nz*2+1, origin=[-nx*step,-nz*step]
  const walkable=[],height=[]
  for(let iz=0;iz<rows;iz++) for(let ix=0;ix<cols;ix++) {
    const x=origin[0]+ix*step,z=origin[1]+iz*step
    walkable.push(plan.walkable(x,z)?1:0)
    height.push(Number(plan.groundAt(x,z).toFixed(5)))
  }
  return {version:data.version,name:data.name,size:data.size,seed:data.seed,
    markers,colliders,gates,bridges,warnings,interactions:interactions(plan),
    grid:{origin,step,cols,rows,index:'iz * cols + ix',walkable,height}}
}

function explain(error) {
  const text = {
    ENOENT:'找不到文件或目录', EEXIST:'文件已存在，未覆盖', EISDIR:'此路径为目录',
    ENOTDIR:'此路径不是目录', EACCES:'无法访问路径', EPERM:'无权访问路径'
  }
  return Object.hasOwn(text,error.code) ? text[error.code]+' '+error.path : error.message
}

async function main(command,...args) {
  if(!command||['help','-h','--help'].includes(command)) return console.log(help)
  if(!Object.hasOwn(usage,command)) fail('未知命令 '+command+'。使用 --help 查看用法')
  const arity=(min,max=min)=>{
    if(args.length<min||args.length>max||args.some(s=>!s)) fail('用法　'+usage[command])
  }
  if(command==='catalog') {
    arity(0,1)
    if(args.length&&!Object.hasOwn(catalog,args[0])) fail('未知对象类型 '+args[0])
    return show(args.length?catalog[args[0]]:catalog)
  }
  if(command==='list') {
    arity(0)
    const result=[]
    for(const file of await builtins()) {
      const plan=compile(await readJSON(file))
      result.push({file:'scenes/'+basename(file),...summary(plan)})
    }
    return show(result)
  }
  if(command==='check') {
    const files=args.length?args:await builtins()
    for(const file of files) {
      try {
        const plan=compile(await readJSON(file))
        console.log('通过　'+file+'　'+plan.data.name+'，'+plan.data.objects.length+' 个对象，'+plan.warnings.length+' 条警告')
        report(plan)
      } catch(error) {
        console.error('失败　'+file+'\n'+explain(error))
        process.exitCode=1
      }
    }
    return
  }
  if(command==='new') {
    arity(1,2)
    const [file,template]=args
    const input=template?await readJSON(template):{
      version:1,name:basename(file,extname(file))||'新地图',size:[28,22],seed:1,
      season:'summer',time:'day',wind:.42,objects:[]
    }
    report(compile(input))
    await saveJSON(file,input,true)
    return console.log('已新建 '+file)
  }
  arity(command==='patch'?3:['inspect','routes'].includes(command)?1:2)
  const [file,second,third]=args
  const input=await readJSON(file)
  const plan=compile(input)
  if(command==='routes') {
    const result=checkRoutes(plan)
    if(!result.ok) process.exitCode=1
    return show(result)
  }
  if(command==='inspect') {
    return show({...summary(plan),objects:plan.data.objects,bridges:plan.bridges,gates:plan.gates,markers:plan.markers,interactions:interactions(plan)})
  }
  if(command==='patch') {
    const next=patch(input,await readJSON(second))
    report(compile(next))
    await saveJSON(third,next)
    return console.log('已更新 '+third)
  }
  report(plan)
  const output=resolve(second)
  if(command==='build'||command==='play') {
    const {buildStudio}=await import('./studio.mjs')
    await mkdir(dirname(output),{recursive:true})
    await buildStudio({scenes:[input],output,play:command==='play'})
    return console.log('已构建 '+second)
  }
  if(command==='export') {
    const {exportGLB}=await import('./glb.mjs')
    await mkdir(output,{recursive:true})
    await exportGLB(input,join(output,'scene.glb'))
    await saveJSON(join(output,'scene.json'),input)
    await saveJSON(join(output,'game.json'),gameData(plan))
    console.log('已导出 '+second+' 中的 scene.glb、scene.json、game.json')
  }
}

main(...process.argv.slice(2)).catch(error=>{
  if(process.argv[2]==='routes') show({ok:false,errors:[explain(error)]})
  else console.error('错误　'+explain(error))
  process.exitCode=1
})
