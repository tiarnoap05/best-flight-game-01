// The HUD: altitude, speed, heading, score, timer, throttle, a live
// attitude indicator and compass tape, plus the title and end panels.
// One clear job: everything the pilot reads, drawn in the DOM and on
// two small canvases so it stays crisp in screenshots.

import { headingDegrees } from './plane.js';
import { clamp } from './random.js';

let els = null;
let attCtx = null;
let compCtx = null;

export function buildHud() {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <div class="hud-top">
      <div class="hud-box" id="hud-speed"><span class="hud-label">SPD</span><span class="hud-value" id="hud-spd">0</span><span class="hud-unit">kt</span></div>
      <canvas id="hud-compass" width="300" height="34"></canvas>
      <div class="hud-box" id="hud-alt"><span class="hud-label">ALT</span><span class="hud-value" id="hud-alt-v">0</span><span class="hud-unit">ft</span></div>
    </div>
    <div class="hud-right">
      <div class="hud-box"><span class="hud-label">SCORE</span><span class="hud-value" id="hud-score">0</span></div>
      <div class="hud-box"><span class="hud-label">RINGS</span><span class="hud-value" id="hud-rings">0/8</span></div>
      <div class="hud-box"><span class="hud-label">TIME</span><span class="hud-value" id="hud-time">4:00</span></div>
      <div class="hud-box"><span class="hud-label">NEXT RING</span><span class="hud-value" id="hud-next">—</span></div>
    </div>
    <div class="hud-left">
      <canvas id="hud-attitude" width="150" height="150"></canvas>
      <div class="hud-box throttle-box"><span class="hud-label">THR</span>
        <div class="throttle-track"><div class="throttle-fill" id="hud-thr"></div></div>
        <span class="hud-value" id="hud-thr-v">0%</span>
      </div>
      <div class="hud-box"><span class="hud-label">VSI</span><span class="hud-value" id="hud-vsi">0</span><span class="hud-unit">ft/m</span></div>
    </div>
    <div class="hud-message" id="hud-message"></div>
    <div class="hud-warn" id="hud-warn"></div>
  `;
  els = {
    spd: document.getElementById('hud-spd'),
    alt: document.getElementById('hud-alt-v'),
    score: document.getElementById('hud-score'),
    rings: document.getElementById('hud-rings'),
    time: document.getElementById('hud-time'),
    next: document.getElementById('hud-next'),
    thr: document.getElementById('hud-thr'),
    thrV: document.getElementById('hud-thr-v'),
    vsi: document.getElementById('hud-vsi'),
    message: document.getElementById('hud-message'),
    warn: document.getElementById('hud-warn'),
  };
  attCtx = document.getElementById('hud-attitude').getContext('2d');
  compCtx = document.getElementById('hud-compass').getContext('2d');
}

let messageTimer = 0;
export function showMessage(text, seconds = 2.2) {
  if (!els) return;
  els.message.textContent = text;
  els.message.classList.add('show');
  messageTimer = seconds;
}

export function showWarning(text) {
  if (!els) return;
  els.warn.textContent = text;
  els.warn.classList.toggle('show', Boolean(text));
}

function drawAttitude(pitch, roll) {
  const ctx = attCtx;
  const W = 150;
  const H = 150;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 72, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-roll);
  const horizonY = clamp(pitch, -0.6, 0.6) * 130;
  ctx.fillStyle = '#2f7fd0';
  ctx.fillRect(-90, -90 + horizonY, 180, 90 - horizonY + 90);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-90, horizonY, 180, 180);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-80, horizonY);
  ctx.lineTo(80, horizonY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (const dy of [-28, 28]) {
    ctx.beginPath();
    ctx.moveTo(-34, horizonY + dy);
    ctx.lineTo(34, horizonY + dy);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 4);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dfe9f2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCompass(headingDeg) {
  const ctx = compCtx;
  const W = 300;
  const H = 34;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(8, 18, 32, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pxPerDeg = 3;
  for (let d = -60; d <= 60; d += 5) {
    let deg = Math.round(headingDeg + d);
    deg = ((deg % 360) + 360) % 360;
    const x = W / 2 + d * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, major ? 6 : 12);
    ctx.lineTo(x, 20);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg).padStart(3, '0');
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x, 32);
    }
  }
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, 0);
  ctx.lineTo(W / 2 + 6, 0);
  ctx.lineTo(W / 2, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(String(Math.round(headingDeg)).padStart(3, '0') + '°', W / 2, 32);
}

export function updateHud(f, score, ringsDone, timeLeft, nextDist) {
  if (!els) return;
  const spdKt = Math.round(f.speed * 1.94);
  const altFt = Math.max(0, Math.round((f.pos.y - 2) * 3.28));
  els.spd.textContent = String(spdKt);
  els.alt.textContent = String(altFt);
  els.score.textContent = String(score);
  els.rings.textContent = `${ringsDone}/8`;
  const t = Math.max(0, Math.ceil(timeLeft));
  els.time.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  els.next.textContent = nextDist == null ? '—' : `${Math.round(nextDist)} m`;
  els.thr.style.width = `${Math.round(f.throttle * 100)}%`;
  els.thrV.textContent = `${Math.round(f.throttle * 100)}%`;
  const vsi = Math.round(Math.sin(f.pitch) * f.speed * 196.85);
  els.vsi.textContent = String(vsi);
  drawAttitude(f.pitch, f.roll);
  drawCompass(headingDegrees(f.yaw));
  if (messageTimer > 0) {
    messageTimer -= 1 / 60;
    if (messageTimer <= 0) els.message.classList.remove('show');
  }
}

export function showTitle() {
  const panel = document.getElementById('panel');
  panel.classList.add('show');
  panel.querySelector('.card').innerHTML = `
    <h1>CANYON RING RUN</h1>
    <p class="sub">Fly the Kestrel down the valley. Thread all 8 golden rings, then put her down on the strip.</p>
    <div class="controls">
      <div><b>W / ↑</b> climb &nbsp; <b>S / ↓</b> descend</div>
      <div><b>A D / ← →</b> bank &amp; turn &nbsp; <b>mouse</b> steer</div>
      <div><b>Shift</b> throttle up &nbsp; <b>Ctrl</b> throttle down</div>
      <div><b>Space</b> brake &nbsp; <b>R</b> restart &nbsp; <b>P</b> pause</div>
    </div>
    <p class="go">Click or press Enter to fly</p>`;
}

export function showEnd(title, lines) {
  const panel = document.getElementById('panel');
  panel.classList.add('show');
  panel.querySelector('.card').innerHTML = `<h1>${title}</h1>${lines.map((l) => `<p class="stat">${l}</p>`).join('')}<p class="go">Press R to fly again</p>`;
}

export function hidePanel() {
  document.getElementById('panel').classList.remove('show');
}
