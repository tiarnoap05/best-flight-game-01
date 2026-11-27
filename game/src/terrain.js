// Procedural valley terrain, runway, trees and sky. One clear job: the
// world the plane flies over. heightAt is the single source of truth for
// both the rendered mesh and the collision check, so they can never drift.

// three.js r149 UMD is loaded by index.html as a classic script;
// modules below read it off the global object.
const THREE = globalThis.THREE;
import { COURSE, RUNWAY, COLORS } from './config.js';
import { noise2, fbm, clamp, lerp, smoothstep, mulberry32 } from './random.js';

const SEED = 20261126;

// Distance from (x, z) to the course polyline, plus the tangent there.
export function courseInfo(x, z) {
  let bestD = Infinity;
  let bestTx = 0;
  let bestTz = -1;
  for (let i = 0; i < COURSE.length - 1; i += 1) {
    const ax = COURSE[i].x;
    const az = COURSE[i].z;
    const bx = COURSE[i + 1].x;
    const bz = COURSE[i + 1].z;
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = clamp(t, 0, 1);
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestD) {
      bestD = d;
      const len = Math.sqrt(len2);
      bestTx = dx / len;
      bestTz = dz / len;
    }
  }
  return { distance: bestD, tx: bestTx, tz: bestTz };
}

// Ground height at any point. Valley floor near the course, ridges far out,
// flat tarmac on the runway rectangle.
export function heightAt(x, z) {
  const { distance: d } = courseInfo(x, z);
  const floor = 6 + 16 * fbm(x * 0.005, z * 0.005, SEED, 3);
  const ridge = smoothstep(120, 380, d) * (150 + 110 * fbm(x * 0.0015 + 11, z * 0.0015 + 5, SEED + 7, 3));
  const texture = 5 * fbm(x * 0.03, z * 0.03, SEED + 13, 2) * smoothstep(60, 160, d);
  let h = floor + ridge + texture;
  // Flatten the runway: full flat inside, feathered at the edges.
  const inX = smoothstep(RUNWAY.halfWidth + 26, RUNWAY.halfWidth, Math.abs(x - RUNWAY.x));
  const over = Math.max(RUNWAY.zMin - z, z - RUNWAY.zMax, 0);
  const inZ = 1 - smoothstep(0, 26, over);
  const flat = Math.min(inX, clamp(inZ, 0, 1));
  h = lerp(h, RUNWAY.height, flat);
  return h;
}

function groundColor(x, z, h) {
  const { distance: d } = courseInfo(x, z);
  const slope = Math.abs(heightAt(x + 3, z) - h) + Math.abs(heightAt(x, z + 3) - h);
  const n = noise2(x * 0.02, z * 0.02, SEED + 21);
  const c = new THREE.Color();
  if (h > 150 || slope > 9) {
    c.setHex(COLORS.rock);
  } else if (h > 120) {
    c.setHex(COLORS.snow);
    c.lerp(new THREE.Color(COLORS.rock), clamp((150 - h) / 30, 0, 1) * 0.7);
  } else if (d < 90) {
    c.setHex(COLORS.grass);
    c.lerp(new THREE.Color(COLORS.dryGrass), n * 0.55);
  } else {
    c.setHex(COLORS.dryGrass);
    c.lerp(new THREE.Color(COLORS.grass), n * 0.4);
  }
  if (h < 10 && d < 60) c.lerp(new THREE.Color(COLORS.sand), 0.35 * (1 - h / 10));
  return c;
}

function buildSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#2f6fc4');
  g.addColorStop(0.55, '#7fb2e2');
  g.addColorStop(0.8, '#cfe4f7');
  g.addColorStop(1, '#e8f1f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTerrain(scene) {
  scene.background = buildSkyTexture();
  scene.fog = new THREE.Fog(COLORS.fog, 420, 2400);

  const sun = new THREE.DirectionalLight(0xfff2d8, 1.25);
  sun.position.set(500, 700, 300);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x8a7a5a, 0.95));

  // Heightfield: 3000 x 3000 centred on the valley (z -2500..500).
  const size = 3000;
  const seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 1000;
    const h = heightAt(x, z);
    pos.setY(i, h);
    pos.setZ(i, z);
    const c = groundColor(x, z, h);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  ground.position.set(0, 0, 0);
  scene.add(ground);

  buildRunway(scene);
  buildTrees(scene);
  buildClouds(scene);
  return { heightAt };
}

