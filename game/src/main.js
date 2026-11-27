// Canyon Ring Run — bootstrap, game loop and state machine.
// One clear job: run the game. Title -> flying -> crashed / landed /
// time up, with a chase camera, HUD updates and screenshot states.

// three.js r149 UMD is loaded by index.html as a classic script;
// modules below read it off the global object.
const THREE = globalThis.THREE;
import { GAME_NAME, RUN_TIME, RUNWAY, RING_POINTS, LANDING_BONUS, PHYSICS } from './config.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildPlane, newFlight, stepFlight, applyFlightToMesh, forwardVector } from './plane.js';
import { buildRings, checkRingPass, nextRingIndex, updateBeacon } from './rings.js';
import { buildHud, updateHud, showMessage, showWarning, showTitle, showEnd, hidePanel } from './hud.js';
import { createInput } from './input.js';
import { unlockAudio, updateEngine, playRing, playCrash, playLanding, toggleMute } from './audio.js';
import { readShot, setupShot, shotCamera } from './shots.js';
import { clamp } from './random.js';

const params = readShot();
const shotMode = params.shot !== '';

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6000);
buildTerrain(scene);
const { group: planeMesh, prop } = buildPlane();
scene.add(planeMesh);
const course = buildRings(scene);
buildHud();

const input = createInput();
let flight = newFlight();
let state = 'title';
let score = 0;
let ringsDone = 0;
let timeLeft = RUN_TIME;
let prevPos = new THREE.Vector3();
let camPos = new THREE.Vector3(0, 20, 40);
let elapsed = 0;
let shotFrames = 0;

function placeOnRunway() {
  flight = newFlight();
  flight.pos.set(0, heightAt(0, 10) + PHYSICS.groundLevel, 10);
  flight.yaw = 0;
  score = 0;
  ringsDone = 0;
  timeLeft = RUN_TIME;
  course.passed = course.passed.map(() => false);
  course.meshes.forEach((m) => {
    m.material.color.setHex(0xffb400);
    m.material.emissive.setHex(0x8a5f00);
  });
  updateBeacon(course);
}

function startRun() {
  placeOnRunway();
  state = 'flying';
  hidePanel();
  input.setThrottle(0.55);
  showMessage('FLY THROUGH THE GOLD RINGS', 2.5);
  unlockAudio();
}

function endRun(title, lines) {
  state = title === 'LANDED' ? 'landed' : 'over';
  showEnd(title, lines);
  showWarning('');
}

if (shotMode) {
  const setup = setupShot(params.shot, newFlight, course);
  flight = setup.flight;
  state = setup.state;
  score = setup.score;
  ringsDone = setup.ringsDone;
  timeLeft = setup.timeLeft;
  course.meshes.forEach((m, i) => {
    if (course.passed[i]) {
      m.material.color.setHex(0x35d05a);
      m.material.emissive.setHex(0x0f7a26);
    }
  });
  updateBeacon(course);
  if (state === 'title') showTitle();
  if (state === 'landed') {
    showEnd('LANDED — GREAT FLIGHT!', [
      `Score ${score}`,
      `Rings ${ringsDone}/8 &nbsp;·&nbsp; Time left 1:03`,
      `Landing bonus +${LANDING_BONUS} &nbsp;·&nbsp; No damage`,
    ]);
  }
  if (state === 'flying') hidePanel();
} else {
  placeOnRunway();
  showTitle();
}

applyFlightToMesh(planeMesh, prop, flight, 0, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') toggleMute();
  if (k === 'enter' && state === 'title') startRun();
  if (k === 'r' && (state === 'over' || state === 'landed')) {
    if (shotMode) return;
    placeOnRunway();
    state = 'title';
    showTitle();
  }
  if (k === 'p' && state === 'flying') {
    state = 'paused';
    showMessage('PAUSED — press P to resume', 999);
  } else if (k === 'p' && state === 'paused') {
    state = 'flying';
    showMessage('', 0.1);
  }
});
window.addEventListener('pointerdown', () => {
  unlockAudio();
  if (!shotMode && state === 'title') startRun();
});

const clock = new THREE.Clock();

