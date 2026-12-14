const radius=.17, cell=.16
const moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)

// A binary heap permits a cheaper path to supersede a queued entry.
function push(heap,item) {
  let i=heap.length
  while(i>0) {
    const parent=(i-1)>>1
    if(heap[parent][0]<=item[0])break
    heap[i]=heap[parent];i=parent
  }
  heap[i]=item
}
function pop(heap) {
  const index=heap[0][1],last=heap.pop()
  if(heap.length) {
    let i=0
    while(2*i+1<heap.length) {
      let j=2*i+1
      if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++
      if(heap[j][0]>=last[0])break
      heap[i]=heap[j];i=j
    }
    heap[i]=last
  }
  return index
}

// Exact segment / oriented rectangle test. Sampling alone can miss a corner
// when smoothing a path that passes very close to a rotated building.
function intersects(c,x,z,dx,dz,pad,ignoreTarget) {
  const extent=.5*(c.len+c.width)+2*pad
  if(Math.abs(x-c.x)>extent+Math.abs(dx)||Math.abs(z-c.z)>extent+Math.abs(dz))return false
  const a=(x-c.x)*c.dx+(z-c.z)*c.dz, b=(z-c.z)*c.dx-(x-c.x)*c.dz
  const u=dx*c.dx+dz*c.dz, v=dz*c.dx-dx*c.dz
  const w=c.len*.5+pad,h=c.width*.5+pad
  if(ignoreTarget && c.kind!=='wall' && c.kind!=='fence' && c.kind!=='ruin' && c.kind!=='rail' &&
    Math.abs(a+u)<=w && Math.abs(b+v)<=h)return false
  if(Math.abs(u)<1e-10 && Math.abs(a)>=w)return false
  if(Math.abs(v)<1e-10 && Math.abs(b)>=h)return false
  const left=(-w-a)/u,right=(w-a)/u,top=(-h-b)/v,bottom=(h-b)/v
  return Math.max(0,Math.min(left,right),Math.min(top,bottom)) <
    Math.min(1,Math.max(left,right),Math.max(top,bottom))
}

/** Find a walkable XZ polyline, excluding the starting point. A positive
 * range permits a visible interaction with a solid object at the destination.
 * Returns [] when already there and null if no legal route was found. */
export function findPath(plan,from,to,range=0) {
  if(!valid(from)||!valid(to)||!Number.isFinite(range)||range<0)return null
  const [x0,z0]=from,[tx,tz]=to
  const free=(x,z)=>plan.walkable(x,z,radius)
  if(!free(x0,z0)||plan.distance(tx,tz)<0||(!range&&!free(tx,tz)))return null
  const blockers=plan.colliders
  if(range)for(const c of blockers) {
    const x=tx-c.x,z=tz-c.z
    const depth=Math.min(c.len*.5-Math.abs(x*c.dx+z*c.dz),c.width*.5-Math.abs(z*c.dx-x*c.dz))
    if(depth+radius>range || (depth>0&&['wall','fence','ruin','rail'].includes(c.kind)))return null
  }
  function clear(x,z,a,b,sight=false) {
    const dx=a-x,dz=b-z
    for(const c of blockers) if(intersects(c,x,z,dx,dz,sight?0:radius,sight))return false
    const distance=Math.hypot(dx,dz)
    const n=Math.ceil(distance/(distance>cell*1.42 ? .008 : .035))
    for(let j=1;j<n;j++) {
      const u=x+dx*j/n,v=z+dz*j/n
      if(plan.distance(u,v)<=(sight?0:radius))return false
      if(plan.wet(u,v)&&!plan.walkable(u,v,0))return false
    }
    return true
  }
  function finish(x,z,dist) {
    let a=tx,b=tz
    if(range) {
      const t=Math.min(1,Math.max(0,range-1e-7)/(dist||1))
      a=tx+(x-tx)*t; b=tz+(z-tz)*t
      if(dist<=range){a=x;b=z}
      if(!free(a,b)||!clear(a,b,tx,tz,true))return null
    }
    return clear(x,z,a,b)?[a,b]:null
  }
  const direct=finish(x0,z0,Math.hypot(tx-x0,tz-z0))
  if(direct)return direct[0]===x0&&direct[1]===z0?[]:[direct]

  // Keep the exact starting position as a lattice point. Bound search by
  // the island, independently of the requested interaction radius.
  const extent=axis=>Math.max(...plan.boundary.map(p=>Math.abs(p[axis])))+1
  const ex=extent('x'),ez=extent('z')
  const ix=Math.ceil((ex+x0)/cell),iz=Math.ceil((ez+z0)/cell)
  const stride=ix+Math.ceil((ex-x0)/cell)+1
  const size=stride*(iz+Math.ceil((ez-z0)/cell)+1),start=iz*stride+ix
  const state=new Uint8Array(size),cost=new Float64Array(size).fill(Infinity)
  const previous=new Int32Array(size), heap=[[0,start]]
  const point=i=>[x0+(i%stride-ix)*cell,z0+(Math.floor(i/stride)-iz)*cell]
  cost[start]=0
  function simplify(index,end) {
    const reverse=[end], route=[]
    for(let i=index;i!==start;i=previous[i]) {
      const p=point(i),last=reverse.at(-1)
      if(p[0]!==last[0]||p[1]!==last[1])reverse.push(p)
    }
    let [x,z]=from
    for(let i=reverse.length-1;i>=0;i--) {
      // Skip straight grid runs in one visibility test; retain individual
      // steps as fallbacks for tight or curved banks.
      let jump=1
      while(i>0) {
        const j=Math.max(0,i-jump)
        if(clear(x,z,...reverse[j])) {i=j;jump*=2}
        else if(jump>1)jump=Math.floor(jump/2)
        else break
      }
      const next=reverse[i]
      x=next[0];z=next[1]
      route.push(next)
    }
    return route
  }
  while(heap.length) {
    const i=pop(heap)
    if(state[i]===2)continue
    state[i]=2
    const [x,z]=point(i),dist=Math.hypot(tx-x,tz-z)
    if(dist<=range+cell*2) {
      const end=finish(x,z,dist)
      if(end)return simplify(i,end)
    }
    for(const [dx,dz] of moves) {
      const j=i+dx+dz*stride
      if(state[j]===2)continue
      const next=cost[i]+(dx&&dz?Math.SQRT2:1)*cell
      if(next>=cost[j]-1e-9)continue
      const [u,v]=point(j)
      if(!state[j])state[j]=free(u,v)?1:2
      if(state[j]===2||!clear(x,z,u,v))continue
      cost[j]=next;previous[j]=i
      const remaining=Math.max(0,Math.hypot(tx-u,tz-v)-range)
      push(heap,[next+remaining*1.32,j])
    }
  }
  return null
}
