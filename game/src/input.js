// Keyboard and mouse controls. One clear job: turn player input into a
// flight command { pitch, roll, throttleTarget, brake } every frame.

import { clamp } from './random.js';

export function createInput() {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, lastMove: -10 };
  let throttle = 0.55;

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
  };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
  const onMouseMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    mouse.active = true;
    mouse.lastMove = performance.now() / 1000;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);

  function read(dt, timeNow) {
    let pitch = 0;
    let roll = 0;
    if (keys.has('w') || keys.has('arrowup')) pitch += 1;
    if (keys.has('s') || keys.has('arrowdown')) pitch -= 1;
    if (keys.has('a') || keys.has('arrowleft')) roll -= 1;
    if (keys.has('d') || keys.has('arrowright')) roll += 1;
    // Mouse steers gently when it moved recently and no keys are steering.
    if (mouse.active && timeNow - mouse.lastMove < 2.5 && pitch === 0 && roll === 0) {
      pitch = clamp(-mouse.y * 0.9, -1, 1);
      roll = clamp(mouse.x * 1.1, -1, 1);
    }
    if (keys.has('shift')) throttle = clamp(throttle + 0.45 * dt, 0, 1);
    if (keys.has('control')) throttle = clamp(throttle - 0.45 * dt, 0, 1);
    if (keys.has('=') || keys.has('+')) throttle = clamp(throttle + 1.2 * dt, 0, 1);
    if (keys.has('-') || keys.has('_')) throttle = clamp(throttle - 1.2 * dt, 0, 1);
    return {
      pitch,
      roll,
      throttleTarget: throttle,
      brake: keys.has(' '),
    };
  }

  function setThrottle(v) {
    throttle = clamp(v, 0, 1);
  }

  function pressed(key) {
    return keys.has(key);
  }

  function consume(key) {
    keys.delete(key);
  }

  return { read, setThrottle, pressed, consume, mouse };
}
