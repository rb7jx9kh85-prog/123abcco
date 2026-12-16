'use strict';
/* ============ Sauvegarde ============ */
const SAVE_KEY = 'asphalte-express-v2';
const S = Object.assign({ coins: 0, owned: ['citadine', 'berline', 'taxi'], sel: 'citadine', upg: {}, name: '', best: { classic: 0, chrono: 0 }, admin: false, id: '' },
  JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
if (!S.id) S.id = Math.random().toString(36).slice(2, 12);
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(S));
const $ = (s) => document.querySelector(s);
const carById = (id) => CARS.find((c) => c.id === id) || CARS[0];
const upg = (id) => (S.upg[id] ||= { e: 0, t: 0, a: 0 });
const owns = (id) => S.admin || S.owned.includes(id);
const fmt = (n) => Math.floor(n).toLocaleString('fr-CH');

function statsOf(car) {
  const u = upg(car.id);
  return {
    top: 300 + (car.speed + u.e * 0.6) * 45,
    accel: 120 + (car.accel + u.e * 0.4) * 25,
    steer: 260 + (car.handling + u.t * 0.7) * 40,
    armor: Math.max(1, Math.round(car.armor / 2) + u.a),
  };
}

/* ============ API ============ */
async function api(path, opts) {
  const r = await fetch(path, opts ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts) } : undefined);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Erreur réseau');
  return j;
}

/* ============ Rendu & boucle ============ */
const cv = $('#game'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, scale = 1;
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * d; cv.height = innerHeight * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  VW = innerWidth; VH = innerHeight;
  scale = Math.min(VW / 480, VH / 700) * 1.05;
}
addEventListener('resize', resize); resize();

const ROAD = 400, LANES = 4, LANE_W = ROAD / LANES, CAR_W = 52, CAR_H = 92;
const laneX = (i) => -ROAD / 2 + LANE_W * (i + 0.5);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && G && !G.over) togglePause();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G) e.preventDefault();
});
addEventListener('keyup', (e) => (keys[e.code] = false));
const touch = {};
for (const [id, k] of [['#tLeft', 'left'], ['#tRight', 'right'], ['#tNitro', 'nitro'], ['#tFly', 'fly']]) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => (touch[k] = false));
}

let G = null; // partie en cours
let last = performance.now(), T = 0;

function newGame(mode, opts = {}) {
  const car = carById(S.sel), st = statsOf(car);
  G = {
    mode, car, st, seed: opts.seed ?? Math.floor(Math.random() * 1e9),
    x: 0, vx: 0, v: 200, y: 0, armor: st.armor, nitro: 0.5, fly: 1, flying: false, flyH: 0,
    coins: 0, inv: 0, shield: 0, magnet: 0, combo: 0, comboT: 0, nearMiss: 0,
    time: mode === 'chrono' ? 60 : 0, elapsed: 0, chunk: 0, traffic: [], items: [], parts: [],
    over: false, paused: false, shake: 0, toast: '', toastT: 0, nextCp: 1000,
    race: opts.race || null, finishM: opts.race ? 3000 : 0, others: [], finished: false, stun: 0, startAt: opts.startAt || 0,
  };
  $('#menu').classList.add('hidden'); $('#overlay').classList.add('hidden'); $('#hud').classList.remove('hidden');
  $('#flyBar').classList.toggle('hidden', !car.fly); $('#tFly').classList.toggle('hidden', !car.fly);
  $('#hTimeBox').classList.toggle('hidden', mode === 'classic');
  $('#hTimeLbl').textContent = mode === 'chrono' ? 'Temps restant' : 'Chrono';
  $('#raceBoard').innerHTML = '';
}

