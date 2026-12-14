import * as T from 'three'
import { batch } from './batch.js'

const TAU = 2 * Math.PI
const { sin, cos } = Math
const sides = [-1, 1]
const beamWood = 0x704134, oak = 0xa35e39, pine = 0xc9894f, cut = 0xeab879
const iron = 0x474352, steel = 0x726872, brass = 0xe6a648, cord = 0xc39961
const planks = [0x995632, 0xb4693b, 0xc57f47, 0xab6639, 0xb77344]
const stone = [0xb1a1a0, 0xd6bfa4, 0xcdb4a0, 0xb2a6a2, 0xcab7a5]
const cube = new T.BoxGeometry()
const spheres = [new T.IcosahedronGeometry(1), new T.IcosahedronGeometry(1, 1)]
const v = p => new T.Vector3(...p)
const up = new T.Vector3(0, 1, 0)

// Build in local space so sets of pieces can be pitched, tilted or mirrored
// together. batch() bakes all the joinery into a single vertex-coloured mesh.
function workshop(seed) {
  let s = seed >>> 0
  function rand(lo = 0, hi = 1) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return lo + (hi - lo) * s / 4294967296
  }
  const pick = a => a[Math.floor(rand(0, a.length))]
  const root = new T.Group()
  let parent = root
  const materials = new Map()
  function mesh(geometry, c, pos, scale, rot) {
    if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({color:c}))
    const m = new T.Mesh(geometry, materials.get(c))
    if (pos) m.position.set(...pos)
    if (scale) m.scale.set(...scale)
    if (rot) m.rotation.set(...rot)
    parent.add(m)
    return m
  }
  function at(p, rotation, draw, scale = 1) {
    const prev = parent
    parent = new T.Group()
    parent.position.set(...p)
    parent.rotation.set(...rotation)
    parent.scale.setScalar(scale)
    prev.add(parent)
    const group=parent
    draw()
    parent = prev
    return group
  }
  function box(c, p, size, r) { return mesh(cube,c,p,size,r) }
  function ball(c, p, size, smooth = 0, r) { return mesh(spheres[smooth],c,p,size,r) }
  function tube(c, a, b, radius, top = radius, n = 8) {
    const start = v(a), end = v(b), axis = end.clone().sub(start)
    const g = new T.CylinderGeometry(top, radius, axis.length(), n)
    const m = mesh(g,c)
    m.position.lerpVectors(start,end,.5)
    m.quaternion.setFromUnitVectors(up,axis.normalize())
    return m
  }
  function beam(c, a, b, w, d = w) {
    const start = v(a), end = v(b), axis = end.clone().sub(start)
    const m = box(c,null,[w,axis.length(),d])
    m.position.lerpVectors(start,end,.5)
    m.quaternion.setFromUnitVectors(up,axis.normalize())
    return m
  }
  function hoop(c, p, radius, thickness, rot = [Math.PI/2,0,0], n = 14) {
    return mesh(new T.TorusGeometry(radius,thickness,5,n),c,p,null,rot)
  }
  function face(c, ...points) {
    const coords = []
    for (let i=2; i<points.length; i++) coords.push(...points[0], ...points[i-1], ...points[i])
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords,3))
    g.computeVertexNormals()
    return mesh(g,c)
  }
  // The glass or the hot core alone changes brightness with the daylight.
  function glow(m, tint) {
    m.material = new T.MeshLambertMaterial({color:tint, emissive:0xffa443, emissiveIntensity:.9})
    m.material.userData.window = true
    m.material.userData.fixture = true
  }
  return {root, rand, pick, at, box, ball, tube, beam, hoop, face, glow}
}

function sprouts(w, x, z, scale = 1) {
  const {at,tube,rand,pick,ball} = w
  at([x,0,z],[0,rand(0,TAU),0],() => {
    for(let i=0; i<7; i++) {
      const a = i*2.4
      tube(pick([0x79983e,0x529045,0x96ad4d]),[0,0,0],[.13*cos(a),rand(.07,.21),.13*sin(a)],.037,.001,4)
    }
    for (const dx of [-.048,.04]) {
      const y = rand(.15,.23)
      tube(0x5a873c,[0,0,0],[dx,y,0],.011,.008,4)
      ball(pick([0xffc742,0xfff2bc,0xff9761]),[dx,y,0],[.045,.043,.04])
    }
  },scale)
}

