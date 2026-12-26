import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * One continuous low-poly road, from golden hour to a garage at night. Everything that
 * does not move is merged by colour into a handful of meshes, there are no shadows or
 * post effects, and a frame is drawn only when something changed, so it runs on
 * integrated laptop graphics.
 */

const Y = '#FFED00', YD = '#D9C400', A = '#F5A623', AD = '#C97A12', K = '#111111', K2 = '#2A2A28', W = '#FFFFFF';
const C = '#FFF3D1', S = '#F2D08A', G = '#0B7A3B', GD = '#07552A', GL = '#3E9A5F', R = '#B3261E', M = '#C9C9C3', M2 = '#8C8C86';
const N = '#1A1814', N2 = '#2B2720';

const { lerp, clamp, smoothstep } = MathUtils;
const span = (v, a, b) => clamp((v - a) / (b - a), 0, 1);

/** Repeatable, so the scenery is the same on every visit. */
function randomiser(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- The road ----------------------------------------------------------------

const curve = new CatmullRomCurve3(
  [[0, 40], [0, 0], [6, -50], [-8, -105], [-14, -150], [4, -205], [16, -255], [6, -305], [-10, -355], [-8, -410], [8, -455], [10, -500], [0, -540], [0, -575]].map(
    ([x, z]) => new Vector3(x, 0, z)
  ),
  false,
  'centripetal'
);
export const LENGTH = curve.getLength();
const STEPS = 700;
const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
  const u = i / STEPS;
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u);
  return { x: p.x, z: p.z, tx: t.x, tz: t.z };
});

/** Position on the road at `s` metres, `side` metres to the right of its centre. */
function at(s, side = 0) {
  const f = clamp(s / LENGTH, 0, 1) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(f));
  const k = f - i;
  const a = frames[i], b = frames[i + 1];
  const tx = lerp(a.tx, b.tx, k), tz = lerp(a.tz, b.tz, k);
  // Right of travel is the tangent turned clockwise seen from above.
  return { x: lerp(a.x, b.x, k) - tz * side, z: lerp(a.z, b.z, k) + tx * side, heading: Math.atan2(-tx, -tz), tx, tz };
}

/** Where along the road each chapter happens. */
export const STOPS = {
  start: 46,
  trips: [84, 172],
  receipts: [212, 236],
  rates: [284, 305],
  tax: [392, 458],
  home: [560, LENGTH - 9.2],
};

// --- Building with coloured blocks ---------------------------------------------

const scratch = new Object3D();

