import { glass, tint, TAU } from './building-forms.js'

export const timber = 0x653b2c, oak = 0x9e5c36, dark = 0x422d2b, metal = 0x38353b
export const gold = 0xefbc5c, sill = 0xc9b497, stucco = 0xf4d8a6
export const fieldstone = [0xb4a79b, 0xa59b92, 0xb0a6a4, 0xc2afa0, 0xa39793, 0xb5aca2]
const foliage = [0x377349, 0x639343, 0x91ae45, 0x4e823e]

export function around(b, w, d, draw) {
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4, r = (i % 2 ? w : d) * .5
    b.at(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => draw(i % 2 ? d : w, i))
  }
}

export function stoneWall(b, w, d, base, height) {
  b.box(0, base + height / 2, 0, w - .022, height, d - .022, 0x867b77)
  const rows = Math.max(1, Math.round(height / .242))
  const h = height / rows
  around(b, w, d, (span, i) => {
    const n = Math.max(2, Math.round(span / .483))
    for (let k = 0; k < rows; k++) {
      const shift = (k + i) % 2 ? .5 : 0
      const width = span - (shift ? .098 : 0)
      for (let j = 0; j < n + shift; j++) {
        const left = Math.max(0, j - shift) / n, right = Math.min(n, j + 1 - shift) / n
        b.box((left + right - 1) * width / 2, base + h * (k + .5), -.015,
          width * (right - left) - .011, h - .012, b.rand(.046, .074), b.pick(fieldstone))
      }
    }
  })
}

function blooms(b, count, width, z) {
  const petal = b.pick([0xff8062, 0xffce53, 0xde4a53, 0xffecca])
  for (let i = 0; i < count; i++) {
    const x = width * ((i + .5) / count - .5)
    const y = b.rand(.04, .12), depth = z + b.rand(-.058, .066)
    b.gem(x, .045, depth, .077, y, .082, b.pick(foliage), b.rand(-.09, .09))
    if (i % 2 === 0) b.gem(x, y + .055, depth, .047, .049, .048, i % 3 ? petal : 0xffd78d)
  }
}

export function planter(b, x, z) {
  b.at(x, 0, z, 0, () => {
    b.cone(0, .25, .123, .18, 0xac5337, 10)
    b.cone(.22, .288, .197, .193, 0xd17d4a, 10)
    b.cone(.284, .297, .173, .17, dark, 10)
    b.at(0, .295, 0, 0, () => blooms(b, 12, .29, 0))
  })
}

export function ivy(b, startX, startY, z, length) {
  for (let k = 0; k < 3; k++) {
    const n = Math.max(2, Math.round(length * b.rand(5, 10)))
    const x = startX + (k - 1) * .107
    for (let i = 0; i < n; i++) {
      const q = 1 - .6 * i / n
      b.gem(x + Math.sin(i * 1.94 + k) * .062, startY - i * .094, z + b.rand(0, .053),
        .115 * q, .15 * q, .084 * q, b.pick(foliage), .042)
    }
  }
}

export function cottageWindow(b, x, y, width, roof, flowers = false, shutters = true) {
  const w = width, h = .666, q = w / 2
  b.box(x, y, .059, w + .116, h + .113, .098, timber)
  b.box(x, y, .111, w, h, .024, glass)
  b.box(x, y, .14, .038, h, .04, oak)
  b.box(x, y + .031, .14, w, .042, .038, oak)
  for (const side of [-1, 1]) {
    if (!shutters) continue
    const span = .41 * w
    const cx = x + side * (q + span * .5 + .065)
    b.box(cx, y, .065, span, h + .075, .074, tint(roof.shutter, .54))
    for (let i = -1; i <= 1; i++) {
      b.box(cx + span * i / 3, y, .108, span / 3 - .006, h + .038, .027, tint(roof.shutter, b.rand(.8, 1.16)))
    }
    for (const sign of [-1, 1]) b.box(cx, y + sign * h * .344, .136, span, .052, .027, tint(roof.shutter, 1.38))
  }
  b.box(x, y - h * .5 - .062, .119, w + .206, .08, .21, oak)
  if (flowers) {
    b.at(x, y - h / 2, .114, 0, () => {
      b.box(0, -.092, .132, w + .158, .168, .198, 0x975236)
      b.box(0, -.029, .132, w + .202, .044, .23, 0xc7814c)
      for (const sign of [-1, 1]) b.box(sign * q * .8, -.091, .238, .032, .152, .023, metal)
      blooms(b, Math.ceil(15 * w), w + .13, .134)
    })
  }
}

