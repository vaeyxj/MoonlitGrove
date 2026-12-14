import * as THREE from 'three'
import { Workshop } from './building-forms.js'

const limestone = [0xbdb7a9, 0xc7bfb1, 0xaca6a1, 0xb9b4b4, 0xc6c0b7, 0xcac2af, 0xb1b0ac]
const fieldstone = [0x8f9090, 0x9e9c9b, 0x969289, 0xafaaa0, 0xa39f8c, 0x9f9993]
const oak = [0xa3643c, 0xc4824b, 0xb67247, 0xa86e42, 0xb77e4c]
const leaves = [0x547940, 0x7c9d43, 0x9bb757, 0x538050, 0x488054, 0x92a347]
const iron = 0x52474a, brass = 0xe6ad55, mortar = 0x807878
const defaults = { wall: [1.85,.52], fence: [.86,.15], bridge: [.38,1.65], ruin: [2.4,.66] }

// All features, including the cutouts, use a local horizontal datum. Applying
// the shear once here keeps joints aligned even when the two banks differ.
class Span extends Workshop {
  constructor(seed, length, rise) {
    super(seed, new THREE.Group())
    this.slope = rise / length
  }
  world([x,y,z]) { return [x, y + this.slope * x, z] }

  // An inset rim catches the light along each stone or board. The XY outline
  // can be a rectangle, a wedge between two arch radii, or a sloping plank.
  cut(points, z, d, color, bevel = .013) {
    if (!bevel) return this.panel(points, z-d/2, d, color)
    const n = points.length
    const lip = points.map(([x,y],i) => {
      let u=x, v=y
      for (const j of [(i+n-1)%n,(i+1)%n]) {
        const dx=points[j][0]-x, dy=points[j][1]-y
        const f=Math.min(.22,bevel/Math.hypot(dx,dy))
        u+=dx*f; v+=dy*f
      }
      return [u,v]
    })
    const layers = [ [lip, d/2], [points, d/2-bevel], [points,-d/2+bevel], [lip,-d/2] ]
      .map(([path,dz]) => path.map(([x,y]) => [x,y,z+dz]))
    this.face(color,layers[0])
    this.face(color,[...layers[3]].reverse())
    for (let i=0;i<n;i++) {
      const j=(i+1)%n
      for (let k=0;k<3;k++) {
        const a=layers[k], b=layers[k+1]
        this.face(color,[a[i],b[i],b[j],a[j]])
      }
    }
  }
  block(a,b,y0,y1,z,d,c,bevel=.014) {
    if (b-a<.003 || y1-y0<.003) return
    this.cut([[a,y0],[b,y0],[b,y1],[a,y1]],z,d,c,Math.min(bevel,d*.28))
  }
  course(a,b,y0,y1,d,size,palette=limestone) {
    const count=Math.max(1,Math.round((b-a)/size)), step=(b-a)/count
    let x=a
    for (let i=1;i<=count;i++) {
      const end=i===count ? b : a+(i+this.rand(-.22,.22))*step
      this.block(x+.004,end-.004,y0,y1,0,d+this.rand(-.008,.024),this.pick(palette))
      x=end
    }
  }
  vine(x,y,z,drop,side) {
    const count=Math.max(3,Math.ceil(drop/.077)), start=x
    const phase=this.rand(0,6.28)
    for (let i=0;i<count;i++) {
      const f=i/count, dir=i%2===0?1:-1
      const nx=start+Math.sin(i*.85+phase)*.043, ny=y-drop/count
      this.beam([x,y,z],[nx,ny,z],.013,0x47613b)
      const s=this.rand(.078,.15)*(1-f*.53)
      this.gem(nx+dir*s*.37,ny-s*.26,z+side*.009,s*.45,s*.62,s*.23,this.pick(leaves),-dir*s*.37)
      if (this.rand()<.14) this.gem(nx,ny,z+side*.035,.022,.027,.024,0xf2bd4d)
      x=nx; y=ny
    }
  }
  lichen(x,y,z,r) {
    for (let i=0;i<6;i++) {
      this.gem(x+this.rand(-r,r),y,z+this.rand(-.07,.07),r*this.rand(.35,.68),
        this.rand(.036,.084),r*.55,this.pick(leaves))
    }
  }
}

// Keep each requested road clear. Very short fragments between adjoining
// openings are combined, as they would leave nowhere to support an arch.
function crossings(openings,half) {
  const slots=[]
  for (const {at,width} of [...openings].sort((a,b)=>(a.at-a.width*.5)-(b.at-b.width*.5))) {
    const left=Math.max(-half,at-width/2), right=Math.min(half,at+width/2)
    if (right<=left) continue
    const last=slots.at(-1)
    if (last && left<last.r+.24) {
      last.l=Math.min(last.l,left)
      last.r=Math.max(last.r,right)
    } else slots.push({l:left,r:right})
  }
  return slots
}

