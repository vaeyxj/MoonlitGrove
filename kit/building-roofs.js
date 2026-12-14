import { polar, TAU, tint } from './building-forms.js'

export const roofs = {
  clay:  { tile: 0xc35e40, trim: 0x8c3f30, shutter: 0x37766b, cloth: 0x207472 },
  slate: { tile: 0x577699, trim: 0x374760, shutter: 0x904539, cloth: 0xb53938 },
  moss:  { tile: 0x7c9351, trim: 0x445941, shutter: 0x466556, cloth: 0xb74932 },
  plum:  { tile: 0x936289, trim: 0x623f5a, shutter: 0x446174, cloth: 0x475092 },
}

const fascia = 0x663b2b
const brass = 0xefba57
const chamfered = [[0, .12], [.14, 0], [.86, 0], [1, .12], [1, 1], [0, 1]]

// A slightly swept pitch and staggered scallops give the eave a handmade edge.
// All roofs use +Z as the gable end before placement in the building.
export function gable(b, base, run, length, height, roof, small = false) {
  const q = small ? .72 : 1
  const rows = Math.max(3, Math.round(Math.hypot(run, height) / (.279 * q)))
  const columns = Math.max(2, Math.round(length / (.335 * q)))
  const pitch = t => base + height * (.7 * t + .3 * t * t)
  const tiles = length / columns
  const dz = length / 2
  for (const side of [-1, 1]) {
    const p = (t, z, lift = 0) => [side * run * (1 - t), pitch(t) + lift, z]
    for (let row = 0; row < rows; row++) {
      const a = row / rows, end = (row + 1) / rows
      const verts = lift => [p(a, -dz, lift), p(a, dz, lift), p(end, dz, lift), p(end, -dz, lift)]
      b.join(verts(0), verts(-.092 * q), roof.trim)
      const shift = row % 2 === 1 ? .5 : 0
      for (let i = 0; i < columns + shift; i++) {
        const left = -dz + Math.max(0, i - shift) * tiles + .003
        const right = -dz + Math.min(columns, i + 1 - shift) * tiles - .003
        const overhang = b.rand(.066, .144)
        const shell = lift => chamfered.map(([u, v]) => p(
          (row + v - overhang * (1 - v)) / rows, left + u * (right - left),
          (.071 - .049 * v + lift) * q))
        const color = tint(roof.tile, b.rand(.8, 1.18) * (.9 + .15 * a))
        b.join(shell(0), shell(-.035), color, false)
      }
    }
    b.box(side * (run - .024 * q), base - .078 * q, 0, .13 * q, .14 * q, length + .07 * q, fascia)
    for (const sign of [-1, 1]) {
      const z = sign * (dz + .026 * q)
      for (let i = 0; i < 4; i++) {
        b.beam(p(i / 4, z, -.036 * q), p((i + 1) / 4, z, -.036 * q), .129 * q, fascia, .102 * q)
        b.beam(p(i / 4, z + sign * .056 * q, -.014 * q), p((i + 1) / 4, z + sign * .056 * q, -.014 * q),
          .032 * q, 0xcd9560, .016 * q)
      }
    }
  }
  const ridge = base + height
  for (let i = 0; i < columns; i++) {
    const z = -dz - .071 * q + (length + .142 * q) * i / columns
    const cap = Array.from({ length: 7 }, (_, k) => {
      const a = k * Math.PI / 6
      return [.116 * q * Math.cos(a), ridge - .013 * q + .129 * q * Math.sin(a)]
    })
    b.panel(cap, z, (length + .142 * q) / columns - .003, tint(roof.tile, b.rand(.95, 1.28)))
  }
}

// Round roofs are made in decreasing rings. Tile widths remain close to the
// same world-space size from one course to the next, right up to the finial.
export function spire(b, base, radius, height, roof, mill = false) {
  const rows = Math.max(6, Math.round(Math.hypot(radius, height) / .275))
  const r = t => radius * (1 - t) * (1 - (mill ? -.14 : .28) * t) + .055 * t
  const y = t => base + height * t
  b.cone(base - .15, base - .02, radius * .92, radius, fascia, 32)
  b.cone(base - .064, base + .018, radius + .015, radius + .015, roof.trim, 32)
  for (let k = 0; k < rows; k++) {
    const t = k / rows, end = (k + 1) / rows
    b.cone(y(t), y(end), r(t) - .01, r(end) - .01, roof.trim, 32)
    const n = Math.max(7, Math.round(TAU * r(t) / .35))
    const phase = b.rand(0, TAU / n)
    for (let i = 0; i < n; i++) {
      const offset = b.rand(.04, .105)
      const tile = lift => chamfered.map(([u, v]) => {
        const h = (k + v - offset * (1 - v)) / rows
        return polar(phase + (i + .008 + .984 * u) * TAU / n, r(h) + lift + .065 - .046 * v, y(h))
      })
      b.join(tile(0), tile(-.032), tint(roof.tile, b.rand(.77, 1.17) * (.95 + .13 * t)), false)
    }
  }
  const apex = base + height
  b.cone(apex - .115, apex + .1, .17, .049, roof.trim, 12)
  b.gem(0, apex + .122, 0, .074, .103, .074, brass)
}

export function pennant(b, base, size, cloth) {
  b.cone(base, base + size, .033, .021, 0x573926, 8)
  b.gem(0, base + size, 0, .053, .081, .053, brass)
  const edge = (t, side) => [
    size * t * .94,
    base + size * (.76 + .165 * (1 - t) * side + Math.sin(7 * t) * .057 + .064 * t),
    size * (.091 * Math.sin(8 * t) + .04 * t),
  ]
  for (let i = 0; i < 8; i++) {
    const l = i / 8, r = (i + 1) / 8
    const points = [edge(l, 1), edge(l, -1), edge(r, -1)]
    if (i < 7) points.push(edge(r, 1))
    b.face(i === 1 ? brass : cloth, points)
  }
}

export function chimney(b, x, z, bottom, top) {
  b.at(x, bottom, z, 0, () => {
    const count = Math.max(3, Math.round((top - bottom) / .156))
    const h = (top - bottom) / count
    b.box(0, (top - bottom) / 2, 0, .343, top - bottom, .329, 0x885f54)
    for (let i = 0; i < count; i++) {
      for (const sign of [-1, 1]) {
        const odd = i % 2
        b.box(odd ? 0 : sign * .1, (i + .5) * h, odd ? sign * .093 : 0,
          odd ? .395 : .193, h - .009, odd ? .18 : .371, b.pick([0xb55f49, 0xb56b4e, 0xa2543f, 0xc3805c]))
      }
    }
    const y = top - bottom
    b.box(0, y, 0, .499, .115, .452, 0xc4a484)
    b.cone(y + .04, y + .21, .154, .115, 0x9e513c, 12)
    b.cone(y + .21, y + .28, .15, .15, 0xc1704d, 12)
    b.cone(y + .28, y + .285, .109, .109, 0x302629, 12)
    b.marker('chimney', 0, y + .29, 0)
  })
}