export function rose(b, y, r) {
  const disc = radius => Array.from({ length: 16 }, (_, i) =>
    [Math.cos(i * TAU / 16) * radius, y + Math.sin(i * TAU / 16) * radius])
  b.panel(disc(r + .073), .035, .077, timber)
  b.panel(disc(r), .113, .021, glass)
  b.box(0, y, .15, .041, r * 2, .037, oak)
  b.box(0, y, .15, r * 2, .041, .036, oak)
}

function arch(r, h, angle) {
  return [r * Math.cos(angle), h + Math.sin(angle) * r]
}

function opening(b, width, height, color, trim, thickness) {
  const r = width / 2, h = height - r
  b.panel([[-r, 0], [r, 0], ...Array.from({ length: 11 }, (_, i) => arch(r, h, i * Math.PI / 10))], -.059, .142, color)
  for (const sign of [-1, 1]) {
    const n = Math.ceil(h / .244)
    for (let i = 0; i < n; i++) b.box(sign * (r + thickness / 2), (i + .5) * h / n, .044,
      thickness, h / n - .008, .206, tint(trim, b.rand(.83, 1.076)))
  }
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI / 9, end = (i + .966) * Math.PI / 9
    const outer = r + thickness * (i === 4 ? 1.25 : 1)
    b.panel([arch(r, h, a), arch(outer, h, a), arch(outer, h, end), arch(r, h, end)], -.059,
      i === 4 ? .226 : .202, tint(trim, b.rand(.82, 1.15)))
  }
}

export function slit(b, x, y, w = .279, h = .739) {
  b.at(x, y, 0, 0, () => {
    opening(b, w, h, glass, sill, .078)
    b.box(0, h / 2, .101, .032, h, .03, dark)
    b.box(0, .43 * h, .101, w, .034, .03, dark)
    b.box(0, 0, .059, w + .221, .077, .247, sill)
  })
}

export function door(b, w = .693, castle = false, stone = false) {
  const h = castle ? 1.237 : 1.158, r = w / 2
  b.at(0, .117, 0, 0, () => {
    opening(b, w, h, dark, stone ? sill : timber, castle ? .141 : .099)
    const n = castle ? 10 : 7
    for (let i = 0; i < n; i++) {
      const x = w * ((i + .5) / n - .5)
      const top = h - r + Math.sqrt(Math.max(0, r * r - (Math.abs(x) + .5 * w / n) ** 2))
      b.box(x, top * .5, .096, w / n - .008, top, .026, tint(oak, b.rand(.67, 1.09)))
    }
    for (const sign of castle ? [-1, 1] : [-1]) {
      const x = castle ? sign * r * .56 : 0
      const len = castle ? .77 * r : .95 * w
      for (const y of [.204, .742]) {
        b.box(x, y, .129, len, .061, .038, metal)
        for (const side of [-1, 1]) b.gem(x + side * len * .36, y, .152, .019, .02, .017, gold)
      }
      b.gem(castle ? sign * .089 : .57 * r, .489, .152, .043, .053, .05, gold)
    }
    if (castle) b.box(0, .596, .113, .036, 1.192, .042, dark)
  })
  b.box(0, .051, .103, w + .36, .152, .429, sill)
  b.box(0, .017, .372, w + .443, .095, .233, 0xb2a596)
}

export function lantern(b, x, y) {
  b.box(x, y + .159, .122, .053, .052, .287, metal)
  b.box(x, y, .228, .13, .19, .132, glass)
  for (const sign of [-1, 1]) {
    b.box(x, y + .112 * sign, .228, .171, .037, .159, metal)
    b.box(x + sign * .062, y, .294, .016, .196, .019, gold)
  }
  b.gem(x, y + .145, .23, .113, .076, .113, metal)
}

export function banner(b, x, top, width, length, cloth) {
  b.at(x, top, 0, 0, () => {
    const r = width * .5
    b.box(0, 0, .152, width + .133, .044, .059, metal)
    b.panel([[-r, 0], [r, 0], [r, -.81 * length], [0, -length], [-r, -.81 * length]], .132, .031, cloth)
    for (const sign of [-1, 1]) b.box(sign * r * .88, -.41 * length, .168, .022, length * .8, .017, gold)
    const h = -.39 * length
    b.panel([[-r * .56, h], [0, h + r], [r * .56, h], [0, h - r]], .168, .014, gold)
    b.gem(0, h, .182, r * .25, r * .54, .025, cloth)
  })
}