// A ring of independent voussoirs. Spandrels, when present, fill the curved
// shoulders only. No solid wall or collision stand-in crosses the passage.
function arch(m,x,spring,r,dy,band,d,ceiling=0) {
  const count=2*Math.max(3,Math.round((r+dy)*3))+1, mid=(count-1)/2
  const point=(t,b)=>[x-(r+b)*Math.cos(t),spring+(dy+b)*Math.sin(t)]
  for (let i=0;i<count;i++) {
    const a=Math.PI*i/count,b=Math.PI*(i+1)/count
    if (ceiling) {
      const p=point(a,band-.01),q=point(b,band-.01)
      const l=i===0 ? x-r-band : p[0], u=i===count-1 ? x+r+band : q[0]
      m.panel([[l,p[1]],[u,q[1]],[u,ceiling],[l,ceiling]],-d/2,d,m.pick(limestone))
    }
    const key=i===mid, extra=key?.043:m.rand(-.008,.011)
    const thickness=d+.096+extra
    const edge=band+extra
    m.cut([point(a,0),point(b,0),point(b,edge),point(a,edge)],0,thickness,
      key?0xe2cca6:m.pick(ceiling?limestone:fieldstone),.016)
    if (key) {
      const y=spring+dy+band*.51
      for (const side of [-1,1]) {
        m.gem(x,y,side*thickness*.5,band*.29,band*.39,.035,0x856344)
        m.gem(x,y,side*(thickness*.5+.018),band*.21,band*.29,.035,brass)
      }
    }
  }
}

function wall(m,half,h,d,slots) {
  function solid(a,b) {
    const w=b-a
    if (w<.025) return
    m.box((a+b)/2,(h-.13)/2,0,w,h+.13,d*.78,mortar)
    m.course(a,b,-.18,.18,d+.095,.65,fieldstone)
    const n=Math.max(3,Math.round((h-.18)/.285))
    for (let i=0;i<n;i++) {
      const y=.18+(h-.18)*i/n
      m.course(a,b,y+.004,y+(h-.18)/n-.004,d,i%2?.62:.49,i===0?fieldstone:limestone)
    }
    // Raised buttresses interrupt the long horizontal courses.
    if (w>1.48) {
      const posts=Math.ceil(w/3.85)
      for (let i=0;i<posts;i++) {
        const x=a+w*(i+.5)/posts
        m.block(x-.234,x+.234,-.16,.27,0,d+.27,0x9a928c)
        for(let j=0;j<4;j++) {
          const y=.27+(h-.27)*j/4
          m.block(x-.17,x+.17,y,y+(h-.27)/4,0,d+.16,m.pick(limestone))
        }
        for(const side of [-1,1])m.vine(x,h+.06,(d*.5+.085)*side,m.rand(.39,.94),side)
      }
    }
  }
  function battlements(a,b) {
    if (b-a<.03) return
    m.course(a,b,h,h+.12,d+.16,.78)
    const n=Math.max(1,Math.round((b-a)/.97)), pitch=(b-a)/n
    for (let i=0;i<n;i++) {
      const x=a+pitch*(i+.5),r=pitch*.28
      m.block(x-r,x+r,h+.116,h+.412,0,d+.032,m.pick(limestone),.023)
      m.block(x-r-.024,x+r+.024,h+.409,h+.477,0,d+.084,0xd7cdb6)
      if (m.rand()<.39 && r>.18) m.lichen(x,h+.471,0,.15)
    }
  }
  let a=-half, capStart=a
  slots.forEach(({l,r},i)=>{
    const gapL=l-(slots[i-1]?.r??-half),gapR=(slots[i+1]?.l??half)-r
    const band=Math.min(.24,(r-l)*.24,h*.13,gapL*(i ? .47 : .96),gapR*(i+1<slots.length ? .47 : .96))
    if (band<.083) {
      solid(a,l); battlements(capStart,l)
      capStart=a=r
      return
    }
    const spring=Math.min(h-band-.15,Math.max(1.15,h*.59))
    solid(a,l-band)
    for (const x of [l-band*.5,r+band*.5]) {
      const n=Math.ceil(spring/.29)
      for(let j=0;j<n;j++) {
        m.block(x-band*.5,x+band*.5,j===0?-.17:spring*j/n,spring*(j+1)/n,0,d+.112,m.pick(limestone))
      }
      m.block(x-band*.5,x+band*.5,spring-.096,spring,0,d+.2,0xd1c5ae)
    }
    arch(m,(l+r)*.5,spring,(r-l)*.5,h-spring-band-.064,band,d,h)
    a=r+band
  })
  solid(a,half);battlements(capStart,half)
}

