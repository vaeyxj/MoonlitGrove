import * as THREE from 'three';

const TAU = 2 * Math.PI;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const palette = (...hex) => hex.map(c => new THREE.Color(c));
const slate = palette(0xb2a8cb, 0x9d9bbd, 0x918bb0, 0xb7b0c9, 0x9695bc, 0xaaa3cf);
const granite = palette(0xc8c1c9, 0xd3ced1, 0xc2bbca, 0xb5b1c6, 0xd4c8bc);
const moss = palette(0x678555, 0x799251, 0x91a961, 0xaabb67, 0x557750);
const violet = new THREE.Color(0x524975);
const lilac = new THREE.Color(0x827597);
const cream = new THREE.Color(0xffebc7);

function randomSource(seed) {
  let s = seed >>> 0;
  return (a = 0, b = 1) => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return a + (b - a) * (s / 4294967296);
  };
}

// Use non-indexed triangles to keep the fracture planes sharp. A whole cliff
// (soil, stone, and loose chips) shares one geometry and one draw call.
class Batch {
  positions = [];
  colors = [];

  triangle(a, b, c, ca, cb = ca, cc = ca) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  }

  finish(name) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.name = name;
    group.add(mesh);
    return group;
  }
}

// Clip a convex polygon to the negative half-space. The crossing points
// of all its neighbours, sorted in the cutting plane, form a new facet.
function clip(face, normal, d, rim) {
  const out = [];
  let a = face[face.length - 1], da = a.dot(normal) - d;
  for (const b of face) {
    const db = b.dot(normal) - d;
    if ((da > 0) !== (db > 0)) {
      const p = a.clone().lerp(b, da / (da - db));
      if (rim && !rim.some(q => q.distanceToSquared(p) < 1e-12)) rim.push(p);
      out.push(p);
    }
    if (db <= 0) out.push(b);
    a = b;
    da = db;
  }
  return out;
}

function fracture(rand, small) {
  let faces = [];
  for (const sign of [-1, 1]) {
    for (let axis = 0; axis < 3; axis++) {
      const face = [];
      for (const [u, v] of [[-1,-1], [1,-1], [1,1], [-1,1]]) {
        face.push(v3().setComponent(axis, sign)
          .setComponent((axis + 1) % 3, sign * u)
          .setComponent((axis + 2) % 3, v).multiplyScalar(1.27));
      }
      faces.push(face);
    }
  }
  function cut(n, d) {
    const rim = [];
    faces = faces.map(f => clip(f, n, d, rim)).filter(f => f.length >= 3);
    if (rim.length < 3) return;
    const center = rim.reduce((sum, p) => sum.add(p), v3()).divideScalar(rim.length);
    const u = rim[0].clone().sub(center).normalize();
    const v = n.normalize().cross(u);
    const angle = p => Math.atan2(v.dot(p) - v.dot(center), u.dot(p) - u.dot(center));
    faces.push(rim.sort((a, b) => angle(a) - angle(b)));
  }
  cut(v3(rand(-.25, .25), 1, rand(-.25, .25)), 1);
  cut(v3(rand(-.13, .13), -1, rand(-.13, .13)), 1);
  for (const side of [0, 1, -1]) {
    const count = small ? 4 : Math.floor(rand(4, 7)) + (side === 0 ? 1 : 0);
    const phase = rand(0, TAU);
    for (let i = 0; i < count; i++) {
      const a = phase + TAU * (i + rand(-.19, .19)) / count;
      const slope = side ? side * rand(.56, 1.56) : rand(-.22, .22);
      const h = side ? rand(.56, .83) + .75 * Math.abs(slope) : rand(.84, 1.1);
      cut(v3(Math.cos(a), slope, Math.sin(a)), h);
    }
  }
  // Keep the requested dimensions despite the varying shape of each stone.
  const vertices = new Set(faces.flat());
  const bounds = new THREE.Box3().setFromPoints([...vertices]);
  const center = bounds.getCenter(v3()), half = bounds.getSize(v3()).multiplyScalar(.5);
  for (const p of vertices) p.sub(center).divide(half);
  return faces;
}

function stone(batch, rand, center, axis, rx, ry, rz, tint, free = false) {
  const faces = fracture(rand, rx < .24);
  const world = p => v3(
    center.x + axis.z * p.x * rx + axis.x * p.z * rz,
    center.y + p.y * ry,
    center.z - axis.x * p.x * rx + axis.z * p.z * rz
  );
  for (const face of faces) {
    const shade = rand(.87, 1.09);
    const vertices = face.map(world);
    const colors = face.map(p => {
      const rise = (p.y + 1) * .5;
      const c = (free ? lilac : violet).clone().lerp(tint, .14 + .86 * rise);
      if (free) c.lerp(cream, .17 * rise ** 3);
      return c.multiplyScalar(shade * (free ? .84 + .16 * rise : .72 + .28 * p.z));
    });
    for (let i = 2; i < vertices.length; i++) {
      batch.triangle(vertices[0], vertices[i - 1], vertices[i], colors[0], colors[i - 1], colors[i]);
    }
  }
  if (!free) return;

  // Clip a cluster of irregular moss patches against the actual rock faces,
  // so the same patch wraps over a ridge without any floating decals.
  const top = faces.flat().filter(p => p.y > .72);
  const anchor = top[Math.floor(rand() * top.length)];
  const radius = rand(.36, .78);
  for (let j = 0; j < 10; j++) {
    const a = rand(0, TAU), r = j === 0 ? 0 : radius * rand(.52, 1.47);
    const origin = anchor.clone().add(v3(r * Math.sin(a), rand(-.14, .12), r * Math.cos(a)));
    const size = radius * (j === 0 ? 1 : rand(.12, .49));
    let patches = faces.filter(f => f.some(p => p.y > .1));
    for (let i = 0; i < 9; i++) {
      const t = a + TAU * i / 9;
      const n = v3(Math.sin(t), rand(-.14, .14), Math.cos(t));
      patches = patches.map(f => clip(f, n, n.dot(origin) + size * rand(.81, 1.06)))
        .filter(f => f.length > 2);
    }
    patches = patches.map(f => clip(f, v3(0, -1, 0), size - origin.y));
    const hue = moss[Math.floor(rand() * moss.length)];
    for (const f of patches) {
      const offset = 1.008 + j * .0017;
      const points = f.map(p => world(p.clone().multiplyScalar(offset)));
      const c = hue.clone().multiplyScalar(rand(.83, 1.12));
      for (let i = 2; i < points.length; i++) batch.triangle(points[0], points[i - 1], points[i], c);
    }
  }
}