// Tapered, individually coloured wooden staves with raised iron bands.
function barrel(w, p, height, radius, open = false) {
  const {at,tube,face,pick,hoop,box} = w
  at(p,[0,0,0],() => {
    const profile = open ? [.8,.9,1] : [.86,1,.86]
    const ring = (i,j) => [radius*profile[j]*sin(i*TAU/12), height*j/2, radius*profile[j]*cos(i*TAU/12)]
    tube(beamWood,[0,0,0],[0,height*(open?.75:.98),0],radius*.77,radius*(open?.92:.85),12)
    for(let i=0; i<12; i++) {
      const c = pick(planks)
      for(let j=0; j<2; j++) face(c,ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1))
    }
    for(const k of [.15,.83]) {
      const r = radius * (open ? .8+.2*k : .86+.28*Math.min(k,1-k))
      tube(iron,[0,height*(k-.045),0],[0,height*(k+.045),0],r+.005,r+.009,12)
    }
    hoop(cut,[0,height,0],radius*profile[2],.011,[Math.PI/2,0,0],12)
    if (!open) for(let i=-2;i<=2;i++) {
      const z = i*radius*.321
      box(pick(planks),[0,height-.006,z],[2*Math.sqrt((radius*.8)**2-z*z),.013,radius*.301])
    }
  })
}

function crate(w, pos, size, yaw = 0) {
  const {at,box,beam,pick,ball} = w
  at(pos,[0,yaw,0], () => {
    const [width,h,d] = size
    box(beamWood,[0,h/2,0],[width-.054,h-.036,d-.054])
    for (const sign of sides) {
      const x=sign*(width-.039)/2, z=sign*(d-.039)/2
      for(let i=0; i<3; i++) {
        const y = (i+.5)*h/3
        box(pick(planks),[0,y,z],[width-.045,h/3-.01,.026])
        box(pick(planks),[x,y,0],[.026,h/3-.01,d-.045])
      }
      for(const f of sides) {
        box(pine,[x,h/2,f*(d-.045)/2],[.062,h,.066])
        ball(steel,[x,h*.85,f*d/2],[.015,.015,.015])
      }
      beam(cut,[-x,.021,sign*d/2],[x,h-.021,sign*d/2],.057,.025)
    }
    for(let i=0; i<4; i++) box(pick(planks),[0,h-.008,(i-1.5)*d*.233],[width-.043,.02,d*.22])
  })
}

function well(w) {
  const {face,box,tube,beam,hoop,pick,rand} = w
  tube(0x2c5263,[0,.06,0],[0,.32,0],.46,.46,16)
  for(let row=0; row<4; row++) {
    const y=row*.137, h=y+.134
    const radius = row===3?.613:row===0?.592:.568
    for(let j=0; j<12; j++) {
      const a=(j+row*.5)*TAU/12+.01, b=a+TAU/12-.019
      const p=(u,t,r)=>[sin(u)*r,t,cos(u)*r]
      const c = row===0 ? pick([0x958887,0x867974,0xaca194]) : pick(stone)
      face(c,p(a,y,radius),p(b,y,radius),p(b,h,radius),p(a,h,radius))
      face(c,p(b,y,.41),p(a,y,.41),p(a,h,.41),p(b,h,.41))
      face(c,p(a,h,radius),p(b,h,radius),p(b,h,.41),p(a,h,.41))
      for(const u of [a,b]) face(c,p(u,y,.41),p(u,y,radius),p(u,h,radius),p(u,h,.41))
    }
  }
  for(const s of sides) {
    const x=s*.588
    box(beamWood,[x,.955,0],[.116,1.91,.138])
    box(oak,[x,.96,.057],[.09,1.65,.032])
    box(iron,[x,.7,0],[.13,.068,.16])
    box(oak,[x,1.52,0],[.125,.091,1.01])
    for(const k of sides) {
      beam(pine,[x,1.22,0],[x,1.505,k*.386],.07)
      beam(beamWood,[x,1.893,0],[x,1.48,k*.56],.083)
    }
    // Overlapping rows of terracotta shingles, with a separate ridge cap.
    for(let row=0;row<4;row++) {
      const z=.084+row*.153
      for(let i=0;i<9;i++) {
        const y=1.945-z*.686+rand(-.008,.008)
        box(pick([0xb24c36,0xcc5c3d,0xcd724a,0xb6563c,0xdd8057]),
          [(i-4)*.181,y,s*z],[.18,.063,.221],[s*.537,0,0])
      }
    }
  }
  for(let i=0;i<8;i++) tube(i%2?0xd16b49:0xe38557,[-.836+.209*i,1.93,0],[-.626+.209*i,1.93,0],.074,.071,8)
  tube(beamWood,[-.71,1.132,0],[.752,1.132,0],.064)
  for(let i=-4;i<=4;i++) hoop(cord,[.023*i,1.132,0],.069,.014,[0,Math.PI/2,0],10)
  box(pine,[.737,1.024,0],[.053,.267,.063])
  tube(iron,[.72,.91,0],[.844,.91,0],.032)
  tube(cord,[0,1.132,.067],[0,.842,.067],.012)
  for (const s of sides) beam(steel,[0,.85,.067],[s*.154,.709,.067],.017)
  barrel(w,[0,.472,.067],.243,.151,true)
  sprouts(w,-.458,.455,.94)
  sprouts(w,.54,.34,.72)
}

