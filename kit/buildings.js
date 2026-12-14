import * as THREE from 'three'
import { Workshop, TAU, polar, tint } from './building-forms.js'
import { roofs, gable, spire, chimney, pennant } from './building-roofs.js'
import {
  timber, oak, dark, metal, gold, sill, stucco, fieldstone, around, stoneWall,
  planter, ivy, cottageWindow, rose, slit, door, lantern, banner,
} from './building-details.js'

const storey = 1.55
const sides = [-1, 1]
const defaults = {
  cottage: [3.35, 2.6, 1, 'clay'], inn: [4.2, 3, 2, 'moss'],
  tower: [2.6, 2.6, 3, 'slate'], keep: [4.2, 3.5, 3, 'clay'], mill: [3, 3, 2, 'plum'],
}

// Half-timbered gable. It follows the swept pitch instead of peeking through
// the shingles halfway up the rake.
function pediment(b, y, w, height, run) {
  const half = w / 2
  const pitch = x => {
    const t = 1 - Math.abs(x) / run
    return height * t * (.7 + .3 * t)
  }
  b.at(0, y, 0, 0, () => {
    for (const side of sides) {
      for (let i = 0; i < 4; i++) {
        const a = side * half * i / 4, c = side * half * (i + 1) / 4
        b.panel([[a, -.037], [c, -.037], [c, pitch(c)], [a, pitch(a)]], -.103, .12, stucco)
      }
      for (const t of [.39, .76]) {
        const x = side * t * half, h = pitch(x)
        b.box(x, h / 2, .055, .079, h, .077, timber)
      }
      b.beam([side * half * .38, 0, .048], [side * half * .77, pitch(half * .77), .048], .074, timber)
    }
    b.box(0, .004, .061, w + .12, .129, .122, timber)
    b.box(0, height * .5, .042, .089, height, .079, timber)
    rose(b, height * .408, Math.min(.26, w * .092, height * .162))
  })
}

function framedWall(b, span, level, entrance, roof, inn) {
  const y = level * storey, mid = y + storey / 2
  b.box(0, y + .034, .035, span + .1, .128, .137, timber)
  b.box(0, y + storey - .054, .03, span + .107, .123, .149, timber)
  for (const side of sides) {
    const x = (span / 2 - .049) * side
    b.box(x, mid, .025, .137, storey, .13, timber)
    if (span > 2.2) b.beam([x, mid + .166, .051], [x - side * .36, y + 1.45, .051], .084, timber)
  }
  if (entrance) {
    door(b, .681, false, inn)
    if (!inn) lantern(b, -.59, 1.077)
    const free = span / 2 - (inn ? 1.02 : .68)
    if (free > .62) {
      for (const sign of sides) {
        const x = sign * (span / 2 - free * .5 - .031)
        cottageWindow(b, x, .84, Math.min(.51, free * .49), roof, sign > 0, free > 1.03)
      }
    }
    return
  }
  const count = Math.max(1, Math.floor(span / 1.27))
  const step = span / count
  for (let i = 0; i < count; i++) {
    const x = (i + .5 - count / 2) * step
    if (i) b.box(x - step / 2, mid, .038, .094, storey, .114, timber)
    cottageWindow(b, x, mid + .04, Math.min(.554, step * .365), roof, b.rand() > .48)
    if (level) for (const sign of sides) {
      b.beam([x, y + .069, .049], [x + sign * step * .351, y + .411, .049], .065, timber, .084)
    }
  }
}

function signboard(b, x) {
  b.at(x, 1.52, .342, 0, () => {
    b.box(0, 0, .359, .068, .076, .72, dark)
    b.beam([0, -.255, 0], [0, 0, .38], .055, timber)
    for (const sign of sides) b.box(.134 * sign, -.091, .612, .028, .196, .035, metal)
    b.box(0, -.041, .612, .385, .037, .056, metal)
    const board = (w, h) => [[-w, 0], [w, 0], [w, -h], [0, -h - .087], [-w, -h]]
    b.at(0, -.17, .564, 0, () => {
      b.panel(board(.238, .352), 0, .093, oak)
      b.at(0, -.026, 0, 0, () => b.panel(board(.201, .296), .094, .019, 0x31665d))
      // Foaming tankard in gilded relief.
      b.box(-.023, -.19, .129, .152, .187, .032, gold)
      b.box(-.023, -.095, .138, .17, .048, .04, 0xffedba)
      for (const s of sides) b.box(.086, -.187 + s * .05, .134, .082, .023, .027, gold)
      b.box(.123, -.181, .134, .022, .114, .027, gold)
    })
  })
}

