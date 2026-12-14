import * as THREE from 'three'

const TAU = Math.PI * 2
const up = new THREE.Vector3(0, 1, 0)
const radial = angle => new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
const offset = (p, dir, r, rise = 0) => p.clone().addScaledVector(dir, r).addScaledVector(up, rise)
const tint = (a, b, amount) => a.clone().lerp(b, THREE.MathUtils.clamp(amount, 0, 1))

const clock = { value: 0 }
const strength = { value: 0 }

export function updatePlantWind(time, wind) {
  clock.value = time
  strength.value = THREE.MathUtils.clamp(wind, 0, 1)
}

// The stem and limbs move together. The last few centimetres of each shoot
// also respond to shorter waves passing through the canopy in world space.
function animateLeaves(shader, breeze) {
  shader.uniforms.groveTime = breeze?.uTime ?? clock
  shader.uniforms.groveWind = breeze?.uWind ?? strength
  shader.vertexShader = `
    attribute float flexibility;
    uniform float groveTime, groveWind;
  ` + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec3 wp = (modelMatrix * vec4(position, 1.)).xyz;
    vec3 breeze = vec3(.96, 0., .28);
    vec3 along = normalize(breeze * mat3(modelMatrix));
    float phase = groveTime * 1.63 - dot(modelMatrix[3].xyz, breeze) * .79;
    float sway = sin(phase) * .74 + sin(phase * 1.76 + 2.) * .26;
    float flutter = sin(groveTime * 3.15 - dot(wp, vec3(2.15, -.94, .74)));
    float h = max(position.y, 0.);
    transformed += along * groveWind * (h * h * .006 * sway + flexibility * flutter);
    transformed.y += groveWind * flexibility * .28 * sin(phase * 2.1 + wp.z * 3.);
  `)
}

// Indexed leaves and branches share a single draw call per plant.
class Crown {
  constructor(seed) {
    this.positions = []
    this.normals = []
    this.colors = []
    this.flex = []
    this.indices = []
    this.seed = seed >>> 0
  }

  random(low = 0, high = 1) {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return low + (high - low) * this.seed / 4294967296
  }

  vertex(p, n, c, flex = 0) {
    this.positions.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.colors.push(c.r, c.g, c.b)
    return this.flex.push(flex) - 1
  }

  // Tapered bark, with longitudinal strips of slightly different colour.
  branch(path, r0, r1, color, sides = 5) {
    const axis = path.at(-1).clone().sub(path[0]).normalize()
    const right = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) < .95 ? up : radial(0)).normalize()
    const forward = new THREE.Vector3().crossVectors(axis, right)
    const start = this.flex.length
    for (let i = 0; i < sides; i++) {
      const angle = i * TAU / sides
      const n = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(forward, Math.sin(angle))
      const base = color.clone().multiplyScalar(this.random(.7, 1.25))
      for (let j = 0; j < path.length; j++) {
        const t = j / (path.length - 1)
        const v = this.vertex(offset(path[j], n, r0 + (r1 - r0) * t), n, base)
        if (j) {
          const next = start + ((i + 1) % sides) * path.length + j
          this.indices.push(v - 1, next - 1, v, v, next - 1, next)
        }
      }
    }
  }

  build(kind) {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geom.setAttribute('flexibility', new THREE.Float32BufferAttribute(this.flex, 1))
    geom.setIndex(this.indices)
    geom.computeBoundingSphere()
    geom.boundingSphere.radius += .16
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geom, mat)
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    mat.onBeforeCompile = mesh.customDepthMaterial.onBeforeCompile = shader=>animateLeaves(shader, this.breeze)
    mesh.name = kind + '-canopy'
    mesh.castShadow = mesh.receiveShadow = true
    const group = new THREE.Group()
    group.name = kind
    group.add(mesh)
    return group
  }
}

// A fir spray has a raised midrib, a bowed tip and alternating short and long
// side shoots. The staggered cuts keep the scalloped silhouette at any angle.
function spray(tree, root, angle, length, slope, width, color) {
  const forward = radial(angle)
  const right = radial(angle + Math.PI / 2)
  const curve = tree.random(-.13, .13)
  const count = Math.ceil(5 + length * 8)
  const point = (t, side) => {
    const y = .11 * Math.sin(Math.PI * t) - slope * t ** 1.65 - .58 * Math.abs(side)
    const p = offset(root, forward, t * length, y * length)
    return p.addScaledVector(right, length * (side + curve * t * t))
  }
  function needle(t, lateral, scale) {
    const normal = offset(up, forward, slope * 1.55 * t - .18)
      .addScaledVector(right, lateral * 2.35).normalize()
    const shade = color.clone().multiplyScalar((.20 + 1.20 * t) * scale)
    return tree.vertex(point(t, lateral), normal, shade, .047 * length * (t * t + Math.abs(lateral)))
  }
  let center = needle(0, 0, 1)
  const edges = [center, center]
  for (let i = 1; i <= count; i++) {
    const t = i / count
    const next = needle(t, 0, tree.random(.92, 1.12))
    for (let j = 0; j < 2; j++) {
      const side = j ? -1 : 1
      const edge = (u, size, lean, intensity) => {
        const span = width * (1 - u) ** .72 * (.69 + .62 * Math.sin(u * Math.PI))
        return needle(u + lean * span, side * span * size, intensity)
      }
      const tick = edge(t - .61 / count, tree.random(.96, 1.18), .65, tree.random(.78, 1.15))
      const nick = edge(t - .35 / count, .84, .44, .78)
      const tip = edge(t - .2 / count, tree.random(.94, 1.12), .66, tree.random(.82, 1.23))
      const end = i === count ? next : edge(t, .72, .29, .71)
      const strip = [edges[j], tick, nick, tip, end]
      if (end !== next) strip.push(next)
      if (j) strip.reverse()
      for (let k = 1; k < strip.length; k++) {
        if (strip[k - 1] !== center && strip[k] !== center) tree.indices.push(center, strip[k - 1], strip[k])
      }
      edges[j] = end
    }
    center = next
  }
}

function growFir(tree) {
  const rand = tree.random.bind(tree)
  const bark = new THREE.Color(0x865339)
  const [shadow,green,fresh] = tree.palette || [0x2e6352,0x598d5b,0xabc76b].map(c=>new THREE.Color(c))
  const lean = radial(rand(0, TAU)).multiplyScalar(rand(.035, .16))
  const axis = h => offset(new THREE.Vector3(0, h, 0), lean, (h / 4.3) ** 2)
  tree.branch([axis(-.1), axis(1.45), axis(2.9), axis(4.29)], .115, .011, bark, 9)
  let twist = rand(0, TAU)
  const rows = Math.round(8*tree.density+6)
  for (let row = 0; row < rows; row++) {
    const u = row / (rows-1)
    const t = 1 - (1 - u) ** 1.42
    const h = .93 + 3.29 * t
    const r = 1.28 * (1 - t ** 1.28) + .175 - .185 * (1 - t) ** 7
    const branches = Math.round((10 - 5 * t)*(.5+.5*tree.density))
    const greenTone = t < .36 ? tint(shadow, green, t / .36) : tint(green, fresh, (t - .36) * 1.3)
    twist += rand(1.9, 2.7)
    for (let i = 0; i < branches; i++) {
      const angle = twist + i * TAU / branches + rand(-.12, .12)
      const length = r * rand(.8, 1.043)
      const root = axis(h + rand(-.06, .06) * (1 - .7 * t))
      const tone = greenTone.clone().multiplyScalar(rand(.69, 1.21))
      const slope = rand(.46, .61) - .19 * t
      spray(tree, root, angle, length, slope, .29 + .08 * t, tone)
      // Shorter upright growth breaks up the regular whorls.
      if (rand() < .66) {
        spray(tree, offset(root, radial(angle), .26 * length, .01),
          angle + rand(-.45, .45), length * .44, slope * .46, .34, tint(tone, fresh, .09))
      }
    }
  }
  for (let i = 0; i < 5; i++) spray(tree, axis(4.14), i * TAU / 5, .118, -1.72, .3, fresh)
}

// Slightly folded leaf blades. The centre fold catches the key light while
// the outer edges turn down and reveal the cooler underside.
function leaf(tree, p, angle, size, rise, color, normal) {
  const dir = radial(angle)
  const right = radial(angle + Math.PI / 2)
  const half = size * tree.random(.3, .45)
  const mid = offset(p, dir, size * .47, size * (.14 + rise * .47))
  normal.addScaledVector(dir, -.55 * rise - .16).normalize()
  const root = tree.vertex(p, normal, color.clone().multiplyScalar(.65), .004)
  const end = tree.vertex(offset(p, dir, size, size * rise), normal, color.clone().multiplyScalar(1.15), .027)
  const ridge = tree.vertex(mid, normal, color, .013)
  for (const sign of [-1, 1]) {
    const lateral = offset(mid, right, half * sign, -size * .12)
    const n = offset(normal, right, .32 * sign).normalize()
    const a = tree.vertex(offset(lateral, dir, -.15 * size, -.15 * rise * size), n, color, .011)
    const b = tree.vertex(offset(lateral, dir, .16 * size, .16 * rise * size), n, color, .018)
    if (sign > 0) tree.indices.push(root, a, ridge, ridge, a, b, ridge, b, end)
    else tree.indices.push(root, ridge, a, ridge, b, a, ridge, end, b)
  }
}

function tuft(tree, center, radius, density, palette, exposure, bush) {
  const rand = tree.random.bind(tree)
  const base = tint(palette[0], palette[1], exposure * .76)
  const bright = tint(palette[1], palette[2], exposure * .88)
  for (let i = 0; i < Math.round(density*tree.density); i++) {
    const a = i * 2.4 + rand(-.24, .24)
    const y = rand(-.84, 1)
    const dir = radial(a).multiplyScalar(Math.sqrt(1 - y * y))
    const p = offset(center, dir, radius * rand(.31, 1), y * radius * .76)
    const normal = offset(dir, up, .91 + .68 * y).normalize()
    const size = rand(.092, .174) * (bush ? .76 : 1)
    const color = tint(base, bright, y * .57 + rand(.04, .7)).multiplyScalar(rand(.7, 1.18))
    leaf(tree, p, a + rand(-1, 1), size, rand(-.54, .73) + y * .46 + (bush ? .43 : 0), color, normal)
  }
}

function growBirch(tree) {
  const rand = tree.random.bind(tree)
  const bark = new THREE.Color(0xb48360)
  const palette = tree.palette || [0x275a47, 0x609557, 0xb1c968].map(v => new THREE.Color(v))
  const tilt = radial(rand(0, TAU))
  const trunk = y => offset(new THREE.Vector3(0, y, 0), tilt, .071 * y + Math.sin(y * 3.6) * .044)
  tree.branch([-.08, .36, 1.12, 1.81, 2.28, 2.84].map(trunk), .067, .008, bark, 8)
  const turn = rand(0, TAU)
  for (let i = 0; i < 14; i++) {
    const t = i / 13
    const angle = turn + i * 2.399 + rand(-.27, .27)
    const dir = radial(angle)
    const root = trunk(.62 + t * 1.89)
    const length = (.82 - .62 * t ** 2) * rand(.74, 1.14)
    const rise = (.52 - .26 * t) * rand(.64, 1.37)
    const fork = offset(root, dir, .55 * length, .35 * rise)
    const tip = offset(root, dir, length, rise)
    tree.branch([root, fork, tip], .026 - .012 * t, .006, bark)
    for (let j = 0; j < 4; j++) {
      const turn = angle + (j % 2 ? -1 : 1) * rand(.68, 1.95)
      const base = fork.clone().lerp(tip, j / 3)
      const split = offset(base, radial(turn), rand(.11, .26) * (1 - .4 * t), rand(.08, .26) * (1 - .44 * t))
      tree.branch([base, split], .012, .003, bark, 4)
      tuft(tree, split, rand(.135, .225), 31, palette, t * .78 + rand(0, .26), false)
    }
  }
  tuft(tree, trunk(2.81), .178, 48, palette, 1, false)
}

function growBush(tree) {
  const rand = tree.random.bind(tree)
  const palette = tree.palette || [0x174c47, 0x3d8054, 0x8eb556].map(v => new THREE.Color(v))
  for (let i = 0; i < 21; i++) {
    const r = .45 * Math.sqrt(i / 20)
    const angle = i * 2.4 + rand(-.16, .16)
    const center = offset(new THREE.Vector3(), radial(angle), r, .329 - .47 * r + rand(-.04, .06))
    tuft(tree, center, rand(.145, .19), 32, palette, rand(.36, .95) - r * .48, true)
  }
  tuft(tree, new THREE.Vector3(0, .08, 0), .285, 80, palette, .1, true)
}

const leaves = {
  mist:[0x1b4652,0x3b817a,0x9ae2c1],
  amber:[0x7a3c27,0xcd7926,0xffdf71],
  rose:[0x722942,0xc75f71,0xffb7bf]
}
export function createPlant(kind, seed = 1, color = 'green', density = 1, breeze) {
  const tree = new Crown(seed)
  tree.breeze = breeze
  tree.density = THREE.MathUtils.clamp(density,.25,1.35)
  tree.palette = leaves[color]?.map(c=>new THREE.Color(c))
  if (kind === 'fir') growFir(tree)
  else if (kind === 'birch') growBirch(tree)
  else if (kind === 'bush') growBush(tree)
  else throw new RangeError('Unknown plant: ' + kind)
  return tree.build(kind)
}