function stall(w) {
  const {box,beam,tube,face,ball,pick,rand} = w
  const cloth = pick([0xcf4c43,0x358c85,0x4d769a,0xc05542])
  const cream = 0xffdfae
  for(const s of sides) {
    for(const k of sides) {
      box(beamWood,[s*.917,.78,k*.431],[.095,1.56,.095])
      box(oak,[s*.917,.22,k*.431],[.125,.44,.125])
    }
    beam(pine,[s*.917,1.23,-.42],[s*.917,1.63,-.078],.074)
    box(oak,[s*.917,1.54,-.13],[.07,.83,.074])
    box(beamWood,[s*.917,1.57,0],[.069,.073,1.272])
    box(beamWood,[0,1.53,s*.586],[2.202,.075,.073])
  }
  tube(oak,[-1.18,1.94,-.13],[1.18,1.94,-.13],.04)
  for(let i=0;i<11;i++) {
    const x=(i-5)*.205, c=i%2?cream:cloth
    const chain=[[-.634,1.61],[-.39,1.737],[-.13,1.989],[.08,1.83],[.36,1.698],[.657,1.62]]
    for(let j=1;j<chain.length;j++) {
      const [a,b]=chain[j-1], [d,e]=chain[j]
      face(c,[x-.1026,b,a],[x-.1026,e,d],[x+.1026,e,d],[x+.1026,b,a])
    }
    for(const [y,z] of [[1.62,.657],[1.61,-.634]]) {
      face(c,[x-.1026,y,z],[x-.1026,y-.131,z],[x-.068,y-.185,z],[x,y-.207,z],
        [x+.068,y-.185,z],[x+.1026,y-.131,z],[x+.1026,y,z])
    }
  }
  box(beamWood,[0,.407,0],[1.872,.459,.904])
  for(let i=0;i<12;i++) box(pick(planks),[(i-5.5)*.151,.382,.47],[.145,.5,.056])
  box(pine,[0,.191,.499],[1.913,.065,.038])
  box(pine,[0,.64,0],[2.055,.094,1.14])
  box(beamWood,[0,.7,-.029],[1.9,.06,.972])
  for(const s of sides) box(oak,[0,.783,s*.468],[1.915,.172,.053])
  for(let i=0;i<4;i++) box(pine,[(i-1.5)*.596,.79,0],[.047,.198,.937])
  for(let i=0;i<3;i++) {
    const palette = [[0xb93a36,0xd84629,0xeb6a39],[0x6f973b,0xa6bd45,0x95a837],[0xffaa2e,0xf47522,0xe9791f]][i]
    for(let j=0;j<5;j++) for(let k=0;k<3;k++) {
      const x=(i-1)*.596+(k-1)*.162+rand(-.017,.017), z=(j-2)*.166
      const y=rand(.807,.844)+(k===1?.045:0)
      ball(pick(palette),[x,y,z],[.1,.101,.105])
      if((k+j)%2===0) ball(0x4b762e,[x+.027,y+.089,z],[.048,.022,.031],0,[.2,.4,.48])
    }
  }
  // A pennant and a hanging sign with a painted apple.
  for(const x of [-.145,.145]) tube(cord,[x,.616,.58],[x,.465,.58],.013)
  box(beamWood,[0,.388,.588],[.432,.242,.039])
  ball(0xf77742,[0,.37,.617],[.095,.08,.014],1)
  ball(0xa8c550,[.051,.453,.617],[.067,.032,.015],0,[0,0,.43])
  for (const x of [-.8,.8]) {
    tube(cord,[x,1.577,-.357],[x,1.17,-.357],.012)
    for(let i=0;i<4;i++) ball(0xf5db9e,[x+.03*cos(i*2),1.11+.075*i,-.357+.03*sin(i*2)],[.052,.064,.055])
  }
}

