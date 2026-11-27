// The ring course: eight golden rings down the valley, a light beacon
// over the next one, and the pass check. One clear job: the objective.

// three.js r149 UMD is loaded by index.html as a classic script;
// modules below read it off the global object.
const THREE = globalThis.THREE;
import { COURSE, RING_HEIGHTS, RING_RADIUS, COLORS } from './config.js';
import { heightAt } from './terrain.js';

export function ringCenters() {
  const centers = [];
  for (let i = 1; i <= 8; i += 1) {
    const wp = COURSE[i];
    centers.push(new THREE.Vector3(wp.x, heightAt(wp.x, wp.z) + RING_HEIGHTS[i - 1], wp.z));
  }
  return centers;
}

function ringNormal(i) {
  const a = COURSE[i];
  const b = COURSE[i + 1];
  const v = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
  return v;
}

export function buildRings(scene) {
  const centers = ringCenters();
  const group = new THREE.Group();
  const meshes = [];
  const gold = new THREE.MeshStandardMaterial({
    color: COLORS.ringGold,
    emissive: 0x8a5f00,
    emissiveIntensity: 0.9,
    metalness: 0.55,
    roughness: 0.35,
  });
  const geo = new THREE.TorusGeometry(RING_RADIUS, 1.4, 12, 42);
  centers.forEach((c, i) => {
    const mesh = new THREE.Mesh(geo, gold.clone());
    mesh.position.copy(c);
    const n = ringNormal(i);
    // Torus lies in the XY plane; face it along the course.
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    mesh.userData.index = i;
    group.add(mesh);
    meshes.push(mesh);
  });
  // Beacon: a soft gold column over the next ring, visible from far away.
  const beaconMat = new THREE.MeshBasicMaterial({
    color: COLORS.ringGold,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 320, 12, 1, true), beaconMat);
  scene.add(beacon);
  scene.add(group);
  return { centers, meshes, beacon, passed: centers.map(() => false) };
}

// Returns the index of a ring just flown through, or -1. A pass counts
// when the plane crosses the ring's plane inside its radius.
export function checkRingPass(course, prevPos, pos) {
  for (let i = 0; i < course.centers.length; i += 1) {
    if (course.passed[i]) continue;
    const c = course.centers[i];
    const n = ringNormal(i);
    const dPrev = prevPos.clone().sub(c).dot(n);
    const dNow = pos.clone().sub(c).dot(n);
    // The plane approaches from the -n side, so the dot product flips
    // from negative to positive as it threads the ring.
    if (dPrev < 0 && dNow >= 0) {
      const hit = pos.clone().sub(c);
      hit.addScaledVector(n, -dNow);
      if (hit.length() < RING_RADIUS * 0.92) {
        course.passed[i] = true;
        const m = course.meshes[i];
        m.material.color.setHex(COLORS.ringDone);
        m.material.emissive.setHex(0x0f7a26);
        return i;
      }
    }
  }
  return -1;
}

export function nextRingIndex(course) {
  return course.passed.findIndex((p) => !p);
}

export function updateBeacon(course) {
  const next = nextRingIndex(course);
  if (next === -1) {
    course.beacon.visible = false;
    return;
  }
  const c = course.centers[next];
  course.beacon.visible = true;
  course.beacon.position.set(c.x, c.y + 160, c.z);
}