export function createRock(seed = 1) {
  const rand = randomSource(seed);
  const batch = new Batch();
  const a = rand(0, TAU), ry = rand(.22, .31);
  stone(batch, rand, v3(0, ry - .07, 0), v3(Math.cos(a), 0, Math.sin(a)),
    rand(.29, .39), ry, rand(.24, .35), granite[Math.floor(rand() * granite.length)], true);
  return batch.finish('Mossy stone');
}

export function createCliffs(boundary) {
  const rand = randomSource(76381);
  const batch = new Batch();
  const n = boundary.length;
  const soil = palette(0x486046, 0x637341, 0xb47955, 0x865047, 0x583e45, 0x4d435f, 0x51476b, 0x393451);
  const points = boundary.map(p => v3(p.x, p.y, p.z));
  const base = v3(0, -.98, 0);
  const sections = points.map((p, i) => {
    const axis = v3(p.x, 0, p.z).normalize();
    const point = (depth, offset) => p.clone().addScaledVector(axis, offset).setY(p.y - depth);
    const t = TAU * i / n;
    const seam = .19 + .026 * Math.cos(15 * t) + .024 * Math.sin(8 * t) + rand(-.012, .012);
    const depth = .89 + .072 * Math.sin(13 * t) + rand(-.04, .04);
    const b = .93 + .085 * Math.sin(14 * t) + rand(-.05, .06);
    return {
      ring: [p, point(rand(.023, .066), .013), point(.073, .004), point(seam * .8, -.016),
        point(seam, -.05), point(seam + .12, -.13), point(depth, -.36), point(depth + .08, -.61)],
      colors: soil.map(c => c.clone().multiplyScalar(b))
    };
  });
  // Join every input vertex to the soil skirt. The stone core hidden behind
  // individual outcrops is continuous even across the widest crevices.
  const lengths = [0];
  for (let i = 0; i < n; i++) {
    const a = sections[i], b = sections[(i + 1) % n];
    lengths.push(lengths[i] + a.ring[0].distanceTo(b.ring[0]));
    const k = a.ring.length - 1;
    for (let j = 0; j < k; j++) {
      batch.triangle(a.ring[j], b.ring[j], a.ring[j + 1], a.colors[j], b.colors[j], a.colors[j + 1]);
      batch.triangle(a.ring[j + 1], b.ring[j], b.ring[j + 1], a.colors[j + 1], b.colors[j], b.colors[j + 1]);
    }
    batch.triangle(a.ring[k], b.ring[k], base, soil[k]);
  }
  // Space blocks by arc length, independent of the angular sampling density.
  const circumference = lengths[n];
  function frame(distance) {
    const d = distance % circumference;
    const i = lengths.findIndex(s => s > d) - 1;
    const p = points[i].clone().lerp(points[(i + 1) % n], (d - lengths[i]) / (lengths[i + 1] - lengths[i]));
    const tangent = points[(i + 2) % n].clone().sub(points[(i + n - 1) % n]);
    const axis = v3(tangent.z, 0, -tangent.x).normalize();
    return { p, axis };
  }
  let distance = 0;
  while (distance < circumference) {
    const span = Math.min(rand(.42, 1.13), circumference - distance);
    if (span < .12) break;
    const { p, axis } = frame(distance + span * .5);
    const rz = rand(.32, .54);
    const top = rand(.145, .27), bottom = rand(.91, 1.23);
    const center = p.clone().addScaledVector(axis, rand(.12, .27) - rz);
    center.y -= (top + bottom) / 2;
    const color = slate[Math.floor(rand() * slate.length)].clone().multiplyScalar(rand(.83, 1.13));
    stone(batch, rand, center, axis, span * rand(.55, .78), (bottom - top) / 2, rz, color);
    // Smaller stones break up the seam between two large blocks.
    const count = Math.floor(rand(.6, 3.1));
    for (let j = 0; j < count; j++) {
      const { p: chip, axis: normal } = frame(distance + rand(0, .16));
      const r = rand(.10, .25);
      chip.addScaledVector(normal, rand(-.04, .055));
      chip.y -= j === 0 ? rand(.48, .84) : rand(.32, .47);
      stone(batch, rand, chip, normal, r * rand(.8, 1.4), r * rand(.76, 1.38), r, color);
    }
    distance += span;
  }
  return batch.finish('Island bedrock');
}
