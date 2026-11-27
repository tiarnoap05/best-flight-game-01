// The Kestrel: a small red-and-white prop plane, built from primitives,
// plus its arcade flight model. One clear job: how the plane looks and
// how it flies (throttle, pitch, roll, lift, stall, landing rollout).

// three.js r149 UMD is loaded by index.html as a classic script;
// modules below read it off the global object.
const THREE = globalThis.THREE;
import { PHYSICS, COLORS } from './config.js';
import { heightAt } from './terrain.js';
import { clamp, lerp } from './random.js';

export function buildPlane() {
  const g = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: COLORS.planeRed });
  const white = new THREE.MeshLambertMaterial({ color: COLORS.planeWhite });
  const dark = new THREE.MeshLambertMaterial({ color: 0x222831 });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1b3a55 });

  // Fuselage: nose toward -Z.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 5.6, 12), red);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.7, 12), red);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0, -3.6);
  g.add(nose);
  // Canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8), glass);
  canopy.scale.set(0.9, 0.75, 1.7);
  canopy.position.set(0, 0.62, -1.2);
  g.add(canopy);
  // Main wings with red tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.24, 2.1), white);
  wing.position.set(0, -0.1, -0.4);
  g.add(wing);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 2.1), red);
    tip.position.set(sx * 5.05, -0.1, -0.4);
    g.add(tip);
  }
  // Tail: horizontal stabiliser + vertical fin.
  const tail = new THREE.Mesh(new THREE.BoxGeometry(4, 0.18, 1.3), white);
  tail.position.set(0, 0.15, 2.6);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.5), red);
  fin.position.set(0, 0.9, 2.5);
  g.add(fin);
  // Propeller: spinner + two blades, spins with throttle.
  const prop = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1, 10), white);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0, -4.6);
  prop.add(spinner);
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.1), dark);
    blade.rotation.z = a;
    blade.position.set(0, 0, -4.4);
    prop.add(blade);
  }
  g.add(prop);
  // Fixed landing gear.
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    strut.position.set(sx * 1.1, -0.9, -0.9);
    g.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.1, -1.45, -0.9);
    g.add(wheel);
  }
  // Navigation lights: red left, green right, white tail.
  const nav = (color, x, y, z) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshBasicMaterial({ color }));
    lamp.position.set(x, y, z);
    g.add(lamp);
  };
  nav(0xff2222, -5.5, -0.1, -0.4);
  nav(0x22ff66, 5.5, -0.1, -0.4);
  nav(0xffffff, 0, 0.15, 3.1);
  return { group: g, prop };
}

// Flight state, created fresh for every run.
export function newFlight() {
  return {
    pos: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    onGround: true,
    airborne: false,
    crashed: false,
    landed: false,
  };
}

export function forwardVector(yaw, pitch) {
  return new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}

// One physics step. input: { pitch: -1..1 (up positive), roll: -1..1
// (right positive), throttleTarget: 0..1, brake: bool }.
// Returns 'flying' | 'crashed' | 'landed' | 'rolling'.
export function stepFlight(f, input, dt, runway) {
  const P = PHYSICS;
  f.throttle = clamp(input.throttleTarget, 0, 1);
  const targetSpeed = P.minSpeed + f.throttle * (P.maxSpeed - P.minSpeed);
  f.speed += (targetSpeed - f.speed) * (1 - Math.exp(-dt * P.accelRate));
  if (input.brake) f.speed = Math.max(0, f.speed - 30 * dt);

  const stalled = f.speed < P.stallSpeed;
  const authority = stalled ? 0.45 : 1;
  const targetPitch = clamp(input.pitch * P.maxPitch, -P.maxPitch, P.maxPitch);
  const targetRoll = clamp(input.roll * P.maxRoll, -P.maxRoll, P.maxRoll);
  f.pitch += (targetPitch - f.pitch) * (1 - Math.exp(-dt * 2.2 * authority));
  f.roll += (targetRoll - f.roll) * (1 - Math.exp(-dt * 3.2));
  if (!input.pitch) f.pitch *= 1 - 0.25 * dt;
  if (!input.roll) f.roll *= 1 - 0.9 * dt;
  f.yaw += f.roll * P.turnRate * (f.speed / P.cruiseSpeed) * dt;

  const fwd = forwardVector(f.yaw, f.pitch);
  let vy = fwd.y * f.speed;
  if (stalled && !f.onGround) vy -= (P.stallSpeed - f.speed) * P.stallSink;
  f.pos.x += fwd.x * f.speed * dt;
  f.pos.z += fwd.z * f.speed * dt;
  f.pos.y += vy * dt;

  const ground = heightAt(f.pos.x, f.pos.z);
  const overRunway =
    Math.abs(f.pos.x - runway.x) < runway.halfWidth &&
    f.pos.z > runway.zMin &&
    f.pos.z < runway.zMax;

  if (f.onGround) {
    // Rolling on the strip: stick to the tarmac, bleed speed.
    f.pos.y = ground + P.groundLevel;
    f.pitch = 0;
    f.roll *= 1 - 2 * dt;
    if (f.speed > P.rolloutSpeed) f.speed -= 14 * dt;
    if (f.airborne && f.speed < P.rolloutSpeed) return 'landed';
    if (f.speed > P.stallSpeed + 6 && f.throttle > 0.55) {
      f.onGround = false; // rotate: lift off
      f.airborne = true;
      f.pos.y = ground + P.groundLevel + 0.5;
    }
    return 'rolling';
  }

  if (f.pos.y <= ground + P.groundLevel) {
    if (overRunway && f.speed < P.landingSpeed && Math.abs(f.pitch) < 0.25) {
      f.onGround = true;
      f.pos.y = ground + P.groundLevel;
      return 'rolling';
    }
    f.crashed = true;
    f.pos.y = ground + P.groundLevel;
    return 'crashed';
  }
  return 'flying';
}

export function applyFlightToMesh(mesh, prop, f, dt, time) {
  mesh.position.copy(f.pos);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = f.yaw;
  mesh.rotation.x = f.pitch;
  mesh.rotation.z = -f.roll;
  prop.rotation.z -= dt * (4 + f.throttle * 60);
  // Gentle idle bob on the ground, none in the air.
  if (f.onGround) mesh.position.y += Math.sin(time * 2) * 0.02;
}

export function headingDegrees(yaw) {
  return ((yaw * 180 / Math.PI) % 360 + 360) % 360;
}
