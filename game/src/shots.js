// Screenshot states: ?shot=start | play | runway | end (&seed=N).
// One clear job: place the plane and the camera deterministically so
// every screenshot is a real render of a fixed moment in the game.

// three.js r149 UMD is loaded by index.html as a classic script;
// modules below read it off the global object.
const THREE = globalThis.THREE;
import { COURSE } from './config.js';
import { heightAt } from './terrain.js';

export function readShot() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: Number(q.get('seed') || '1') };
}

// Returns { state, flight, score, ringsDone, timeLeft, message }.
export function setupShot(shot, newFlight, course) {
  const f = newFlight();
  if (shot === 'play') {
    // Mid-course, ring 3 dead ahead, cruise speed, throttle set.
    // The plane sits exactly at the next ring's height so a straight
    // flight threads it dead-centre.
    const a = COURSE[2];
    const b = COURSE[3];
    const x = a.x + (b.x - a.x) * 0.55;
    const z = a.z + (b.z - a.z) * 0.55;
    const nextRing = course.centers[2];
    f.pos.set(x, nextRing.y, z);
    f.yaw = Math.atan2(b.x - a.x, -(b.z - a.z));
    f.pitch = 0.02;
    f.speed = 74;
    f.throttle = 0.72;
    f.onGround = false;
    f.airborne = true;
    course.passed[0] = true;
    course.passed[1] = true;
    return { state: 'flying', flight: f, score: 200, ringsDone: 2, timeLeft: 163, message: '' };
  }
  if (shot === 'runway') {
    // Final approach: low over the valley mouth, strip ahead.
    f.pos.set(4, heightAt(4, 320) + 42, 320);
    f.yaw = 0;
    f.pitch = -0.06;
    f.speed = 52;
    f.throttle = 0.38;
    f.onGround = false;
    f.airborne = true;
    course.passed = course.passed.map((_, i) => i < 5);
    return { state: 'flying', flight: f, score: 500, ringsDone: 5, timeLeft: 88, message: '' };
  }
  if (shot === 'end') {
    // Landed on the strip after a full run.
    f.pos.set(0, heightAt(0, -60) + 1.6, -60);
    f.yaw = 0.05;
    f.speed = 0;
    f.throttle = 0;
    f.onGround = true;
    f.airborne = true;
    f.landed = true;
    course.passed = course.passed.map(() => true);
    return { state: 'landed', flight: f, score: 800, ringsDone: 8, timeLeft: 63, message: '' };
  }
  // Default: title screen, plane parked on the strip.
  f.pos.set(0, heightAt(0, 10) + 1.6, 10);
  f.yaw = 0.35;
  f.speed = 0;
  f.throttle = 0;
  f.onGround = true;
  return { state: 'title', flight: f, score: 0, ringsDone: 0, timeLeft: 240, message: '' };
}

export function shotCamera(camera, shot, flight, time) {
  if (shot === 'start' || shot === '') {
    // Slow orbit around the parked plane. Aim slightly past it so the
    // plane sits left of the title panel instead of behind it.
    const a = time * 0.12;
    camera.position.set(
      flight.pos.x + Math.sin(a) * 26,
      flight.pos.y + 8 + Math.sin(time * 0.3) * 1.5,
      flight.pos.z + Math.cos(a) * 26,
    );
    camera.lookAt(flight.pos.x + 16, flight.pos.y + 1, flight.pos.z);
    return;
  }
  if (shot === 'end') {
    camera.position.set(flight.pos.x + 16, flight.pos.y + 6, flight.pos.z + 18);
    camera.lookAt(flight.pos.x + 16, flight.pos.y + 1, flight.pos.z);
  }
}