function chaseCamera(dt) {
  const fwd = forwardVector(flight.yaw, flight.pitch);
  const target = new THREE.Vector3(
    flight.pos.x - fwd.x * 17,
    flight.pos.y - fwd.y * 17 + 5.2,
    flight.pos.z - fwd.z * 17,
  );
  const minY = heightAt(target.x, target.z) + 2.5;
  if (target.y < minY) target.y = minY;
  const k = 1 - Math.exp(-dt * 5);
  camPos.lerp(target, k);
  camera.position.copy(camPos);
  const look = new THREE.Vector3(
    flight.pos.x + fwd.x * 26,
    flight.pos.y + fwd.y * 26 + 1,
    flight.pos.z + fwd.z * 26,
  );
  camera.lookAt(look);
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (state === 'flying') {
    timeLeft -= dt;
    const cmd = input.read(dt, elapsed);
    prevPos.copy(flight.pos);
    const result = stepFlight(flight, cmd, dt, RUNWAY);
    const passed = checkRingPass(course, prevPos, flight.pos);
    if (passed >= 0) {
      ringsDone += 1;
      score += RING_POINTS;
      showMessage(`RING ${ringsDone}/8 &nbsp; +${RING_POINTS}`);
      playRing();
      updateBeacon(course);
    }
    updateEngine(flight.throttle, clamp(flight.speed / 100, 0, 1));
    const next = nextRingIndex(course);
    const nextDist = next === -1 ? null : flight.pos.distanceTo(course.centers[next]);
    if (flight.speed < PHYSICS.stallSpeed && !flight.onGround) {
      showWarning('STALL — NOSE DOWN, ADD THROTTLE');
    } else if (nextDist != null && nextDist < 400) {
      showWarning('');
    } else if (flight.pos.y > 190) {
      showWarning('TOO HIGH — THE RINGS ARE DOWN IN THE VALLEY');
    } else {
      showWarning('');
    }
    if (result === 'crashed') {
      playCrash();
      endRun('CRASHED', [
        `Score ${score}`,
        `Rings ${ringsDone}/8 &nbsp;·&nbsp; The Kestrel is a write-off`,
        `Tip: keep speed above ${Math.round(PHYSICS.stallSpeed * 1.94)} kt and stay in the valley`,
      ]);
    } else if (result === 'landed') {
      score += LANDING_BONUS + Math.max(0, Math.round(timeLeft)) * 2;
      playLanding();
      endRun('LANDED', [
        `Score ${score} &nbsp;·&nbsp; Rings ${ringsDone}/8`,
        `Landing bonus +${LANDING_BONUS} &nbsp;·&nbsp; Time bonus +${Math.max(0, Math.round(timeLeft)) * 2}`,
        ringsDone === 8 ? 'A perfect run — every ring, wheels down.' : 'Wheels down. Next time, take all 8 rings.',
      ]);
    } else if (result === 'rolling') {
      showMessage('TOUCHDOWN — ROLLING OUT', 0.6);
    }
    if (timeLeft <= 0 && state === 'flying') {
      timeLeft = 0;
      endRun('TIME UP', [
        `Score ${score}`,
        `Rings ${ringsDone}/8 &nbsp;·&nbsp; The clock ran out over the valley`,
      ]);
    }
    updateHud(flight, score, ringsDone, timeLeft, nextDist);
  } else if (state === 'title' || state === 'landed' || state === 'over') {
    updateHud(flight, score, ringsDone, timeLeft, state === 'landed' ? null : nextRingIndex(course) === -1 ? null : flight.pos.distanceTo(course.centers[nextRingIndex(course)]));
  }

  applyFlightToMesh(planeMesh, prop, flight, dt, elapsed);
  if (state === 'title' || (shotMode && (params.shot === 'start' || params.shot === ''))) {
    shotCamera(camera, 'start', flight, elapsed);
  } else if (shotMode && params.shot === 'end') {
    shotCamera(camera, 'end', flight, elapsed);
  } else {
    chaseCamera(dt);
  }
  renderer.render(scene, camera);

  shotFrames += 1;
  if (shotMode && shotFrames === 45) window.__shotReady = true;
}

document.title = GAME_NAME;
tick();