function crates(w) {
  crate(w,[-.308,0,-.079],[.681,.52,.621],-.096)
  crate(w,[-.32,.522,-.072],[.53,.439,.48],.14)
  barrel(w,[.377,0,.073],.709,.307)
  sprouts(w,-.047,.326,.68)
}

function cart(w) {
  const {box,beam,hoop,tube,pick,ball} = w
  tube(iron,[-.525,.326,-.165],[.525,.326,-.165],.042)
  for(const side of sides) {
    const x=side*.437
    hoop(beamWood,[x,.325,-.165],.281,.042,[0,Math.PI/2,0],16)
    hoop(steel,[x,.325,-.165],.313,.015,[0,Math.PI/2,0],16)
    for(let i=0;i<10;i++) {
      const a=i*TAU/10
      beam(pine,[x,.325,-.165],[x,.325+.273*cos(a),-.165+.273*sin(a)],.026)
    }
    tube(oak,[x-.059,.325,-.165],[x+.059,.325,-.165],.078)
    tube(brass,[x,.325,-.165],[x+side*.07,.325,-.165],.04)
    beam(beamWood,[side*.261,.384,-.807],[side*.273,.392,.415],.079)
    beam(oak,[side*.261,.382,.235],[side*.31,.51,.873],.062)
    beam(iron,[side*.305,.493,.779],[side*.31,.512,.885],.067)
    beam(beamWood,[side*.257,.386,.305],[side*.26,.0,.392],.054)
    for(let i=0;i<3;i++) {
      box(pick(planks),[side*.335,.515+.102*i,-.238],[.044,.087,1.159])
      box(pick(planks),[0,.515+.102*i,-.238+side*.557],[.637,.087,.041])
    }
    for(const z of [-.756,.286]) box(beamWood,[side*.356,.613,z],[.055,.441,.061])
  }
  for(let i=0;i<5;i++) box(pick(planks),[(i-2)*.13,.442,-.238],[.127,.049,1.151])
  crate(w,[0,.473,-.53],[.514,.477,.43],.05)
  for(const x of [-.132,.142]) {
    ball(0xc59561,[x,.721,-.008],[.166,.261,.24],1)
    tube(0xe0bb7e,[x,.917,-.008],[x,.999,-.006],.035,.089)
    hoop(beamWood,[x,.937,-.008],.054,.014)
  }
}

function bench(w) {
  const {box,beam,ball,pick} = w
  for(const s of sides) {
    const x=s*.6
    beam(beamWood,[x,0,-.252],[x,.373,-.169],.082)
    beam(beamWood,[x,0,.252],[x,.373,.169],.082)
    box(oak,[x,.346,0],[.104,.094,.525])
    box(iron,[x,.175,0],[.045,.048,.406])
    beam(beamWood,[x,.343,-.18],[x,.923,-.321],.074)
    beam(iron,[x,.419,.163],[x,.608,.205],.043)
    box(pine,[x,.618,-.008],[.098,.051,.476])
    for(let i=0;i<2;i++) ball(steel,[x,.675+.178*i,-.171-.045*i],[.023,.023,.016])
  }
  for(let i=0;i<4;i++) box(pick(planks),[0,.414,(i-1.5)*.129],[1.604,.062,.121])
  for(let i=0;i<2;i++) box(i?pine:oak,[0,.675+.178*i,-.206-.045*i],[1.582,.156,.056],[-.238,0,0])
  box(beamWood,[0,.17,0],[1.247,.064,.061])
  sprouts(w,.737,-.12,1.12)
}