function paint(geometry, colour) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new Color(colour);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new BufferAttribute(data, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Collects painted shapes and turns them into one mesh. */
class Kit {
  parts = [];
  put(geometry, colour, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    scratch.position.set(x, y, z);
    scratch.rotation.set(rx, ry, rz, 'YXZ');
    scratch.scale.set(sx, sy, sz);
    scratch.updateMatrix();
    this.parts.push(paint(geometry, colour).applyMatrix4(scratch.matrix));
    return this;
  }
  box(w, h, d, colour, x, y, z, ry, rx, rz) {
    return this.put(new BoxGeometry(w, h, d), colour, x, y, z, ry, rx, rz);
  }
  post(r, h, colour, x, y, z) {
    return this.put(new CylinderGeometry(r, r, h, 6), colour, x, y + h / 2, z);
  }
  mesh(material) {
    const mesh = new Mesh(mergeGeometries(this.parts), material);
    this.parts.forEach((part) => part.dispose());
    return mesh;
  }
}

/** Puts a finished object beside the road, turned to face along it. */
function park(object, s, side, turn = 0) {
  const p = at(s, side);
  object.position.set(p.x, 0, p.z);
  object.rotation.y = p.heading + turn;
  object.updateMatrixWorld();
  object.matrixAutoUpdate = false;
  return object;
}

function drawn(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const FONT = '900 {}px Overpass, sans-serif';
const font = (ctx, px) => (ctx.font = FONT.replace('{}', px));

function ribbon(from, to, side, width, y, step = 2) {
  const position = [];
  for (let s = from; s < to - 0.001; s += step) {
    const e = Math.min(to, s + step);
    const [a, b, c, d] = [at(s, side - width / 2), at(s, side + width / 2), at(e, side - width / 2), at(e, side + width / 2)];
    position.push(a.x, y, a.z, b.x, y, b.z, c.x, y, c.z, b.x, y, b.z, d.x, y, d.z, c.x, y, c.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

function buildRoad(material) {
  const kit = new Kit();
  kit.put(ribbon(0, LENGTH - 21, 0, 10, 0.02), K2);
  for (const side of [-4.5, 4.5]) kit.put(ribbon(0, LENGTH - 22, side, 0.18, 0.05), W);
  for (let s = 2; s < LENGTH - 25; s += 6) kit.put(ribbon(s, s + 3, 0, 0.26, 0.05, 1.5), Y);
  return kit.mesh(material);
}

// --- Landmarks ----------------------------------------------------------------

function buildHills(material) {
  const kit = new Kit();
  const random = randomiser(7);
  const lump = new IcosahedronGeometry(1, 1);
  for (let s = -20; s < 380; s += 15) {
    for (const dir of [-1, 1]) {
      const near = at(s + random() * 10, dir * (46 + random() * 26));
      const size = 14 + random() * 14;
      kit.put(lump.clone(), random() > 0.45 ? G : random() > 0.5 ? GL : GD, near.x, -size * 0.32, near.z, random() * 6, 0, 0, size * 1.5, size * 0.72, size);
      if (random() > 0.35) {
        const far = at(s + random() * 14, dir * (100 + random() * 50));
        const h = 24 + random() * 32;
        kit.put(new ConeGeometry(1, 1, 5), random() > 0.5 ? S : AD, far.x, h * 0.42, far.z, random() * 6, 0, 0, h * 1.05, h, h * 0.95);
      }
    }
  }
  return kit.mesh(material);
}

/** Trees keep clear of anything that has to be seen. */
const CLEAR = [[196, 252], [284, 330], [360, 500], [548, LENGTH + 40]];

function buildTrees(material, count) {
  const kit = new Kit();
  kit.post(0.22, 1.4, AD, 0, 0, 0);
  kit.put(new ConeGeometry(1.7, 3.2, 6), GD, 0, 2.7, 0);
  kit.put(new ConeGeometry(1.25, 2.8, 6), G, 0, 4.4, 0, 0.5);
  const tree = kit.mesh(material);
  const trees = new InstancedMesh(tree.geometry, material, count);
  const random = randomiser(21);
  let placed = 0;
  while (placed < count) {
    const s = random() * LENGTH;
    if (CLEAR.some(([a, b]) => s > a && s < b)) continue;
    const side = (random() > 0.5 ? 1 : -1) * (9 + random() ** 1.6 * 34);
    // The headline stands over the left of the first view.
    if (s < 175 && side < 0 && side > -30) continue;
    if (s < 62 && side < 24) continue;
    const p = at(s, side);
    scratch.position.set(p.x, 0, p.z);
    scratch.rotation.set(0, random() * 6, 0);
    scratch.scale.setScalar(0.7 + random() * 1.1);
    scratch.updateMatrix();
    trees.setMatrixAt(placed++, scratch.matrix);
  }
  trees.frustumCulled = false;
  return trees;
}

/** Mile markers on the trip stretch: each shows a distance and what it is worth. */
function buildMarkers(material, rate, label) {
  const group = new Group();
  const stops = [5, 10, 20, 40, 60, 80];
  const cell = 256;
  const texture = drawn(cell * stops.length, cell, (ctx, w, h) => {
    ctx.fillStyle = Y;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = K;
    ctx.textAlign = 'center';
    stops.forEach((miles, i) => {
      const x = cell * (i + 0.5);
      ctx.fillRect(cell * i, 0, 8, h);
      font(ctx, 78);
      ctx.fillText(`${miles} mi`, x, 104);
      font(ctx, 62);
      ctx.fillText(label(miles * rate), x, 196);
    });
  });
  const posts = new Kit();
  const plates = [];
  stops.forEach((_, i) => {
    const p = at(92 + i * 13, 6.6);
    posts.put(new CylinderGeometry(0.09, 0.09, 2.2, 6), M2, p.x, 1.1, p.z);
    const plate = new PlaneGeometry(2.3, 2.3);
    const uv = plate.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / stops.length);
    scratch.position.set(p.x, 3, p.z);
    scratch.rotation.set(0, p.heading - 0.25, 0);
    scratch.scale.setScalar(1);
    scratch.updateMatrix();
    plates.push(plate.applyMatrix4(scratch.matrix));
  });
  group.add(posts.mesh(material), new Mesh(mergeGeometries(plates), new MeshBasicMaterial({ map: texture, side: DoubleSide })));
  return group;
}

function buildFuelStop(material) {
  const k = new Kit();
  k.box(17, 0.12, 13, M, 0, 0.06, 0);
  for (const z of [-4, 4]) k.box(0.5, 5, 0.5, M2, 1.5, 2.5, z);
  k.box(9, 0.7, 11.5, K, 1.5, 5.3, 0).box(9.3, 0.55, 11.8, Y, 1.5, 5.9, 0);
  for (const z of [-2.6, 2.6]) {
    k.box(1.5, 0.3, 2, M2, 1.5, 0.25, z).box(1, 2.2, 1.3, R, 1.5, 1.5, z).box(1.06, 0.6, 0.9, C, 1.5, 2, z).box(1.06, 0.4, 0.4, A, 1.5, 1.1, z);
  }
  k.box(6, 4, 11, W, 10.5, 2, 0).box(6.4, 0.5, 11.4, K, 10.5, 4.2, 0).box(0.1, 1.8, 6, K2, 7.45, 2, -1.4).box(0.12, 2.9, 1.5, AD, 7.45, 1.5, 4);
  k.box(0.35, 8, 0.35, M2, -5.5, 4, 8).box(0.5, 3, 2.6, Y, -5.5, 7.4, 8).box(0.56, 0.5, 1.9, K, -5.5, 8, 8).box(0.56, 0.35, 1.5, K, -5.5, 7.1, 8);
  return k.mesh(material);
}

/** Overhead gantry with the three official rates, taken from the app's own table. */
function buildGantry(material, signs) {
  const group = new Group();
  const k = new Kit();
  for (const x of [-9, 9]) k.box(0.5, 9.4, 0.5, M2, x, 4.7, 0);
  k.box(18.5, 0.35, 0.35, M2, 0, 9.2, 0).box(18.5, 0.35, 0.35, M2, 0, 6.1, 0);
  const w = 512, h = 380;
  const texture = drawn(w * 3, h, (ctx) => {
    signs.forEach(({ name, rate, unit }, i) => {
      const x = i * w;
      ctx.fillStyle = G;
      ctx.fillRect(x, 0, w, h);
      ctx.strokeStyle = W;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.roundRect(x + 16, 16, w - 32, h - 32, 26);
      ctx.stroke();
      ctx.fillStyle = W;
      ctx.textAlign = 'center';
      font(ctx, 58);
      ctx.fillText(name, x + w / 2, 102);
      font(ctx, 156);
      ctx.fillText(rate, x + w / 2, 244);
      font(ctx, 52);
      ctx.fillText(unit, x + w / 2, 320);
    });
  });
  const panel = new PlaneGeometry(16.8, 4.15);
  const face = new Mesh(panel, new MeshBasicMaterial({ map: texture }));
  face.position.set(0, 7.7, 0.32);
  k.box(17, 4.3, 0.2, K2, 0, 7.7, 0.1);
  group.add(k.mesh(material), face);
  return group;
}

function buildCity(material, glow) {
  const group = new Group();
  const walls = new Kit();
  const lights = new Kit();
  const random = randomiser(99);
  const pane = new PlaneGeometry(0.75, 1.05);
  for (let s = 366; s < 500; s += 11.5) {
    for (const dir of [-1, 1]) {
      for (const row of [0, 1]) {
        const w = 8 + random() * 3, d = 9 + random() * 2, h = (row ? 20 : 9) + random() * (row ? 22 : 15);
        const p = at(s + random() * 2, dir * (19 + row * 15 + random() * 3));
        walls.box(w, h, d, random() > 0.5 ? N2 : K2, p.x, h / 2, p.z, p.heading);
        if (random() > 0.6) walls.box(w * 0.4, 2.4, d * 0.4, N2, p.x, h + 1.2, p.z, p.heading);
        // Windows on the two sides you can see: facing the road, and facing the oncoming car.
        const cos = Math.cos(p.heading), sin = Math.sin(p.heading);
        const window = (lx, y, lz, ry) => lights.put(pane.clone(), random() > 0.3 ? Y : A, p.x + lx * cos + lz * sin, y, p.z - lx * sin + lz * cos, p.heading + ry);
        for (let y = 2.2; y < h - 1.2; y += 2.1) {
          for (let z = -d / 2 + 1.4; z < d / 2 - 0.8; z += 1.9) if (random() > 0.52) window((-dir * w) / 2 - dir * 0.04, y, z, dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          for (let x = -w / 2 + 1.4; x < w / 2 - 0.8; x += 1.9) if (random() > 0.56) window(x, y, d / 2 + 0.04, 0);
        }
      }
    }
  }
  for (let s = 356; s < 540; s += 18) {
    for (const dir of [-1, 1]) {
      const p = at(s + (dir > 0 ? 9 : 0), dir * 6.4);
      const arm = at(s + (dir > 0 ? 9 : 0), dir * 5);
      walls.put(new CylinderGeometry(0.1, 0.14, 6.4, 6), M2, p.x, 3.2, p.z);
      walls.box(1.7, 0.14, 0.14, M2, (p.x + arm.x) / 2, 6.35, (p.z + arm.z) / 2, p.heading);
      lights.box(0.9, 0.14, 0.4, C, arm.x, 6.24, arm.z, p.heading);
    }
  }
  group.add(walls.mesh(material), lights.mesh(glow));
  return group;
}

function receiptTexture() {
  return drawn(160, 240, (ctx, w, h) => {
    ctx.fillStyle = W;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - 14);
    for (let i = 8; i >= 0; i--) ctx.lineTo((w / 8) * i, i % 2 ? h : h - 14);
    ctx.fill();
    ctx.fillStyle = K;
    ctx.fillRect(28, 22, 104, 20);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = M2;
      ctx.fillRect(18, 66 + i * 22, 66 - (i % 3) * 12, 9);
      ctx.fillRect(112, 66 + i * 22, 30, 9);
    }
    ctx.fillStyle = G;
    ctx.fillRect(18, 186, 50, 20);
    ctx.fillRect(98, 186, 44, 20);
  });
}

/** The finished report, on a billboard over the city street. */
function buildBillboard(material) {
  const group = new Group();
  const k = new Kit();
  for (const x of [-2.6, 2.6]) k.box(0.45, 6, 0.45, M2, x, 3, -0.3);
  k.box(8, 9.6, 0.4, K, 0, 9.4, -0.25);
  const texture = drawn(512, 620, (ctx, w, h) => {
    ctx.fillStyle = W;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = Y;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillStyle = K;
    font(ctx, 52);
    ctx.fillText('Tax year 2026', 36, 92);
    const rows = [['Business miles', '8,412'], ['Mileage', '$6,217.90'], ['Receipts', '$2,840.15']];
    rows.forEach(([a, b], i) => {
      const y = 176 + i * 74;
      ctx.fillStyle = K;
      ctx.textAlign = 'left';
      ctx.font = '400 32px Overpass, sans-serif';
      ctx.fillText(a, 36, y);
      ctx.textAlign = 'right';
      font(ctx, 34);
      ctx.fillText(b, w - 36, y);
      ctx.fillStyle = M;
      ctx.fillRect(36, y + 22, w - 72, 3);
    });
    ctx.fillStyle = G;
    ctx.fillRect(36, 410, w - 72, 168);
    ctx.fillStyle = W;
    ctx.textAlign = 'left';
    font(ctx, 32);
    ctx.fillText('Total deductions', 60, 464);
    font(ctx, 78);
    ctx.fillText('$9,058.05', 58, 546);
  });
  const face = new Mesh(new PlaneGeometry(7.4, 8.96), new MeshBasicMaterial({ map: texture }));
  face.position.set(0, 9.4, 0);
  group.add(k.mesh(material), face);
  return group;
}

function buildHome(material, glow) {
  const group = new Group();
  const k = new Kit();
  // The car comes in along -z and stops inside the garage, whose door faces +z.
  k.box(9, 0.1, 9, M2, 0, 0.03, 10.4).box(1.6, 0.1, 4.5, M2, 6.2, 0.03, 7.8).box(3, 0.1, 1.6, M2, 4.6, 0.03, 9.4);
  // Garden: pines behind, round shrubs in front.
  for (const [x, z, size] of [[-7.5, -4, 1.5], [-11, 1, 1.15], [-6.4, -9, 1.9], [2, -9, 2], [15.5, -3, 1.7], [17.5, 4, 1.2]]) {
    k.post(0.24 * size, 1.4 * size, AD, x, 0, z);
    k.put(new ConeGeometry(1.9 * size, 3.4 * size, 6), GD, x, 2.8 * size, z).put(new ConeGeometry(1.4 * size, 3 * size, 6), G, x, 4.7 * size, z, 0.5);
  }
  for (const [x, z, size] of [[8.2, 6.6, 0.7], [9.8, 6.7, 0.85], [11.5, 6.6, 0.75], [4.1, 6.7, 0.5]]) k.put(new IcosahedronGeometry(size, 1), GL, x, size * 0.6, z);
  const wall = (w, h, d, x, y, z) => k.box(w, h, d, W, x, y, z);
  wall(0.4, 4, 9, -3.4, 2, 1.5);
  wall(0.4, 4, 9, 3.4, 2, 1.5);
  wall(7.2, 4, 0.4, 0, 2, -2.8);
  k.box(7.2, 1, 0.4, W, 0, 3.7, 6);
  k.box(7.6, 0.4, 9.8, K, 0, 4.35, 1.5);
  k.box(6.4, 0.06, 8.6, K2, 0, 0.06, 1.6).box(1.6, 1.8, 0.5, R, -2.2, 1, -2.3).box(2.6, 0.12, 0.6, AD, 1.6, 2.3, -2.3);
  // House beside it, with a pitched roof.
  wall(9, 5, 9, 8.2, 2.5, 1);
  const gable = new Shape();
  gable.moveTo(-5.2, 0);
  gable.lineTo(0, 3.6);
  gable.lineTo(5.2, 0);
  k.put(new ExtrudeGeometry(gable, { depth: 10, bevelEnabled: false }), K, 8.2, 5, -4);
  k.box(1.5, 3, 0.2, AD, 6.2, 1.5, 5.55).box(0.9, 2, 0.9, K, 10.6, 7.6, 0);
  k.box(0.14, 1.2, 0.14, M2, -5.4, 0.6, 9).box(0.6, 0.55, 0.95, R, -5.4, 1.4, 9);
  const lights = new Kit();
  lights.box(2.1, 1.7, 0.1, Y, 9.6, 2.9, 5.55).box(0.1, 1.7, 0.12, K, 9.6, 2.9, 5.62);
  const lamp = new Kit();
  lamp.box(2.4, 0.1, 0.4, C, 0, 4.05, 1.5);
  const lampMaterial = new MeshBasicMaterial({ vertexColors: true });
  const door = new Kit();
  for (let i = 0; i < 4; i++) door.box(6.5, 0.8, 0.14, i % 2 ? M : C, 0, 0.4 + i * 0.8, 0);
  const doorMesh = door.mesh(material);
  doorMesh.position.set(0, 3.2, 5.85);
  group.add(k.mesh(material), lights.mesh(glow), lamp.mesh(lampMaterial), doorMesh);
  group.userData = { door: doorMesh, lamp: lampMaterial };
  return group;
}

function buildCar(material, glow) {
  const car = new Group();
  const k = new Kit();
  const solid = (points, width, colour, bevel = 0.05) => {
    const shape = new Shape();
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    const g = new ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
    // Drawn from the side, front to the right; turned so the front faces -z.
    k.put(g, colour, -(width / 2 - bevel), 0, 0, Math.PI / 2);
  };
  solid([[-1.98, 0.42], [-2.02, 0.92], [-1.8, 1.06], [0.85, 1.04], [1.75, 0.9], [2.0, 0.74], [2.02, 0.42]], 1.78, Y);
  solid([[-1.72, 1.04], [-1.2, 1.6], [0.12, 1.62], [0.92, 1.04]], 1.52, K, 0.03);
  solid([[-1.26, 1.58], [-1.12, 1.7], [0.02, 1.71], [0.2, 1.6]], 1.56, Y, 0.03);
  k.box(1.86, 0.22, 4.1, K, 0, 0.36, 0);
  k.box(1.58, 0.6, 0.12, Y, 0, 1.3, 0.55);
  for (const x of [-1, 1]) k.box(0.22, 0.16, 0.16, K, x * 1.0, 1.12, -0.62).box(0.05, 0.05, 0.3, K, x * 0.9, 0.92, 0.35);
  k.box(0.6, 0.18, 0.06, W, 0, 0.66, 2.05);
  const lights = new Kit();
  for (const x of [-0.66, 0.66]) lights.box(0.36, 0.2, 0.08, R, x, 0.84, 2.0).box(0.36, 0.18, 0.1, C, x, 0.78, -1.98);

  const wheel = new Kit();
  wheel.put(new CylinderGeometry(0.38, 0.38, 0.26, 14), K, 0, 0, 0, 0, 0, Math.PI / 2);
  wheel.put(new CylinderGeometry(0.25, 0.25, 0.28, 10), K2, 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    wheel.box(0.3, 0.24, 0.07, M, 0, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, a);
  }
  const wheels = new InstancedMesh(wheel.mesh(material).geometry, material, 4);
  wheels.frustumCulled = false;

  // Headlight beams: flat wedges lying just above the road.
  const beam = new BufferGeometry();
  beam.setAttribute('position', new Float32BufferAttribute([-0.7, 0.09, -2.1, 0.7, 0.09, -2.1, 3.4, 0.09, -15, -0.7, 0.09, -2.1, 3.4, 0.09, -15, -3.4, 0.09, -15], 3));
  // Added to the road's own colour and fading to nothing at the far end.
  const lit = new Color(C), dark = [0, 0, 0], near = [lit.r, lit.g, lit.b];
  beam.setAttribute('color', new Float32BufferAttribute([...near, ...near, ...dark, ...near, ...dark, ...dark], 3));
  const beams = new Mesh(beam, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }));

  const body = new Group();
  body.add(k.mesh(material), lights.mesh(glow));
  car.add(body, wheels, beams);
  return { car, body, wheels, beams };
}

// --- Light through the day ------------------------------------------------------

const HOURS = [
  { s: 0, sky: '#FFE07A', sun: '#FFF1C4', power: 2.5, fill: 1.55, night: 0 },
  { s: 150, sky: '#FFD15C', sun: '#FFE7A6', power: 2.5, fill: 1.45, night: 0 },
  { s: 236, sky: '#F9AE35', sun: '#FFC76B', power: 2.3, fill: 1.25, night: 0.05 },
  { s: 316, sky: '#C9741C', sun: '#FFA64A', power: 1.6, fill: 1.0, night: 0.35 },
  { s: 372, sky: '#4A2C14', sun: '#E8903C', power: 0.7, fill: 0.85, night: 0.8 },
  { s: 410, sky: '#1D1914', sun: '#FFF3D1', power: 0.45, fill: 0.8, night: 1 },
  { s: 520, sky: '#1D1914', sun: '#FFF3D1', power: 0.5, fill: 0.85, night: 1 },
  { s: 600, sky: '#1D1914', sun: '#FFE2A8', power: 1.5, fill: 1.25, night: 1 },
  { s: 900, sky: '#1D1914', sun: '#FFE2A8', power: 1.5, fill: 1.25, night: 1 },
].map((hour) => ({ ...hour, sky: new Color(hour.sky), sun: new Color(hour.sun) }));

// --- Camera -------------------------------------------------------------------------

/** Camera seat per road position: behind, right of and above the car, and where it looks. */
const SHOTS = [
  { s: 40, back: 10.5, side: 4.2, up: 2.6, ahead: 7, lift: 2.2 },
  { s: 84, back: 9, side: -4.5, up: 3, ahead: 7, lift: 1.7 },
  { s: 172, back: 9.5, side: -5, up: 3.4, ahead: 8, lift: 1.7 },
  { s: 212, back: 9.5, side: -8, up: 3.6, ahead: 3, lift: 2 },
  { s: 236, back: 6.5, side: -10.5, up: 3.8, ahead: 1.5, lift: 2 },
  { s: 284, back: 12, side: 2, up: 2.2, ahead: 14, lift: 4 },
  { s: 305, back: 11, side: -1.5, up: 2.6, ahead: 14, lift: 3.8 },
  { s: 392, back: 11, side: 3, up: 3.2, ahead: 12, lift: 4.6 },
  { s: 458, back: 10, side: -3, up: 3, ahead: 14, lift: 5.4 },
  { s: 545, back: 13, side: 7, up: 6, ahead: 10, lift: 1.6 },
  { s: LENGTH - 9.2, back: 28, side: 3, up: 5.6, ahead: 1, lift: 4.2, pan: 4 },
];

function blend(keys, s) {
  let i = 0;
  while (i < keys.length - 2 && s > keys[i + 1].s) i++;
  const k = smoothstep(span(s, keys[i].s, keys[i + 1].s), 0, 1);
  return [keys[i], keys[i + 1], k];
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ small: boolean, markerRate: number, money: (value: number) => string, signs: { name: string, rate: string, unit: string }[] }} options
 */
