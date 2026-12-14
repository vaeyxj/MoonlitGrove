// Keep the traveler radius and check each 10 cm grid edge at its midpoint,
// matching the walker's maximum 5 cm movement substep.
const radius=.17, step=.1

function targetsOf(plan) {
  const targets=[], counts=new Map()
  function add(type,id,at,r=.2) {
    const name=type+':'+id, n=(counts.get(name)??0)+1
    counts.set(name,n)
    targets.push({key:n===1?name:name+'#'+n, type, id, at, radius:r})
  }
  for(const o of plan.markers) if(o.type==='trigger'||o.type==='waypoint') add(o.type,o.id,o.at,o.radius)
  for(const o of plan.gates) add('gate',o.id,o.at)
  for(const o of plan.bridges) add('bridge',o.id,[o.x,o.z])
  return targets
}

// Anchor the lattice on the exact spawn, never snap it through an obstacle.
function search(plan,[x0,z0],targets) {
  const extent=axis=>Math.max(...plan.boundary.map(p=>Math.abs(p[axis])))+1
  const ex=extent('x'), ez=extent('z')
  const nx=Math.ceil((ex+x0)/step), nz=Math.ceil((ez+z0)/step)
  const width=nx+Math.ceil((ex-x0)/step)+1
  const count=width*(nz+Math.ceil((ez-z0)/step)+1)
  const queue=new Uint32Array(count), visited=new Uint8Array(count)
  const start=nz*width+nx
  visited[start]=1
  queue[0]=start
  let tail=1
  const remaining=new Set(targets)
  const moves=[[1,step,0],[-1,-step,0],[width,0,step],[-width,0,-step]]
  for(let head=0;head<tail&&remaining.size;head++) {
    const i=queue[head]
    const x=x0+(i%width-nx)*step, z=z0+(Math.floor(i/width)-nz)*step
    for(const t of remaining) {
      if((x-t.at[0])**2+(z-t.at[1])**2<=t.radius**2) remaining.delete(t)
    }
    for(const [di,dx,dz] of moves) {
      const next=i+di
      if(visited[next]) continue
      if(!plan.walkable(x+dx,z+dz,radius)) { visited[next]=2; continue }
      // A blocked edge does not rule out approaching this cell from another side.
      if(!plan.walkable(x+dx/2,z+dz/2,radius)) continue
      visited[next]=1
      queue[tail++]=next
    }
  }
  // Nearby spawns can reuse the result if they occur on this exact lattice.
  function includes([x,z]) {
    const i=(x-x0)/step,j=(z-z0)/step
    return Math.abs(i-Math.round(i))<1e-8 && Math.abs(j-Math.round(j))<1e-8 &&
      visited[start+Math.round(j)*width+Math.round(i)]===1
  }
  return {includes,remaining}
}

export function checkRoutes(plan) {
  const errors=[], targets=targetsOf(plan), starts=plan.markers.filter(o=>o.type==='spawn')
  if(!starts.length) errors.push('缺少出生点 spawn，请在可通行地面放置出生点后再检查路线。')
  let last
  const spawns=starts.map(({id,at})=>{
    const walkable=plan.walkable(...at,radius)
    if(!walkable) errors.push(id+' 出生点不可通行')
    else if(!last?.includes(at)) last=search(plan,at,targets)
    const reachable=[],unreachable=[]
    for(const t of targets) {
      if(walkable&&!last.remaining.has(t)) reachable.push(t.key)
      else unreachable.push(t.key)
    }
    if(walkable&&unreachable.length) errors.push(id+' 无法到达 '+unreachable.join(', '))
    return {id,at,walkable,reachable,unreachable}
  })
  return {ok:errors.length===0,name:plan.data.name,radius,step,errors,warnings:plan.warnings,targets,spawns}
}