function genChunk(g, n) {
  const r = rng(g.seed * 31 + n * 7919), base = n * 400 + 900;
  const dist = base / 10, diff = Math.min(1, dist / 4000);
  const nCars = r() < 0.35 + diff * 0.5 ? (r() < 0.2 + diff * 0.4 ? 2 : 1) : 0;
  const used = new Set();
  for (let i = 0; i < nCars; i++) {
    let lane = Math.floor(r() * LANES); if (used.has(lane)) continue; used.add(lane);
    const tc = CARS[Math.floor(r() * 12)];
    g.traffic.push({ x: laneX(lane), y: base + r() * 200, v: 120 + r() * 140, car: { ...tc, color: ['#64748B', '#F8FAFC', '#1D4ED8', '#991B1B', '#065F46', '#A16207', '#7C3AED'][Math.floor(r() * 7)] }, passed: false, swerve: r() < diff * 0.3 ? (r() < 0.5 ? -1 : 1) : 0 });
  }
  if (r() < 0.55) { // ligne de pièces
    const lane = Math.floor(r() * LANES), len = 3 + Math.floor(r() * 5), zig = r() < 0.3;
    for (let k = 0; k < len; k++) g.items.push({ type: 'coin', x: laneX(zig ? Math.min(3, Math.max(0, lane + Math.round(Math.sin(k) ))) : lane), y: base + k * 45 });
  }
  const p = r();
  const pick = (t) => g.items.push({ type: t, x: laneX(Math.floor(r() * LANES)), y: base + 300 });
  if (p < 0.05) pick('gold'); else if (p < 0.1) pick('nitro'); else if (p < 0.13) pick('shield'); else if (p < 0.16) pick('magnet'); else if (p < 0.175) pick('repair');
}

function hit(g, o) {
  if (g.inv > 0 || g.flying) return;
  if (g.shield > 0) { g.shield = 0; g.inv = 1; toast('Bouclier !', '#38BDF8'); o.v += 200; burst(o.x, o.y, '#38BDF8'); return; }
  g.shake = 0.4; g.inv = 1.5; g.combo = 0; burst(g.x, g.y + 40, '#F59E0B');
  if (g.race) { g.v *= 0.35; g.stun = 1; toast('Crash ! -vitesse', '#E11D48'); o.v += 250; return; }
  g.armor--; g.v *= 0.5; o.v += 250;
  if (g.armor <= 0) endGame('Épave !');
  else toast(`Coque -1`, '#E11D48');
}
function burst(x, y, col) { for (let i = 0; i < 18; i++) G.parts.push({ x, y, vx: (Math.random() - 0.5) * 400, vy: (Math.random() - 0.5) * 400, life: 0.6, col }); }
function toast(t, col = '#fff') { G.toast = t; G.toastT = 1.3; $('#toast').style.color = col; }