export function createWorld(canvas, { small, markerRate, money, signs }) {
  const renderer = new WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance', stencil: false });
  const maxRatio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.35);
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio);

  const scene = new Scene();
  const sky = new Color();
  scene.background = sky;
  scene.fog = new Fog(0, 40, 215);
  const camera = new PerspectiveCamera(42, 1, 0.5, 420);

  const material = new MeshLambertMaterial({ vertexColors: true });
  const glow = new MeshBasicMaterial({ vertexColors: true });
  const still = (object) => {
    object.traverse((child) => {
      child.updateMatrix();
      child.matrixAutoUpdate = false;
    });
    scene.add(object);
    return object;
  };

  const hemisphere = new HemisphereLight(W, S, 1.4);
  const sunlight = new DirectionalLight(W, 2.4);
  scene.add(hemisphere, sunlight, sunlight.target);

  // Two greens of the same family; the night colour is mixed in below.
  const groundDay = new Color(GL), groundNight = new Color('#1C2A1C');
  const ground = new Mesh(new PlaneGeometry(900, 1100), new MeshLambertMaterial({ color: GL }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.06, -280);
  still(ground);
  still(buildRoad(material));
  still(buildHills(material));
  const trees = buildTrees(material, small ? 150 : 300);
  still(trees);
  still(buildMarkers(material, markerRate, money));
  const fuel = park(buildFuelStop(material), 232, 14.5);
  scene.add(fuel);
  scene.add(park(buildGantry(material, signs), 330, 0));
  still(buildCity(material, glow));
  const billboard = park(buildBillboard(material), 486, -0.5);
  billboard.position.y = 0;
  scene.add(billboard);
  const home = buildHome(material, glow);
  {
    const end = at(LENGTH - 8);
    home.position.set(end.x, 0, end.z);
    home.rotation.y = end.heading;
  }
  scene.add(home);

  const { car, body, wheels, beams } = buildCar(material, glow);
  scene.add(car);

  const sun = new Mesh(new CircleGeometry(30, 40), new MeshBasicMaterial({ color: A, fog: false }));
  const moon = new Mesh(new CircleGeometry(9, 28), new MeshBasicMaterial({ color: C, fog: false, transparent: true, opacity: 0 }));
  const random = randomiser(5);
  const starPosition = [];
  for (let i = 0; i < 160; i++) {
    const a = random() * Math.PI * 2, e = 0.08 + random() * 0.9;
    starPosition.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380);
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new Float32BufferAttribute(starPosition, 3));
  const stars = new Points(starGeometry, new PointsMaterial({ color: C, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  stars.frustumCulled = false;
  scene.add(sun, moon, stars);

  // Receipts: out of the fuel stop into the car, and later from the car up to the report.
  const RECEIPTS = 12;
  const receipts = new InstancedMesh(new PlaneGeometry(0.95, 1.42), new MeshBasicMaterial({ map: receiptTexture(), side: DoubleSide, alphaTest: 0.5 }), RECEIPTS);
  receipts.frustumCulled = false;
  scene.add(receipts);
  const pump = new Vector3(0, 2.6, 0).applyMatrix4(fuel.matrixWorld);
  const report = new Vector3(0, 9.4, 0.4).applyMatrix4(billboard.matrixWorld);
  const hidden = new Matrix4().makeScale(0, 0, 0);

  function fly(progress, from, to, height, swap) {
    let any = false;
    for (let i = 0; i < RECEIPTS; i++) {
      const u = span(progress, (i / RECEIPTS) * 0.62, (i / RECEIPTS) * 0.62 + 0.38);
      if (u <= 0 || u >= 1) {
        receipts.setMatrixAt(i, hidden);
        continue;
      }
      any = true;
      const e = u * u * (3 - 2 * u);
      const sway = Math.sin(u * 7 + i * 2.1) * (1 - e) * 1.5;
      scratch.position.set(lerp(from.x, to.x, e) + sway, lerp(from.y, to.y, e) + Math.sin(e * Math.PI) * (height + (i % 3) * 0.8), lerp(from.z, to.z, e) + Math.cos(u * 5 + i) * (1 - e));
      scratch.rotation.set(Math.sin(u * 6 + i) * 0.6, at(state.s).heading + Math.sin(u * 4 + i * 1.7) * 0.9 - (swap ? 0 : 0.9), Math.sin(u * 5 + i * 2) * 0.5);
      scratch.scale.setScalar(Math.min(1, u * 7, (1 - u) * 5) * (swap ? 1.35 : 1.15));
      scratch.updateMatrix();
      receipts.setMatrixAt(i, scratch.matrix);
    }
    receipts.visible = any;
    receipts.instanceMatrix.needsUpdate = true;
  }

  const state = { s: STOPS.start, shift: 0, rise: 0, receipts: 0, report: 0, parked: 0, pointerX: 0, pointerY: 0, speed: 0 };
  const eye = new Vector3(), look = new Vector3(), inCar = new Vector3();
  let width = 0, height = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Narrow screens need a wider lens to keep the car and its surroundings in view.
    camera.fov = camera.aspect < 0.8 ? 58 : camera.aspect < 1.3 ? 50 : 42;
  }

  function render() {
    const { s } = state;
    const here = at(s, 2.2 * (1 - span(s, LENGTH - 60, LENGTH - 24)));

    const [h0, h1, hk] = blend(HOURS, s);
    sky.lerpColors(h0.sky, h1.sky, hk);
    scene.fog.color.copy(sky);
    sunlight.color.lerpColors(h0.sun, h1.sun, hk);
    sunlight.intensity = lerp(h0.power, h1.power, hk);
    hemisphere.intensity = lerp(h0.fill, h1.fill, hk);
    const night = lerp(h0.night, h1.night, hk);
    ground.material.color.lerpColors(groundDay, groundNight, night);
    hemisphere.groundColor.set(S).lerp(sky, night * 0.7);

    car.position.set(here.x, 0, here.z);
    car.rotation.y = here.heading;
    // The body squats a little under power and dips under braking.
    body.rotation.x = clamp(state.speed * 0.0011, -0.035, 0.035);
    for (let i = 0; i < 4; i++) {
      scratch.position.set(i % 2 ? 0.84 : -0.84, 0.38, i < 2 ? -1.28 : 1.25);
      scratch.rotation.set(-s / 0.38, 0, 0);
      scratch.scale.setScalar(1);
      scratch.updateMatrix();
      wheels.setMatrixAt(i, scratch.matrix);
    }
    wheels.instanceMatrix.needsUpdate = true;
    beams.material.opacity = 0.55 * smoothstep(night, 0.3, 0.9) * (1 - state.parked);
    beams.visible = beams.material.opacity > 0.01;

    home.userData.door.position.y = 3.2 * (1 - state.parked);
    home.userData.lamp.color.setScalar(1 - 0.8 * state.parked);

    inCar.set(here.x, 1.5, here.z);
    if (s < 300) fly(state.receipts, pump, inCar, 2.6, false);
    else fly(state.report, inCar, report, 1.2, true);

    const [a, b, k] = blend(SHOTS, s);
    const back = lerp(a.back, b.back, k), side = lerp(a.side, b.side, k) * (small ? 0.45 : 1) + state.pointerX * 0.9;
    const up = lerp(a.up, b.up, k) - state.pointerY * 0.5, ahead = lerp(a.ahead, b.ahead, k), lift = lerp(a.lift, b.lift, k);
    const pan = lerp(a.pan ?? 0, b.pan ?? 0, k) * (small ? 0.4 : 1);
    const rx = -here.tz, rz = here.tx;
    eye.set(here.x - here.tx * back + rx * side, up, here.z - here.tz * back + rz * side);
    look.set(here.x + here.tx * ahead + rx * pan, lift, here.z + here.tz * ahead + rz * pan);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.setViewOffset(width, height, -state.shift * width, -state.rise * height, width, height);

    sunlight.target.position.set(here.x, 0, here.z);
    sunlight.position.set(here.x - 40, 60, here.z + 45);
    sun.position.set(eye.x - 34, lerp(34, -36, span(s, 60, 350)), eye.z - 330);
    sun.visible = s < 350;
    moon.position.set(eye.x + 95, 122, eye.z - 330);
    moon.material.opacity = stars.material.opacity = smoothstep(night, 0.6, 1);
    moon.visible = stars.visible = night > 0.6;
    stars.position.set(eye.x, 0, eye.z);

    renderer.render(scene, camera);
  }

  // Lower the resolution if this computer cannot keep up, and never raise it again.
  let slow = 0, counted = 0;
  function pace(ms) {
    if (ms > 250) return;
    counted++;
    if (ms > 24) slow++;
    if (counted < 45) return;
    if (slow > 16 && ratio > 0.7) {
      ratio = Math.max(0.7, ratio - 0.22);
      renderer.setPixelRatio(ratio);
      resize();
    }
    slow = counted = 0;
  }

  resize();
  return { state, render, resize, night: () => state.s > 360, pace, info: renderer.info, ratio: () => ratio, dispose: () => renderer.dispose() };
}
