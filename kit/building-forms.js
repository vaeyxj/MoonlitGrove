import * as T from 'three'

export const TAU = Math.PI * 2
export const polar = (a, r, h) => [Math.sin(a) * r, h, Math.cos(a) * r]
export const glass = Symbol('glass')
export const tint = (color, amount) => new T.Color(color).multiplyScalar(amount)

// Emit the solid structure and the illuminated panes into two buffers directly.
// This keeps the thousands of individual tiles and stones out of the scene graph.
export class Workshop {
  constructor(seed, group) {
    this.root = group
    this.seed = (Math.imul(seed | 0, 2654435761) ^ 0x6c8e9cf5) >>> 0
    this.origin = [0, 0, 0]
    this.yaw = this.sin = 0
    this.cos = 1
    this.colors = new Map()
    this.solid = { p: [], c: [], i: [] }
    this.panes = { p: [], c: [], i: [] }
  }

  rand(a = 0, b = 1) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return a + (b - a) * this.seed / 4294967296
  }

  pick(items) { return items[Math.floor(this.rand(0, items.length))] }

  world([x, y, z]) {
    const [ox, oy, oz] = this.origin
    return [ox + x * this.cos + z * this.sin, oy + y, oz + z * this.cos - x * this.sin]
  }

  at(x, y, z, yaw, draw) {
    const origin = this.origin, angle = this.yaw
    this.origin = this.world([x, y, z])
    this.yaw = angle + yaw
    this.sin = Math.sin(this.yaw)
    this.cos = Math.cos(this.yaw)
    draw()
    this.origin = origin
    this.yaw = angle
    this.sin = Math.sin(angle)
    this.cos = Math.cos(angle)
  }

  marker(name, x, y, z) {
    const marker = new T.Object3D()
    marker.name = name
    marker.position.fromArray(this.world([x, y, z]))
    marker.userData[name] = true
    this.root.add(marker)
    return marker
  }

  face(color, points) {
    const buf = color === glass ? this.panes : this.solid
    let rgb = color
    if (color !== glass && !color.isColor) {
      if (!this.colors.has(color)) this.colors.set(color, new T.Color(color))
      rgb = this.colors.get(color)
    }
    const start = buf.p.length / 3
    for (const point of points) {
      buf.p.push(...this.world(point))
      if (color !== glass) buf.c.push(rgb.r, rgb.g, rgb.b)
    }
    for (let i = 2; i < points.length; i++) buf.i.push(start, start + i - 1, start + i)
  }

  join(a, b, color, capped = true) {
    this.face(color, a)
    if (capped) this.face(color, [...b].reverse())
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.face(color, [a[i], b[i], b[j], a[j]])
    }
  }

  panel(poly, z, depth, color) {
    this.join(poly.map(([x, y]) => [x, y, z + depth]), poly.map(([x, y]) => [x, y, z]), color)
  }

  box(x, y, z, w, h, d, color) {
    const l = x - w / 2, r = x + w / 2, a = y - h / 2, b = y + h / 2
    this.panel([[l, a], [r, a], [r, b], [l, b]], z - d / 2, d, color)
  }

  beam(a, b, width, color, depth = width) {
    const axis = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const front = Math.abs(axis.z) < .99 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0)
    const u = new T.Vector3().crossVectors(axis, front).normalize().multiplyScalar(width / 2)
    const v = new T.Vector3().crossVectors(axis, u).normalize().multiplyScalar(depth / 2)
    const end = p => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, t]) =>
      new T.Vector3().fromArray(p).addScaledVector(u, s).addScaledVector(v, t).toArray())
    this.join(end(a), end(b), color)
  }

  cone(y0, y1, r0, r1, color, sides = 24) {
    const rim = (h, r) => Array.from({ length: sides }, (_, i) => polar(TAU * i / sides, r, h))
    this.join(rim(y1, r1), rim(y0, r0), color)
  }

  // Faceted leaves, flower heads and small metal studs.
  gem(x, y, z, w, h, d, color, lean = 0) {
    const ring = [[x - w, y, z], [x, y, z + d], [x + w, y, z], [x, y, z - d]]
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4]
      this.face(color, [a, b, [x + lean, y + h, z]])
      this.face(color, [b, a, [x, y - h, z]])
    }
  }

  finish() {
    for (const data of [this.solid, this.panes]) {
      if (!data.i.length) continue
      const lit = data === this.panes
      const geom = new T.BufferGeometry()
      geom.setAttribute('position', new T.Float32BufferAttribute(data.p, 3))
      if (!lit) geom.setAttribute('color', new T.Float32BufferAttribute(data.c, 3))
      geom.setIndex(data.i)
      geom.computeVertexNormals()
      const mat = lit
        ? new T.MeshStandardMaterial({ color: 0xffcd75, emissive: 0xffae47, emissiveIntensity: .25, side: T.DoubleSide })
        : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      if (lit) mat.userData.window = true
      const mesh = new T.Mesh(geom, mat)
      mesh.name = lit ? 'window-panes' : 'masonry-and-wood'
      mesh.castShadow = mesh.receiveShadow = !lit
      this.root.add(mesh)
    }
    return this.root
  }
}