function update(dt) {
  const g = G; if (!g || g.paused || g.over) return;
  if (g.startAt && Date.now() + (g.race?.offset || 0) < g.startAt) { g.v = 0; return; }
  const left = keys.ArrowLeft || keys.KeyA || touch.left, right = keys.ArrowRight || keys.KeyD || touch.right;
  const brake = keys.ArrowDown || keys.KeyS, nitroK = keys.Space || touch.nitro, flyK = keys.KeyF || touch.fly;
  g.elapsed += dt;
  // vitesse
  const boosting = nitroK && g.nitro > 0;
  const top = g.st.top * (boosting ? 1.45 : 1) * (g.stun > 0 ? 0.6 : 1);
  if (brake) g.v -= 500 * dt; else g.v += g.st.accel * (boosting ? 2 : 1) * dt * (keys.ArrowUp || keys.KeyW ? 1.3 : 1);
  if (g.v > top) g.v -= Math.min(g.v - top, 400 * dt);
  g.v = Math.max(80, g.v);
  if (boosting) g.nitro = Math.max(0, g.nitro - dt * 0.35); else g.nitro = Math.min(1, g.nitro + dt * 0.02);
  // vol
  if (g.car.fly && flyK && g.fly > 0.02) { g.flying = true; g.fly = Math.max(0, g.fly - dt * 0.22); }
  else { g.flying = false; g.fly = Math.min(1, g.fly + dt * 0.08); }
  g.flyH += ((g.flying ? 1 : 0) - g.flyH) * Math.min(1, dt * 6);
  // direction
  const tx = (right ? 1 : 0) - (left ? 1 : 0);
  g.vx += (tx * g.st.steer - g.vx) * Math.min(1, dt * 10);
  g.x += g.vx * dt;
  const lim = ROAD / 2 - CAR_W / 2 - 4;
  if (Math.abs(g.x) > lim) { g.x = Math.sign(g.x) * lim; g.v -= 120 * dt; }
  g.y += g.v * dt;
  g.inv = Math.max(0, g.inv - dt); g.shield = Math.max(0, g.shield - dt); g.magnet = Math.max(0, g.magnet - dt);
  g.stun = Math.max(0, g.stun - dt); g.shake = Math.max(0, g.shake - dt); g.toastT -= dt;
  g.comboT -= dt; if (g.comboT <= 0) g.combo = 0;
  // génération
  while (g.chunk * 400 < g.y + 1600) genChunk(g, g.chunk++);
  // trafic
  for (const o of g.traffic) {
    o.y += o.v * dt;
    if (o.swerve && o.y - g.y < 500 && o.y - g.y > 200) { o.x += o.swerve * 60 * dt; if (Math.abs(o.x) > ROAD / 2 - 40) o.swerve *= -1; }
    for (const p of g.traffic) if (p !== o && Math.abs(p.x - o.x) < 40 && p.y > o.y && p.y - o.y < 120) o.v = Math.min(o.v, p.v);
    const dx = Math.abs(o.x - g.x), dy = Math.abs(o.y - g.y);
    if (dx < CAR_W - 6 && dy < CAR_H - 10) hit(g, o);
    else if (!o.passed && o.y < g.y - CAR_H) {
      o.passed = true;
      if (dx < CAR_W + 22 && !g.flying) { g.combo++; g.comboT = 2.5; g.nitro = Math.min(1, g.nitro + 0.08); g.nearMiss++; if (g.combo > 1) g.coins += g.combo; }
    }
  }
  g.traffic = g.traffic.filter((o) => o.y > g.y - 600 && o.y < g.y + 2500);
  // objets
  const mag = g.magnet > 0 ? 220 : 0;
  for (const it of g.items) {
    if (it.taken) continue;
    if (mag && it.type === 'coin') { const dx = g.x - it.x, dy = g.y - it.y; const d = Math.hypot(dx, dy); if (d < mag) { it.x += dx / d * 600 * dt; it.y += dy / d * 600 * dt; } }
    if (Math.abs(it.x - g.x) < 42 && Math.abs(it.y - g.y) < 60) {
      it.taken = true;
      switch (it.type) {
        case 'coin': g.coins += 1; break;
        case 'gold': g.coins += 25; toast('+25 pièces', '#F59E0B'); break;
        case 'nitro': g.nitro = 1; toast('Turbo plein !', '#F59E0B'); break;
        case 'shield': g.shield = 10; toast('Bouclier 10s', '#38BDF8'); break;
        case 'magnet': g.magnet = 10; toast('Aimant 10s', '#A78BFA'); break;
        case 'repair': g.armor = Math.min(g.st.armor, g.armor + 1); toast('Réparation +1', '#34D399'); break;
      }
    }
  }
  g.items = g.items.filter((i) => !i.taken && i.y > g.y - 400);
  for (const p of g.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  g.parts = g.parts.filter((p) => p.life > 0);
  // modes
  const m = g.y / 10;
  if (g.mode === 'chrono') {
    g.time -= dt;
    if (m >= g.nextCp) { g.time += 10; g.nextCp += 1000; toast('Checkpoint +10s', '#34D399'); }
    if (g.time <= 0) endGame('Temps écoulé !');
  } else g.time = g.elapsed;
  if (g.race) {
    raceTick(dt);
    if (m >= g.finishM && !g.finished) { g.finished = true; g.time = g.elapsed; raceSend(true); endGame('Arrivée !'); }
  }
}

/* ============ Dessin ============ */
function draw() {
  const g = G;
  ctx.fillStyle = '#1b3a24'; ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  const sx = g?.shake > 0 ? (Math.random() - 0.5) * 12 : 0;
  ctx.translate(VW / 2 + sx, VH * 0.75); ctx.scale(scale, scale);
  const py = g ? g.y : T * 250, px = g ? g.x : 0;
  const Y = (wy) => -(wy - py);
  const top = -VH * 0.75 / scale - 50, bot = VH * 0.25 / scale + 50;
  // décor bas-côté
  for (let k = Math.floor((py - bot) / 160); k < (py - top) / 160; k++) {
    const r = rng(k * 13)(), yy = Y(k * 160);
    ctx.fillStyle = '#16301e'; ctx.fillRect(-1000, yy, 2000, 80);
    for (const side of [-1, 1]) {
      const tx = side * (ROAD / 2 + 60 + r * 120);
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(tx, yy, 26 + r * 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.arc(tx - 6, yy - 6, 16 + r * 8, 0, 7); ctx.fill();
    }
  }
  // route
  ctx.fillStyle = '#2b2f38'; ctx.fillRect(-ROAD / 2 - 14, top, ROAD + 28, bot - top);
  ctx.fillStyle = '#3a3f4b'; ctx.fillRect(-ROAD / 2, top, ROAD, bot - top);
  for (let k = Math.floor((py - bot) / 40); k < (py - top) / 40; k++) { ctx.fillStyle = k % 2 ? '#E11D48' : '#F8FAFC'; ctx.fillRect(-ROAD / 2 - 14, Y(k * 40) - 40, 10, 40); ctx.fillRect(ROAD / 2 + 4, Y(k * 40) - 40, 10, 40); }
  ctx.fillStyle = 'rgba(248,250,252,.7)';
  for (let l = 1; l < LANES; l++) for (let k = Math.floor((py - bot) / 70); k < (py - top) / 70; k++) ctx.fillRect(-ROAD / 2 + l * LANE_W - 2, Y(k * 70), 4, 36);
  if (g) {
    // ligne d'arrivée / checkpoints
    const lines = g.race ? [g.finishM * 10] : g.mode === 'chrono' ? [g.nextCp * 10] : [];
    for (const ly of lines) { const yy = Y(ly); for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; ctx.fillRect(-ROAD / 2 + i * ROAD / 20, yy + j * 10, ROAD / 20, 10); } }
    // objets
    for (const it of g.items) {
      const yy = Y(it.y); if (yy < top || yy > bot) continue;
      const bob = Math.sin(T * 5 + it.y) * 3;
      if (it.type === 'coin' || it.type === 'gold') {
        const r = it.type === 'gold' ? 18 : 11, sq = Math.abs(Math.cos(T * 4 + it.y * 0.01));
        ctx.fillStyle = it.type === 'gold' ? '#FDE047' : '#F59E0B'; ctx.beginPath(); ctx.ellipse(it.x, yy + bob, r * sq + 2, r, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#B45309'; ctx.font = `bold ${r}px Outfit`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (sq > 0.5) ctx.fillText(it.type === 'gold' ? '★' : '€', it.x, yy + bob + 1);
      } else {
        const col = { nitro: '#F59E0B', shield: '#38BDF8', magnet: '#A78BFA', repair: '#34D399' }[it.type];
        ctx.fillStyle = col; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(it.x, yy + bob, 26, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.roundRect(it.x - 16, yy + bob - 16, 32, 32, 8); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 18px Outfit'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText({ nitro: 'N', shield: 'B', magnet: 'A', repair: '+' }[it.type], it.x, yy + bob + 1);
      }
    }
    // trafic
    for (const o of g.traffic) { const yy = Y(o.y); if (yy < top - 100 || yy > bot + 100) continue; shadow(o.x, yy, 0); ctx.save(); ctx.translate(o.x, yy); drawCar(ctx, o.car, CAR_W, CAR_H, T); ctx.restore(); }
    // adversaires en ligne (fantômes)
    for (const o of g.others) {
      const yy = Y(o.dist * 10); if (yy < top - 100 || yy > bot + 100) continue;
      const ox = (o.x - 0.5) * ROAD;
      ctx.globalAlpha = 0.55; ctx.save(); ctx.translate(ox, yy); drawCar(ctx, { ...carById(o.car), color: o.color }, CAR_W, CAR_H, T); ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Plus Jakarta Sans'; ctx.textAlign = 'center'; ctx.fillText(o.name, ox, yy - 58);
    }
    // joueur
    const lift = g.flyH * 40, sc = 1 + g.flyH * 0.25;
    shadow(g.x, Y(g.y), g.flyH);
    ctx.save(); ctx.translate(g.x, Y(g.y) - lift); ctx.rotate(g.vx / 3000); ctx.scale(sc, sc);
    if (g.inv > 0 && Math.floor(T * 15) % 2) ctx.globalAlpha = 0.4;
    if (keys.Space || touch.nitro) if (g.nitro > 0) { ctx.fillStyle = `rgba(56,189,248,${0.5 + Math.random() * 0.5})`; ctx.beginPath(); ctx.moveTo(-12, CAR_H / 2); ctx.lineTo(0, CAR_H / 2 + 30 + Math.random() * 20); ctx.lineTo(12, CAR_H / 2); ctx.fill(); }
    drawCar(ctx, g.car, CAR_W, CAR_H, T, g.flying);
    ctx.globalAlpha = 1;
    if (g.shield > 0) { ctx.strokeStyle = 'rgba(56,189,248,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 44, 62, 0, 0, 7); ctx.stroke(); }
    if (g.magnet > 0) { ctx.strokeStyle = 'rgba(167,139,250,.35)'; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(0, 0, 110 + Math.sin(T * 6) * 8, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
    for (const p of g.parts) { ctx.globalAlpha = p.life / 0.6; ctx.fillStyle = p.col; ctx.fillRect(p.x - 3, Y(p.y) - 3, 6, 6); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (g && g.startAt) { const left = (g.startAt - Date.now() - (g.race?.offset || 0)) / 1000; if (left > -1) { ctx.fillStyle = '#fff'; ctx.font = `800 ${90}px Outfit`; ctx.textAlign = 'center'; ctx.fillText(left > 0 ? Math.ceil(left) : 'GO !', VW / 2, VH / 2); } }
}
function shadow(x, yy, h) { ctx.fillStyle = `rgba(0,0,0,${0.35 - h * 0.15})`; ctx.beginPath(); ctx.ellipse(x + 6 + h * 25, yy + 8 + h * 25, CAR_W / 2 + 4, CAR_H / 2, 0, 0, 7); ctx.fill(); }

function hud() {
  const g = G; if (!g) return;
  $('#hDist').textContent = `${fmt(g.y / 10)} m`;
  $('#hSpeed').textContent = `${Math.round(g.v * 0.36)} km/h`;
  $('#hCoins').textContent = fmt(g.coins);
  $('#hTime').textContent = g.mode === 'chrono' ? Math.max(0, g.time).toFixed(1) : g.elapsed.toFixed(1);
  $('#bArmor').style.width = `${g.race ? 100 : g.armor / g.st.armor * 100}%`;
  $('#bNitro').style.width = `${g.nitro * 100}%`;
  $('#bFly').style.width = `${g.fly * 100}%`;
  $('#combo').textContent = g.combo > 1 ? `FRÔLEMENT ×${g.combo}` : '';
  $('#toast').textContent = g.toastT > 0 ? g.toast : '';
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  update(dt); draw(); hud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ============ Pause / fin ============ */
function togglePause() {
  if (!G || G.over || G.race) return;
  G.paused = !G.paused;
  $('#overlay').classList.toggle('hidden', !G.paused);
  if (G.paused) { $('#ovTitle').textContent = 'Pause'; $('#ovBody').innerHTML = ''; $('#ovPrimary').textContent = 'Reprendre'; $('#ovPrimary').onclick = togglePause; }
}
$('#pauseBtn').onclick = togglePause;
$('#ovMenu').onclick = () => { if (G?.race) leaveRoom(); G = null; $('#overlay').classList.add('hidden'); $('#hud').classList.add('hidden'); showMenu(); };

async function endGame(title) {
  const g = G; g.over = true;
  const dist = Math.floor(g.y / 10);
  const bonus = Math.floor(dist / 100);
  const earned = g.coins + bonus;
  S.coins += earned;
  let record = false;
  if (!g.race && dist > (S.best[g.mode] || 0)) { S.best[g.mode] = dist; record = true; }
  save();
  $('#ovTitle').textContent = title;
  $('#ovBody').innerHTML = `${record ? '<b style="color:#34D399">Nouveau record !</b><br>' : ''}
    ${g.race ? `Temps : <b>${g.time.toFixed(2)} s</b><br>` : ''}
    Distance : <b>${fmt(dist)} m</b><br>Pièces ramassées : <b>${fmt(g.coins)}</b> + bonus distance <b>${bonus}</b><br>
    Frôlements : <b>${g.nearMiss}</b><br><span class="muted">Classement en ligne : envoi…</span>`;
  $('#ovPrimary').textContent = g.race ? 'Retour au salon' : 'Rejouer';
  $('#ovPrimary').onclick = () => { if (g.race) { G = null; $('#overlay').classList.add('hidden'); $('#hud').classList.add('hidden'); showMenu('online'); } else newGame(g.mode); };
  $('#overlay').classList.remove('hidden');
  const mode = g.race ? 'race' : g.mode, score = g.race ? Math.round(g.time * 1000) : dist;
  try {
    if (score > 0 && (!g.race || g.finished)) await api('/api/leaderboard', { mode, name: S.name || 'Pilote', score, car: g.car.name });
    $('#ovBody .muted').textContent = 'Score envoyé au classement en ligne ✓';
  } catch { $('#ovBody .muted').textContent = 'Classement en ligne indisponible.'; }
}

/* ============ Menus ============ */
function preview(canvas, car) {
  const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height);
  c.save(); c.translate(canvas.width / 2, canvas.height / 2);
  const s = Math.min(canvas.width / 90, canvas.height / 130); c.scale(s, s);
  drawCar(c, car, CAR_W, CAR_H, 0, car.fly); c.restore();
}
function statBars(car) {
  const st = statsOf(car), u = upg(car.id);
  const row = (n, v) => `<span>${n}</span><div class="s"><i style="width:${Math.min(100, v * 10)}%"></i></div>`;
  return row('Vitesse', car.speed + u.e * 0.6) + row('Accél.', car.accel + u.e * 0.4) + row('Maniab.', car.handling + u.t * 0.7) + row('Coque', st.armor * 2);
}
function showMenu(tab) {
  $('#menu').classList.remove('hidden');
  $('#wallet').textContent = S.admin ? '∞' : fmt(S.coins);
  const car = carById(S.sel);
  $('#curName').textContent = car.name + (car.fly ? ' ✈' : '');
  $('#curDesc').textContent = car.desc;
  $('#curStats').innerHTML = statBars(car);
  preview($('#curPreview'), car);
  $('#pilotName').value = S.name;
  renderGarage(); renderShop();
  if (tab) setTab(tab);
}
function setTab(t) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('active', s.id === `tab-${t}`));
  if (t === 'ranking') loadRank();
}
document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
$('#pilotName').oninput = (e) => { S.name = e.target.value.trim().slice(0, 16); save(); };
document.querySelectorAll('.mode').forEach((b) => (b.onclick = () => newGame(b.dataset.mode)));

const spend = (n) => { if (S.admin) return true; if (S.coins < n) return false; S.coins -= n; save(); return true; };
const upgCost = (car, lvl) => Math.round(80 + car.price * 0.15) * (lvl + 1);

function card(car, inShop) {
  const el = document.createElement('div');
  const own = owns(car.id);
  el.className = 'card' + (S.sel === car.id ? ' sel' : '');
  el.innerHTML = `<div class="tags">${car.fly ? '<span class="tag fly">VOLE</span>' : ''}${own ? '<span class="tag">POSSÉDÉE</span>' : ''}</div>
    <canvas width="200" height="120"></canvas><h3>${car.name}</h3><div class="muted">${car.desc}</div><div class="stats">${statBars(car)}</div>`;
  preview(el.querySelector('canvas'), car);
  const btn = document.createElement('button'); btn.className = 'btn small';
  if (!own) {
    btn.innerHTML = `Acheter · <span class="price">${fmt(car.price)}</span> pièces`;
    btn.disabled = !S.admin && S.coins < car.price;
    btn.onclick = () => { if (spend(car.price)) { S.owned.push(car.id); S.sel = car.id; save(); showMenu(); } };
  } else if (S.sel === car.id) { btn.textContent = 'Sélectionnée'; btn.disabled = true; }
  else { btn.textContent = 'Sélectionner'; btn.onclick = () => { S.sel = car.id; save(); showMenu(); }; }
  el.append(btn);
  if (own && !inShop) {
    const u = upg(car.id), box = document.createElement('div'); box.className = 'upg';
    for (const [k, n] of [['e', 'Moteur'], ['t', 'Pneus'], ['a', 'Blindage']]) {
      const lv = u[k]; box.insertAdjacentHTML('beforeend', `<span>${n} ${'●'.repeat(lv)}${'○'.repeat(3 - lv)}</span>`);
      const b = document.createElement('button'); b.className = 'btn ghost small';
      if (lv >= 3) { b.textContent = 'MAX'; b.disabled = true; }
      else { const cost = upgCost(car, lv); b.textContent = S.admin ? 'Gratuit' : `${fmt(cost)}`; b.disabled = !S.admin && S.coins < cost; b.onclick = () => { if (spend(cost)) { u[k]++; save(); showMenu('garage'); } }; }
      box.append(b);
    }
    el.append(box);
  }
  return el;
}
function renderGarage() { const l = $('#garageList'); l.innerHTML = ''; CARS.filter((c) => owns(c.id)).forEach((c) => l.append(card(c, false))); }
function renderShop() { const l = $('#shopList'); l.innerHTML = ''; CARS.forEach((c) => l.append(card(c, true))); }

/* ============ Codes ============ */
$('#codeBtn').onclick = () => {
  const code = $('#codeInput').value.trim().toLowerCase();
  const msg = $('#codeMsg');
  if (code === 'admin') { S.admin = true; S.owned = CARS.map((c) => c.id); save(); msg.textContent = '✅ Mode admin : les 30 voitures et toutes les améliorations sont débloquées gratuitement !'; msg.style.color = '#34D399'; showMenu('codes'); }
  else { msg.textContent = '❌ Code invalide.'; msg.style.color = '#E11D48'; }
};

/* ============ Classement ============ */
let rankMode = 'classic', rankData = null;
document.querySelectorAll('.rank-tabs button').forEach((b) => (b.onclick = () => { rankMode = b.dataset.rank; document.querySelectorAll('.rank-tabs button').forEach((x) => x.classList.toggle('active', x === b)); renderRank(); }));
$('#refreshRank').onclick = loadRank;
async function loadRank() {
  $('#rankList').innerHTML = '<li>Chargement…</li>';
  try { rankData = await api('/api/leaderboard'); renderRank(); } catch (e) { $('#rankList').innerHTML = `<li>Classement indisponible (${e.message})</li>`; }
}
function renderRank() {
  const list = rankData?.[rankMode] || [];
  $('#rankList').innerHTML = list.length ? list.map((e) => `<li><div>${escapeHtml(e.name)} <span>${escapeHtml(e.car || '')}</span></div><b>${rankMode === 'race' ? (e.score / 1000).toFixed(2) + ' s' : fmt(e.score) + ' m'}</b></li>`).join('') : '<li>Aucun score pour le moment.</li>';
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ============ Course en ligne ============ */
let room = null, poll = null, sendT = 0, offset = 0;
async function raceCall(action, extra = {}) {
  const car = carById(S.sel);
  return api('/api/race', { action, room: room?.code, id: S.id, name: S.name || 'Pilote', car: car.id, color: car.color, ...extra });
}
$('#createRoom').onclick = async () => {
  try { const r = await raceCall('create'); room = r; await joinRoom(r.code); } catch (e) { $('#lobbyMsg').textContent = e.message; alert('Impossible de créer la salle : ' + e.message); }
};
$('#joinRoom').onclick = () => joinRoom($('#roomCode').value.trim().toUpperCase());
$('#leaveRoom').onclick = leaveRoom;
$('#startRace').onclick = async () => { try { await raceCall('start'); } catch (e) { $('#lobbyMsg').textContent = e.message; } };
async function joinRoom(code) {
  room = { code };
  try { await lobbyTick(); } catch (e) { alert(e.message); room = null; return; }
  $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = code;
  clearInterval(poll); poll = setInterval(() => lobbyTick().catch(() => {}), 1500);
}
function leaveRoom() { clearInterval(poll); room = null; $('#lobby').classList.add('hidden'); }
async function lobbyTick() {
  if (!room || G) return;
  const s = await raceCall('update', { dist: 0 });
  room = { ...s.room }; offset = s.now - Date.now();
  $('#lobbyPlayers').innerHTML = s.players.map((p) => `<li><span style="color:${p.color}">■</span> ${escapeHtml(p.name)} · ${escapeHtml(carById(p.car).name)}${p.id === room.host ? ' (hôte)' : ''}</li>`).join('');
  const isHost = room.host === S.id;
  $('#startRace').classList.toggle('hidden', !isHost);
  $('#lobbyMsg').textContent = isHost ? 'Vous êtes l\'hôte : lancez quand tout le monde est là.' : 'En attente de l\'hôte…';
  if (room.start && s.now < room.start + 5000) {
    clearInterval(poll);
    newGame('race', { seed: room.seed, race: { code: room.code, offset }, startAt: room.start });
  }
}
function raceTick(dt) { sendT -= dt; if (sendT <= 0) { sendT = 0.8; raceSend(false); } }
async function raceSend(finished) {
  const g = G; if (!g?.race) return;
  try {
    const s = await raceCall('update', { dist: g.y / 10, x: (g.x + ROAD / 2) / ROAD, finished, time: g.finished ? g.elapsed : 0 });
    g.others = s.players.filter((p) => p.id !== S.id);
    const all = s.players.map((p) => (p.id === S.id ? { ...p, dist: g.y / 10, finished: g.finished, time: g.elapsed } : p))
      .sort((a, b) => (a.finished && b.finished ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist));
    $('#raceBoard').innerHTML = '<b>Course · 3000 m</b><br>' + all.map((p, i) => `${i + 1}. <span style="color:${p.color}">${escapeHtml(p.name)}</span> ${p.finished ? p.time.toFixed(1) + 's' : Math.floor(p.dist) + 'm'}`).join('<br>');
  } catch {}
}

showMenu('play');