function lodge(b, w, d, floors, roof, inn) {
  const y = floors * storey
  const ledge = inn && floors > 1 ? .21 : 0
  const W = w + ledge, D = d + ledge
  stoneWall(b, w + .063, d + .063, -.35, .66)
  for (let level = 0; level < floors; level++) {
    const sw = level ? W : w, sd = level ? D : d
    const h = level * storey
    b.box(0, h + .775, 0, sw, storey, sd, level ? stucco : 0xe7c99b)
    around(b, sw, sd, (span, i) => {
      if (inn && !i && level) {
        const bay = Math.min(2.13, span * .62)
        b.box(0, h + .775, .221, bay, storey, .462, stucco)
        b.at(0, 0, .452, 0, () => framedWall(b, bay, level, false, roof, true))
        const free = (span - bay) * .5
        for (const s of sides) {
          b.box(s * (span / 2 - .042), h + .775, .016, .144, storey, .154, timber)
          if (free > .73) cottageWindow(b, s * (bay + free) / 2, h + .831, .42, roof, false, free > 1.15)
        }
        b.box(0, h, .197, bay + .148, .14, .739, timber)
        b.box(0, h, .03, span, .145, .17, timber)
      } else framedWall(b, span, level, i === 0 && level === 0, roof, inn)
    })
  }
  const run = (inn ? D : W) / 2 + .242
  const height = Math.min(2.74, run * (inn ? .916 : 1.054))
  b.at(0, 0, 0, inn ? TAU / 4 : 0, () => {
    const span = inn ? D : W, length = inn ? W : D
    gable(b, y, run, length + .498, height, roof)
    for (const s of sides) b.at(0, 0, s * length / 2, s < 0 ? Math.PI : 0, () => pediment(b, y, span, height, run))
  })
  chimney(b, -.267 * W, -.165 * D, y - .029, y + height * .873 + .453)
  if (inn) {
    const bay = Math.min(2.13, W * .62), rise = Math.min(height * .86, bay * .53 + .08)
    const front = D / 2 + .452
    const extension = run * .84
    b.at(0, 0, front, 0, () => pediment(b, y, bay, rise, bay / 2 + .154))
    b.at(0, 0, front + .089 - extension * .5, 0, () => gable(b, y, bay / 2 + .154, extension + .244, rise, roof, true))
    b.at(0, 0, d / 2, 0, () => {
      const col = Math.min(.873, bay * .446)
      b.box(0, 1.497, .29, bay + .128, .13, .656, timber)
      for (const s of sides) {
        b.box(s * col, .765, .451, .122, 1.471, .135, timber)
        b.box(s * col, .177, .451, .199, .359, .209, sill)
        b.beam([s * col, 1.122, .451], [s * (col - .3), 1.474, .451], .091, timber)
      }
      lantern(b, -col, 1.09)
      signboard(b, col)
      if (floors > 1) {
        b.box(0, 1.571, .707, bay + .174, .102, .497, oak)
        b.box(0, 1.955, .927, bay + .213, .076, .077, timber)
        const posts = Math.ceil(bay / .219)
        for (let i = 0; i <= posts; i++) b.box(bay * (i / posts - .5), 1.766, .923, .049, .369, .049, timber)
        for (const s of sides) {
          b.box(s * bay / 2, 1.955, .703, .076, .077, .469, timber)
          b.beam([s * col, 1.219, .449], [s * col, 1.571, .866], .083, timber)
        }
      }
    })
  }
  planter(b, w * .384, d / 2 + .262)
  ivy(b, -.5 * W + .066, y - .12, D / 2 + .094, Math.min(1.36, y * .71))
}

function cylinderWall(b, r, base, top) {
  const rows = Math.round((top - base) / .247)
  const n = Math.ceil(TAU * r / .458)
  const step = (top - base) / rows
  b.cone(base, top, r - .043, r - .043, 0x857a73, 32)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < n; i++) {
      const a = (i + (j % 2) * .5) * TAU / n, end = a + .977 * TAU / n
      const outer = r + b.rand(.004, .021), y = base + j * step
      const ring = h => [polar(a, outer, h), polar(end, outer, h), polar(end, r - .114, h), polar(a, r - .114, h)]
      b.join(ring(y + step - .011), ring(y), b.pick(fieldstone))
    }
  }
}