function buildRunway(scene) {
  const g = new THREE.Group();
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.halfWidth * 2, RUNWAY.zMax - RUNWAY.zMin),
    new THREE.MeshLambertMaterial({ color: 0x2e3238 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, RUNWAY.height + 0.15, (RUNWAY.zMin + RUNWAY.zMax) / 2);
  g.add(strip);
  // Centreline dashes.
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  for (let z = RUNWAY.zMin + 18; z < RUNWAY.zMax - 10; z += 24) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 12), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, RUNWAY.height + 0.3, z);
    g.add(dash);
  }
  // Threshold bars at both ends.
  for (const zEnd of [RUNWAY.zMin + 6, RUNWAY.zMax - 6]) {
    for (let dx = -9; dx <= 9; dx += 6) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), dashMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(RUNWAY.x + dx, RUNWAY.height + 0.3, zEnd);
      g.add(bar);
    }
  }
  // Edge lights: small warm lamps, shaded like the rest of the scene.
  const lightMat = new THREE.MeshLambertMaterial({ color: 0xffc861, emissive: 0x553a00 });
  for (let z = RUNWAY.zMin + 8; z <= RUNWAY.zMax - 8; z += 28) {
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lightMat);
      lamp.position.set(RUNWAY.x + sx * (RUNWAY.halfWidth + 1.5), RUNWAY.height + 0.5, z);
      g.add(lamp);
    }
  }
  // Windsock on a pole beside the strip.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 8),
    new THREE.MeshLambertMaterial({ color: 0xdddddd }),
  );
  pole.position.set(RUNWAY.halfWidth + 10, RUNWAY.height + 4.5, 40);
  g.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.5, 10, 1, true),
    new THREE.MeshLambertMaterial({ color: 0xff7a1a, side: THREE.DoubleSide }),
  );
  sock.rotation.z = Math.PI / 2 - 0.35;
  sock.position.set(RUNWAY.halfWidth + 12.4, RUNWAY.height + 8.4, 40);
  g.add(sock);
  scene.add(g);
}

function buildTrees(scene) {
  const rng = mulberry32(SEED + 55);
  const spots = [];
  let tries = 0;
  while (spots.length < 420 && tries < 6000) {
    tries += 1;
    const x = (rng() - 0.5) * 2800;
    const z = 400 - rng() * 2800;
    const { distance: d } = courseInfo(x, z);
    const h = heightAt(x, z);
    if (d < 70 || h > 70 || Math.abs(x) < RUNWAY.halfWidth + 12) continue;
    if (z > RUNWAY.zMax + 10 && z < 90 && Math.abs(x) < 40) continue;
    spots.push({ x, z, h, s: 0.7 + rng() * 0.9 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 4, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
  const canopyGeo = new THREE.ConeGeometry(3.2, 9, 8);
  const canopyMat = new THREE.MeshLambertMaterial({ color: 0x3e6b2f });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  spots.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    m.compose(v.set(s.x, s.h + 2 * s.s, s.z), q, sc.set(s.s, s.s, s.s));
    trunks.setMatrixAt(i, m);
    m.compose(v.set(s.x, s.h + (4 + 4.5) * s.s, s.z), q, sc.set(s.s, s.s, s.s));
    canopies.setMatrixAt(i, m);
  });
  scene.add(trunks);
  scene.add(canopies);
}

function buildClouds(scene) {
  const rng = mulberry32(SEED + 91);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 16; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p += 1) {
      const r = 14 + rng() * 22;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
      puff.position.set((rng() - 0.5) * 50, (rng() - 0.5) * 6, (rng() - 0.5) * 22);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set((rng() - 0.5) * 2400, 190 + rng() * 90, 300 - rng() * 2400);
    scene.add(cloud);
  }
}