function sign(w) {
  const {box,ball,face,at,tube,pick} = w
  box(beamWood,[0,.674,0],[.132,1.348,.126])
  box(oak,[0,.7,.051],[.093,1.4,.04])
  tube(0x905043,[0,1.34,0],[0,1.447,0],.136,.012,6)
  for(const side of sides) at([0,side===1?1.143:.837,.097],[0,0,side*.056],() => {
    const c=pick([0x338780,0xba5141,0xca8648,0x588b75])
    box(c,[0,0,0],[.827,.255,.084])
    for(const z of [-.042,.042]) face(c,[side*.411,-.127,z],[side*.566,0,z],[side*.411,.127,z])
    for(const k of sides) face(c,[side*.411,k*.127,.042],[side*.566,0,.042],[side*.566,0,-.042],[side*.411,k*.127,-.042])
    ball(iron,[0,0,.041],[.025,.025,.015])
    const paint=0xffe3ad
    box(paint,[side*.269,0,.045],[.217,.032,.009])
    face(paint,[side*.425,0,.052],[side*.313,.071,.052],[side*.313,-.071,.052])
    if(side===1) {
      face(paint,[-.315,-.075,.046],[-.232,.088,.046],[-.148,-.075,.046])
      face(paint,[-.21,-.075,.047],[-.157,.023,.047],[-.093,-.075,.047])
    } else {
      box(paint,[.203,-.033,.046],[.13,.094,.01])
      face(paint,[.095,0,.053],[.203,.094,.053],[.31,0,.053])
      box(beamWood,[.203,-.057,.053],[.043,.048,.008])
    }
  })
  for(const s of sides) ball(pick(stone),[s*.104,.07,.04],[.119,.111,.154])
  sprouts(w,-.152,.094,.78)
}

function lantern(w) {
  const {box,tube,hoop,ball,glow} = w
  const x=-.154, z=.239, patina=0x396461
  box(beamWood,[x,.807,0],[.109,1.601,.106])
  box(oak,[x,.782,.048],[.082,1.532,.019])
  box(iron,[x,.102,0],[.174,.199,.174])
  for(const y of [.245,1.38,1.506]) box(patina,[x,y,0],[.134,.068,.134])
  tube(brass,[x,1.565,0],[x,1.684,0],.098,.0,6)
  const crook=[[x,1.37,0],[x,1.57,0],[-.089,1.645,.063],[.027,1.677,.13],[.143,1.631,.196],[.185,1.572,z],[.185,1.481,z]]
  for(let i=1;i<crook.length;i++) tube(iron,crook[i-1],crook[i],.029,.029,7)
  tube(patina,[x,1.285,0],[.015,1.662,.123],.018)
  hoop(brass,[.185,1.477,z],.046,.015,[0,0,0],10)
  const p=y=>[.185,y,z]
  tube(patina,p(1.306),p(1.442),.225,.041,6)
  tube(brass,p(1.294),p(1.318),.218,.214,6)
  glow(tube(0xffdf68,p(.985),p(1.296),.128,.168,6),0xffdf75)
  for(let i=0;i<6;i++) {
    const a=i*TAU/6
    tube(iron,[.185+.132*sin(a),.98,z+.132*cos(a)],[.185+.172*sin(a),1.3,z+.172*cos(a)],.014,.017,5)
  }
  tube(patina,p(.923),p(.997),.056,.18,6)
  ball(brass,p(.909),[.046,.044,.046])
  sprouts(w,x,-.064,.73)
}

function hay(w) {
  const {at,rand,pick,tube,hoop,beam} = w
  const straw = [0xe2a544,0xe6b354,0xf3c263,0xc68435,0xdb9932,0xf5ce77]
  function sheaf(x,z,scale,tilt) {
    at([x,0,z],[0,0,tilt],() => {
      tube(0xbd7b2f,[0,.034,0],[0,.796,0],.405,.158,12)
      tube(0xd99634,[0,.785,0],[0,1.317,0],.157,.046,10)
      for(let i=0;i<29;i++) {
        const t=TAU*i/29, r=rand(.385,.471), y=rand(1.213,1.478)
        const base=[r*sin(t),.052,r*cos(t)], waist=[.165*sin(t),.82,.165*cos(t)]
        const tip=[.126*sin(t)-.061,y,.108*cos(t)]
        const c=pick(straw)
        tube(c,base,waist,.065,.028,4)
        tube(c,waist,tip,.032,.011,4)
        if (i%2===0) tube(0xffce6a,tip,[tip[0]-.032,y+.081,tip[2]],.023,.002,5)
      }
      for(const y of [.751,.803,.847]) hoop(beamWood,[0,y,0],y>.8?.197:.214,.021)
      for(let i=0;i<18;i++) {
        const t=rand(0,TAU)
        beam(pick(straw),[.36*cos(t),.014,.36*sin(t)],[.57*cos(t+.12),.019,.57*sin(t+.12)],.014)
      }
    },scale)
  }
  sheaf(-.276,-.093,.94,-.061)
  sheaf(.409,.029,.715,.066)
  sheaf(-.04,.334,.495,-.044)
}