function ring(b, radius, n, phase, draw) {
  for (let i = 0; i < n; i++) {
    const a = phase + TAU * i / n
    b.at(...polar(a, radius, 0), a, () => draw(i))
  }
}

function wheel(b, r, y, z, roof) {
  const rotor = new THREE.Group()
  rotor.name = 'mill-sails'
  rotor.position.set(0, y, z)
  rotor.rotation.z = .608
  rotor.userData.spinZ = -.386
  b.root.add(rotor)
  const c = new Workshop(1, rotor)
  const w = r * .193
  for (let i = 0; i < 4; i++) {
    const angle = i * TAU / 4, co = Math.cos(angle), si = Math.sin(angle)
    const p = (u, v, k = 0) => [u * co - v * si, u * si + v * co, k]
    const span = t => w * (.454 + t * .546)
    c.beam(p(0, .04), p(0, r), .081, timber)
    c.beam(p(span(.23), .23 * r), p(w, r), .042, oak)
    for (let k = 0; k < 7; k++) {
      const t = .234 + k * .109, e = t + .109
      c.face(k === 5 ? roof.cloth : 0xffe3b0,
        [p(0, t * r), p(span(t), t * r), p(span(e), e * r), p(0, e * r)])
      c.beam(p(-.035, t * r, .023), p(span(t) + .038, t * r, .023), .032, oak)
    }
    c.beam(p(-.035, r, .023), p(w + .036, r, .023), .048, timber)
    c.beam(p(span(.23) * .52, .23 * r, .024), p(w * .52, r, .024), .021, oak)
  }
  const hub = rad => Array.from({ length: 12 }, (_, i) => [rad * Math.cos(i * TAU / 12), rad * Math.sin(i * TAU / 12)])
  c.panel(hub(.192), -.082, .181, timber)
  c.panel(hub(.148), .096, .082, metal)
  c.gem(0, 0, .18, .091, .091, .079, gold)
  c.finish()
}

function roundhouse(b, width, floors, roof, mill) {
  const r = width / 2, h = storey * floors
  const top = mill ? h + .253 : h + .134
  const end = mill ? r * .786 : r
  const rad = y => r + (end - r) * y / top
  const windows = 2 * Math.max(3, Math.round(Math.PI * r / 1.289))
  if (!mill) cylinderWall(b, r, -.35, top)
  else {
    b.cone(-.35, top, rad(-.35), end, stucco, 32)
    cylinderWall(b, r + .016, -.35, .422)
  }
  b.cone(-.35, .14, r + .128, r + .099, 0x8f8277, 28)
  b.cone(.14, .199, r + .115, r + .067, sill, 28)
  b.at(0, 0, r + .036, 0, () => {
    door(b, .672, false, !mill)
    lantern(b, -.478, 1.076)
  })
  for (let i = 0; i < floors; i++) {
    const y = i * storey
    if (i) b.cone(y - .049, y + .063, rad(y) + .058, rad(y) + .058, mill ? timber : sill, 28)
    ring(b, rad(y + .392) + .006, windows, 0, j => {
      if (!j && (!i || mill)) return
      if (!mill && i === floors - 1 && (j === 1 || j === windows - 1)) {
        banner(b, 0, y + 1.289, .391, .893, roof.cloth)
      } else if (mill) cottageWindow(b, 0, y + .861, .357, roof, false, false)
      else slit(b, 0, y + .417, .28, .737)
    })
  }
  if (mill) {
    const n = Math.ceil(TAU * end / .424)
    b.cone(h - .156, top, end + .026, end + .021, timber, 24)
    ring(b, end + .019, n, 0, () => b.box(0, h + .05, 0, .079, .42, .081, oak))
    if (floors > 1) {
      const rail = rad(1.55) + .296
      b.cone(1.463, 1.57, rail, rail + .037, oak, n)
      ring(b, rail - .026, n, 0, () => {
        b.box(0, 1.768, 0, .053, .434, .059, timber)
        b.beam([0, 1.98, 0], polar(TAU / n, rail - .026, 1.98).map((v, k) => k === 2 ? v - rail + .026 : v), .054, oak)
        b.beam([0, 1.21, -.348], [0, 1.525, 0], .078, timber)
      })
    }
    spire(b, top, end + .245, .855 * r + .236, roof, true)
    const z = r + .549
    b.box(0, h + .088, (z + end) / 2 - .081, .25, .256, z - end + .212, dark)
    wheel(b, Math.min(h - .079, r * 1.819 + .264), h + .088, z, roof)
  } else {
    b.cone(h - .131, top, r + .016, r + .19, 0x98877a, 32)
    ring(b, r + .085, windows * 2, 0, () => b.box(0, h - .039, 0, .131, .291, .195, sill))
    b.cone(top, top + .134, r + .214, r + .223, sill, 32)
    const rise = 1.791 * r + .276
    spire(b, top + .231, r + .391, rise, roof)
    pennant(b, top + .316 + rise, .916, roof.cloth)
  }
  b.at(0, 0, 0, -.704, () => ivy(b, 0, 1.423, r + .042, 1.152))
  planter(b, .633, r + .086)
}