function fence(m,half,h,d,slots) {
  let a=-half
  for (const {l:b,r} of [...slots,{l:half}]) {
    const w=b-a
    if (w>.06) {
      const post=Math.min(.26,d,w*.8)
      const count=w<post*2 ? 0 : Math.max(1,Math.round(w/1.27))
      const dz=Math.min(.08,d*.31)
      const levels=[.32*h,.72*h]
      for(let i=0;i<=count;i++) {
        const x=count ? a+post/2+i*(w-post)/count : (a+b)/2
        const tip=h*m.rand(.97,1.06)
        m.block(x-post/2,x+post/2,-.16,tip-.07,0,d,m.pick(oak))
        m.cut([[x-post/2,tip-.08],[x+post/2,tip-.08],[x+post*.18,tip],[x-post*.31,tip]],
          0,d,0xd39658,.008)
        m.block(x-post*.5,x+post*.5,tip-.126,tip-.083,0,d+.014,iron,.003)
        for(const side of [-1,1]) {
          const z=side*(d*.5+.005)
          for(const y of levels)m.gem(x,y,z,.026,.026,.014,brass)
          if(m.rand()<.28) m.vine(x,tip*.79,z,h*.55,side)
        }
        if (!i) continue
        const last=x-(w-post)/count, left=last+post*.43, right=x-post*.43
        const t=Math.min(.124,h*.154)
        for (const y of levels) {
          m.block(left,right,y-t*.5,y+t*.5,0,dz*2,m.pick(oak),.009)
          for (const side of [-1,1]) {
            const z=side*(dz+.001)
            const start=left+m.rand(.03,.22)*(right-left), end=right-.12*(right-left)
            m.face(0x8e512f,[[start,y,z],[(start+end)/2,y+.015,z],[end,y-.013,z]])
          }
        }
        if (i%3===1) m.beam([left,levels[0],-dz*.5],[right,levels[1],-dz*.5],t*.74,0x915636,dz*.71)
      }
    }
    a=r
  }
}

function bridge(m,half,h,d) {
  const deck=x=>.075+h*(1-(x/half)**2)
  const foot=Math.min(.36,half*.24), rim=Math.min(.165,.073+h*.195)
  const count=Math.max(5,Math.round(half*2/.242))
  const railX=half-Math.max(.127,foot*.43), railCount=Math.max(2,Math.ceil(railX*2/1.14))
  for (let i=0;i<count;i++) {
    const x=-half+2*half*i/count, x1=-half+2*half*(i+1)/count
    const y=deck(x),y1=deck(x1)
    const a=x+.004,b=x1-.004
    m.cut([[a,deck(a)-.081],[b,deck(b)-.081],[b,deck(b)],[a,deck(a)]],0,d,m.pick(oak),.009)
    m.panel([[x,y-.077],[x1,y1-.077],[x1,y1-.012],[x,y-.012]],-.489*d,.978*d,0x664331)
    // Grain and studs follow each transverse plank across the deck.
    const u=m.rand(.19,.6)*(b-a)+a, v=u+.017
    m.face(0x8c5738,[[u,deck(u)+.002,-d*.34],[u,deck(u)+.002,d*.32],[v,deck(v)+.002,d*.04]])
    for(const side of [-1,1]) m.gem((x+x1)*.5,(y+y1)*.5,side*(d*.5-.214),.017,.009,.017,iron)
  }
  const blocks=2*Math.ceil(half/.4)+1
  for (let i=0;i<blocks;i++) {
    const a=-half+2*half*i/blocks,b=-half+2*half*(i+1)/blocks
    const y=deck(a)-.081, y1=deck(b)-.081
    const key=i===(blocks-1)/2
    m.cut([[a,y-rim],[b,y1-rim],[b,y1],[a,y]],0,d-.06+(key?.042:0),key?0xe2c59a:m.pick(fieldstone))
  }
  for (const side of [-1,1]) {
    const z=side*(d/2-.097)
    const end=side*(half-foot*.5)
    m.block(end-foot*.5,end+foot*.5,-.31,deck(end)-.1,0,d+.045,0x968e87)
    for (let i=0;i<=railCount;i++) {
      const x=railX*(2*i/railCount-1), y=deck(x)
      if (i===0 || i===railCount) {
        m.block(x-.105,x+.105,y-.18,y+.585,z,.239,m.pick(limestone))
        m.block(x-.127,x+.127,y+.575,y+.69,z,.268,0xd6c7a6,.024)
        m.gem(x,y+.686,z,.071,.091,.071,brass)
        if(m.rand()<.63) m.vine(x,y+.54,z+side*.12,.45,side)
      } else {
        m.block(x-.059,x+.059,y-.095,y+.615,z,.115,0x855031)
        m.block(x-.065,x+.065,y+.515,y+.558,z,.135,iron,.004)
      }
      if (i===railCount) continue
      // Extra subdivisions keep railings concentric with short, steep spans.
      for (const [level,t,c] of [[.276,.056,0x9c5e3c],[.572,.092,0xca8448]]) {
        for(let j=0;j<3;j++) {
          const a=x+j*2*railX/(3*railCount), b=x+(j+1)*2*railX/(3*railCount)
          const ya=deck(a)+level,yb=deck(b)+level
          m.cut([[a,ya],[b,yb],[b,yb+t],[a,ya+t]],z,t*1.3,c,0)
        }
      }
    }
  }
}