function sheep(w) {
  const {ball,tube,rand,at,hoop,pick} = w
  const wool = [0xf4e4c2,0xfff1d2,0xfff8db,0xf8e5c8]
  const face = 0x59464b
  for(const x of [-.129,.129]) for(const z of [-.24,.116]) {
    tube(face,[x,.041,z],[x,.258,z],.046,.064,6)
    tube(0x302a37,[x,0,z],[x,.069,z],.052,.047,6)
  }
  ball(0xecd6bd,[0,.368,-.069],[.255,.236,.354],1)
  for(let i=0;i<4;i++) {
    for(let j=0;j<7;j++) {
      const a=j*TAU/7+i*.39, r=rand(.128,.155)
      ball(pick(wool),[.142*sin(a),.384+.118*cos(a),-.284+i*.146],[r,r,r])
    }
  }
  ball(0xfff5d9,[0,.41,-.428],[.093,.099,.094],1)
  ball(0xc04431,[0,.376,.211],[.21,.171,.109],1)
  tube(brass,[0,.174,.292],[0,.247,.292],.068,.029,8)
  hoop(cut,[0,.177,.292],.059,.01)
  at([0,.482,.294],[.04,rand(-.24,.24),-.066],() => {
    ball(face,[0,0,0],[.191,.192,.164],1)
    for (const s of sides) {
      ball(face,[s*.178,.065,-.018],[.108,.049,.064],1,[0,0,-s*.324])
      ball(0xda8680,[s*.208,.065,.018],[.065,.026,.03],0,[0,0,-s*.324])
      ball(0x231e2a,[s*.081,.005,.146],[.034,.042,.025],1)
      ball(0xfff5df,[s*.081-.009,.021,.168],[.011,.012,.009])
      ball(0xde8d82,[s*.116,-.052,.117],[.035,.017,.019])
    }
    ball(0x96706a,[0,-.072,.13],[.086,.055,.057],1)
    ball(0x322533,[0,-.056,.182],[.031,.018,.013])
    for (let i=-1;i<=1;i++) ball(pick(wool),[.092*i,.138-.035*i*i,.057],[.089,.082,.082],1)
  })
}

function boat(w) {
  const {face,beam,box,tube,hoop,pick} = w
  const rib=(i,j,side) => {
    const t=(i-5)/5, bulge=1-t*t
    return [side*(.013+(.224+.066*j)*bulge), .017+.076*j+t*t*(.08+.018*j), (.9+.05*j)*t]
  }
  for(let i=0;i<10;i++) {
    for(const s of sides) {
      for(let j=0;j<3;j++) {
        const a=rib(i,j,s), b=rib(i+1,j,s), c=rib(i+1,j+1,s), d=rib(i,j+1,s)
        face([beamWood,oak,0x3a7875][j],a,b,c,d)
        beam(j===2?cut:beamWood,d,c,j===2?.041:.015)
      }
    }
    face(pick(planks),rib(i,0,-1),rib(i+1,0,-1),rib(i+1,0,1),rib(i,0,1))
  }
  for(const s of sides) {
    beam(beamWood,[0,.089,s*.882],[0,.429,s*1.062],.076)
    box(pine,[0,.205,s*.375],[.605,.048,.184])
    box(beamWood,[0,.163,s*.375],[.532,.041,.118])
  }
  // Two crossed oars and a coil of mooring line.
  for(const s of sides) {
    const base=[s*.245,.302,.603], end=[-s*.208,.331,-.473]
    tube(cut,base,end,.022)
    beam(pine,end,[-s*.313,.346,-.728],.098,.033)
  }
  for(let i=0;i<3;i++) hoop(cord,[.036,.122+.024*i,.683],.096-i*.009,.018)
  tube(cord,[.046,.141,.729],[0,.388,1.036],.015)
}