function rampart(b, w, d, y) {
  b.box(0, y - .116, 0, w + .139, .149, d + .139, 0x887a71)
  b.box(0, y, 0, w + .214, .122, d + .214, sill)
  around(b, w, d, span => {
    const n = Math.max(1, Math.round(span / .563))
    for (let i = 0; i < n; i++) {
      const x = span * ((i + .5) / n - .5)
      b.box(x, y + .189, -.018, Math.min(.34, span * .61 / n), .293, .232, b.pick(fieldstone))
      b.box(x, y + .333, -.018, Math.min(.368, span * .68 / n), .049, .258, sill)
    }
  })
}

function keep(b, w, d, floors, roof) {
  const y = floors * storey
  const size = Math.min(.91, w * .285, d * .285)
  stoneWall(b, w, d, -.35, y + .35)
  rampart(b, w, d, y)
  for (const a of sides) for (const z of sides) {
    b.at(a * (w / 2 - .271 * size), 0, z * (d / 2 - .271 * size), 0, () => {
      stoneWall(b, size, size, -.35, y + .853)
      rampart(b, size, size, y + .526)
      if (z > 0 && a === 1) pennant(b, y + .522, 1.088, roof.cloth)
      if (size > .59) for (let i = 0; i < floors; i++) {
        b.at(0, 0, z * size / 2, z < 0 ? Math.PI : 0, () => slit(b, 0, .603 + i * storey, .136, .538))
      }
    })
  }
  around(b, w, d, (span, face) => {
    const room = span - size * 1.6
    for (let i = 0; i < floors; i++) {
      const y0 = i * storey
      if (i) b.box(0, y0, .034, room + .136, .095, .135, sill)
      if (!i && !face) {
        door(b, Math.min(room - .247, 1.076), true, true)
        if (room > 1.833) for (const s of sides) lantern(b, s * .851, .991)
      } else {
        const n = Math.max(1, Math.round(room / .984))
        for (let k = 0; k < n; k++) {
          const x = room * ((k + .5) / n - .5)
          if (face === 0 && i === floors - 1 && k === Math.floor(n / 2)) banner(b, x, y0 + 1.34, .467, .982, roof.cloth)
          else slit(b, x, y0 + .416, .232, .704)
        }
      }
    }
  })
  const span = Math.max(.81, w - 1.83 * size), length = Math.max(.765, d - 1.61 * size)
  const rise = Math.min(1.721, .52 * span + .248)
  b.box(0, y + .296, 0, span, .679, length, stucco)
  for (const s of sides) b.at(0, 0, s * length / 2, s < 0 ? Math.PI : 0, () => pediment(b, y + .611, span, rise, span / 2 + .108))
  gable(b, y + .611, span / 2 + .108, length + .279, rise, roof, true)
  ivy(b, -.5 * w + size * .367, y + .338, .5 * d + .24 * size, 1.652)
}

export function createBuilding(type, options = {}, seed = 1) {
  if (!Object.hasOwn(defaults, type)) throw new RangeError('Unknown building: ' + type)
  const [w, d, f, color] = defaults[type]
  const { width = w, depth = d, floors = f, roof = color } = options
  const group = new THREE.Group()
  group.name = type
  const b = new Workshop(seed, group)
  const style = roofs[roof] || roofs[color]
  if (type === 'tower' || type === 'mill') roundhouse(b, width, floors, style, type === 'mill')
  else if (type === 'keep') keep(b, width, depth, floors, style)
  else lodge(b, width, depth, floors, style, type === 'inn')
  return b.finish()
}