function ruin(m,half,h,d) {
  // The two flanks end at 42% of each half-span, in agreement with plan.js.
  const radius=half*.42, w=Math.min(.68,half-radius), band=Math.min(.34,w*.63,h*.16)
  const spring=h-Math.min(radius*1.09,h*.37)-band
  const tallSide=m.rand()<.5 ? 1 : -1
  for(const sign of [-1,1]) {
    const x=sign*(radius+w/2)
    const extension=half-radius-w
    if(extension>.048) {
      const count=Math.max(1,Math.round(extension/.52))
      for(let i=0;i<count;i++) {
        const width=extension/count, cx=sign*(radius+w+(i+.5)*width)
        const top=spring*(sign===tallSide ? .93 : .67)*(1-i/count*.81)*m.rand(.7,1.07)
        const rows=Math.max(1,Math.round(top/.29))
        for(let j=0;j<rows;j++) {
          const a=cx-width*.5+.005, b=cx+width*.5-.005
          const bottom=j===0 ? -.19 : j*top/rows, y=(j+1)*top/rows
          const chip=j===rows-1 ? Math.min(.12,width*.35) : 0
          m.cut([[a,bottom],[b,bottom],[b-chip*.4,y-chip*.56],[a+chip,y]],0,
            d*m.rand(.81,.91),m.pick(fieldstone),.021)
        }
        if(width>.3) m.lichen(cx,top-.026,0,.138)
      }
    }
    m.block(x-w*.5,x+w*.5,-.22,.175,0,d+.203,0x898784)
    m.block(x-w*.47,x+w*.47,.168,.263,0,d+.116,m.pick(fieldstone))
    const n=Math.max(1,Math.ceil((spring-.36)/.305))
    const step=(spring-.36)/n
    for(let j=0;j<n;j++) {
      const a=x-w*.41, b=x+w*.41, y=.261+step*j
      const offset=m.rand(-.035,.035)
      m.cut([[a,y],[b,y],[b+offset,y+step],[a+offset,y+step]],0,d+m.rand(-.015,.033),m.pick(fieldstone),.027)
    }
    m.block(x-w*.5,x+w*.5,spring-.11,spring,0,d+.156,0xb3af9e,.022)
    for (const side of [-1,1]) {
      const z=side*(d/2+.033)
      m.vine(x+m.rand(-.09,.09),spring,z,m.rand(.56,.95)*spring,side)
      m.lichen(x,spring,z,.16)
      for(let k=0;k<6;k++) {
        const r=m.rand(.065,.168),u=sign*THREE.MathUtils.clamp(sign*x+m.rand(-.4,.4),radius+r,half-r)
        m.gem(u,.006,z+side*m.rand(.03,.32),r,m.rand(.074,.19),r*.92,
          k%3 ? m.pick(fieldstone) : m.pick(leaves),r*.32)
      }
    }
  }
  const apex=h-spring-band
  arch(m,0,spring,radius,apex,band,d)
  for(let j=-1;j<=1;j++) {
    const px=j*(radius+band)*.33, py=spring+(apex+band)*Math.sqrt(1-(j*.33)**2)
    m.lichen(px,py-.007,m.rand(-.22,.22)*d,.16)
    m.block(px-.111,px+.111,py-.071,py+m.rand(.04,.17),0,d*.64,m.pick(fieldstone),.031)
    const side=j===1?-1:1
    m.vine(px,py-.03,side*(d/2+.068),m.rand(.29,.68),side)
  }
}

export function createSpan(type,length,options={},seed=1) {
  const {height=defaults[type][0],width=defaults[type][1],openings=[],rise=0}=options
  const m=new Span(seed,length,rise), half=length/2
  m.root.name=type
  const build={wall,fence,bridge,ruin}[type]
  build(m,half,height,width,crossings(openings,half))
  return m.finish()
}