function tent(w) {
  const {face,box,tube,beam,ball,pick} = w
  const c=pick([0x548e85,0x687e9b,0xbe6349,0xc38748])
  const trim=0xffd591
  box(beamWood,[0,.014,0],[1.89,.03,1.594])
  face(c,[-.961,0,-.813],[.961,0,-.813],[0,1.407,-.813])
  face(0x473543,[-.898,0,.221],[.898,0,.221],[0,1.318,.221])
  for(const s of sides) {
    for(const z of [-.884,.884]) {
      tube(oak,[s*.944,.011,z],[-s*.098,1.563,z],.041,.032)
      if(s===1) for(let i=0;i<3;i++) tube(cord,[-.052,1.386+.031*i,z],[.051,1.397+.031*i,z],.017)
    }
    const line = (t,z)=>[s*(.976*t-.067*sin(Math.PI*t)),1.43-1.395*t,z]
    for(let k=0;k<3;k++) {
      const a=k/3,b=(k+1)/3
      face(c,line(a,-.843),line(a,.843),line(b,.843),line(b,-.843))
      for(const z of [-.854,.854]) beam(trim,line(a,z),line(b,z),.036)
    }
    face(trim,[0,1.411,.834],[s*.965,.029,.834],[s*.477,.03,.834],[s*.401,.485,.834])
    face(c,[0,1.401,.848],[s*.908,.078,.848],[s*.524,.051,.848],[s*.424,.481,.848])
    beam(trim,[s*.351,.45,.859],[s*.677,.366,.859],.051)
    for(const z of [-.67,.67]) {
      const peg=[s*1.098,.094,z*1.197]
      tube(cord,line(.441,z),peg,.013)
      tube(beamWood,[s*1.068,0,z*1.197],[s*1.122,.154,z*1.197],.027)
    }
  }
  tube(trim,[0,1.425,-.956],[0,1.425,.952],.041)
  box(0xb7503e,[0,.046,.592],[.782,.041,.583])
  for(const x of [-.245,.245]) box(trim,[x,.069,.656],[.038,.009,.432])
  ball(0xeab86e,[-.168,.127,.425],[.192,.098,.147],1)
  sprouts(w,.878,.848,.778)
}

function campfire(w) {
  const {rand,pick,tube,ball,face,glow,at} = w
  tube(0x59403c,[0,.01,0],[0,.027,0],.427,.399,12)
  for(let i=0;i<11;i++) {
    const a=TAU*i/11
    ball(pick([0xb39b84,0x887c79,0x9a9188,0xa6765b]),[.413*cos(a),.068,.413*sin(a)],
      [.13,rand(.092,.142),.137],0,[0,-a,.193])
  }
  for(let i=0;i<7;i++) {
    const a=TAU*i/7
    const p=[.361*cos(a),.082,.361*sin(a)]
    tube(i%2?beamWood:0x633727,p,[-.084*cos(a),.221,-.084*sin(a)],.069,.053,6)
    tube(pine,p,[.377*cos(a),.078,.377*sin(a)],.055,.052,6)
  }
  // Batch the flame, luminous core and sparks separately from the fire pit.
  // This pivot stays at the top of the logs as the flame changes height.
  const flames=at([0,.138,0],[0,0,0],()=>{
    for(let i=0;i<6;i++) {
      const a=i*2.4, x=.147*cos(a), z=.147*sin(a)
      const tip=[x*.656+.061,rand(.305,.56),z*.692]
      for(let j=0;j<5;j++) {
        const p=t=>[x+.106*cos(t*TAU/5),0,z+.106*sin(t*TAU/5)]
        face(j%2?0xf8702b:0xfb9128,p(j),p(j+1),tip)
      }
    }
    glow(tube(0xffe76b,[0,.012,0],[.022,.593,-.032],.206,.003,7),0xffeb78)
    for(let i=0;i<8;i++) ball(0xffc043,[rand(-.18,.219),rand(.374,.712),rand(-.142,.171)],[.018,.036,.019])
  })
  flames.name='flames'
  flames.userData.flames=true
}

const builders = { well, stall, cart, lantern, bench, sign, crates, hay, sheep, boat, tent, campfire }

export function createProp(type, seed = 1) {
  if(!Object.hasOwn(builders,type)) throw new RangeError('Unknown prop ' + type)
  const w=workshop(seed)
  w.root.name = type
  builders[type](w)
  return batch(w.root)
}
