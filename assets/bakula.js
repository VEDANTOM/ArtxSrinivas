/* Bakula bloom: a living canvas behind the article.
   Pure canvas, no libraries. Draws into <canvas id="bakula-canvas">.
   Respects prefers-reduced-motion (draws one still frame). */
(function () {
'use strict';
const cv = document.getElementById('bakula-canvas');
if (!cv) return;
const ctx = cv.getContext('2d');
const TAU = Math.PI * 2;
const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
let W = 0, H = 0, DPR = 1, R = 1, CY = 0.4;

function resize(force) {
  const w = innerWidth, h = innerHeight;
  // Mobile browsers change innerHeight while scrolling (address bar); ignore small height-only changes.
  if (!force && W && w === W && Math.abs(h - H) < 160) return;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = w; H = h;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  layout();
  if (still) frame(performance.now(), true);
}
addEventListener('resize', () => resize(false));

// Fit the bloom into the space above the title block, so the flower and the words never fight.
const stageInner = document.querySelector('.stage-inner');
function layout() {
  const top = 74;                                   // room for the masthead
  const textTop = stageInner ? stageInner.getBoundingClientRect().top + scrollY - 12 : H * 0.62;
  const avail = Math.max(180, textTop - top);       // flower stays clear of the words
  R = Math.min(avail * 0.43, W * 0.36, H * 0.3);
  CY = (top + avail / 2) / H;
  if (still) frame(performance.now(), true);
}
if (stageInner && window.ResizeObserver) new ResizeObserver(() => { if (W) layout(); }).observe(stageInner);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(); });

// ---------- helpers ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(4271);
const rnd = (a, b) => a + rand() * (b - a);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// ---------- flower ----------
// A bakula flower: 8 greenish sepals behind, then 8 petals each split into 3
// narrow strap lobes (24 in all) forming a creamy star, with a golden throat,
// 8 small stamens alternating with 8 staminodes, and a tiny central pistil.
function makeFlower() {
  return {
    rot: rnd(0, TAU),
    lobes: Array.from({ length: 24 }, () => ({ l: rnd(0.92, 1.06), ph: rnd(0, TAU), w: rnd(0.9, 1.12) })),
  };
}

function lobePath(L, wid, bend) {
  const N = 16, top = [], bot = [];
  for (let k = 0; k <= N; k++) {
    const s = k / N;
    const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.85);
    const y = bend * s * s;
    top.push([0.07 + L * s, -w + y]); bot.push([0.07 + L * s, w + y]);
  }
  ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  for (let k = N; k >= 0; k--) ctx.lineTo(bot[k][0], bot[k][1]);
  ctx.closePath();
}

function drawFlower(f, b, t, detail) {
  ctx.save(); ctx.rotate(f.rot);

  // soft contact shadow
  let g = ctx.createRadialGradient(0.04, 0.06, 0.15, 0.04, 0.06, 1.15);
  g.addColorStop(0, 'rgba(0,0,0,0.30)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0.04, 0.06, 1.15, 0, TAU); ctx.fill();

  // sepals (two whorls of four, alternating lengths)
  for (let i = 0; i < 8; i++) {
    const L = (i % 2 ? 0.52 : 0.62) * b;
    ctx.save(); ctx.rotate(i * TAU / 8 + TAU / 16);
    ctx.beginPath(); ctx.moveTo(0.04, 0);
    ctx.bezierCurveTo(L * 0.3, -0.12, L * 0.75, -0.09, L, 0);
    ctx.bezierCurveTo(L * 0.75, 0.09, L * 0.3, 0.12, 0.04, 0);
    const sg = ctx.createLinearGradient(0, 0, L, 0);
    sg.addColorStop(0, '#9a9a52'); sg.addColorStop(1, '#6b6a36');
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(60,55,25,0.5)'; ctx.lineWidth = 0.004; ctx.stroke();
    ctx.restore();
  }

  // 24 strap-shaped petal lobes, in 8 groups of 3
  for (let gI = 0; gI < 8; gI++) {
    const bb = smooth(0, 1, clamp(b * 1.3 - 0.3 * gI / 8));
    for (let j = 0; j < 3; j++) {
      const lb = f.lobes[gI * 3 + j];
      const L = (j === 1 ? 1.0 : 0.9) * lb.l * bb;
      if (L < 0.02) continue;
      const wid = 0.05 * lb.w;
      const bend = (j - 1) * 0.05 + Math.sin(t * 0.8 + lb.ph) * 0.012;
      ctx.save(); ctx.rotate(gI * TAU / 8 + (j - 1) * 0.19);
      lobePath(L, wid, bend);
      const lg = ctx.createLinearGradient(0.07, 0, L + 0.07, 0);
      lg.addColorStop(0, '#ecd78e'); lg.addColorStop(0.2, '#fbf1cf');
      lg.addColorStop(0.6, '#fffaf0'); lg.addColorStop(1, '#f2e7c9');
      ctx.fillStyle = lg; ctx.fill();
      ctx.strokeStyle = 'rgba(190,165,90,0.35)'; ctx.lineWidth = 0.003; ctx.stroke();
      if (detail) {
        ctx.strokeStyle = 'rgba(200,175,100,0.35)'; ctx.lineWidth = 0.0025;
        ctx.beginPath(); ctx.moveTo(0.1, 0); ctx.quadraticCurveTo(L * 0.5, bend * 0.25, 0.07 + L * 0.92, bend * 0.85); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // golden throat
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.24);
  g.addColorStop(0, 'rgba(243,214,110,0.95)'); g.addColorStop(0.6, 'rgba(246,226,150,0.55)'); g.addColorStop(1, 'rgba(250,240,190,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.24, 0, TAU); ctx.fill();

  if (detail) {
    const grow = smooth(0.4, 1, b);
    // staminodes (pointed, pale) alternating with stamens
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * TAU / 8);
      ctx.beginPath(); ctx.moveTo(0.06, -0.018);
      ctx.quadraticCurveTo(0.12 * grow, -0.022, 0.18 * grow, 0);
      ctx.quadraticCurveTo(0.12 * grow, 0.022, 0.06, 0.018); ctx.closePath();
      ctx.fillStyle = '#f9efc0'; ctx.fill();
      ctx.strokeStyle = 'rgba(190,160,80,0.5)'; ctx.lineWidth = 0.003; ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * TAU / 8 + TAU / 16);
      ctx.strokeStyle = '#f3e7a8'; ctx.lineWidth = 0.011; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(0.12 * grow, 0); ctx.stroke();
      const ag = ctx.createLinearGradient(0, -0.02, 0, 0.02);
      ag.addColorStop(0, '#f2d870'); ag.addColorStop(1, '#bf9530');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.ellipse(0.15 * grow, 0, 0.05, 0.02, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,248,190,0.7)';
      ctx.beginPath(); ctx.ellipse(0.145 * grow, -0.006, 0.025, 0.006, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // pistil
  g = ctx.createRadialGradient(-0.008, -0.008, 0, 0, 0, 0.04);
  g.addColorStop(0, '#eaf5a0'); g.addColorStop(1, '#8fae45');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, detail ? 0.035 : 0.05, 0, TAU); ctx.fill();

  ctx.restore();
}

function placeFlower(x, y, scale, tilt, rot, f, b, t, detail) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale * tilt);
  drawFlower(f, b, t, detail);
  ctx.restore();
}

// ---------- leaf (glossy, elliptic, wavy margin) ----------
function leafOutline(wid, ph) {
  const N = 40, top = [], bot = [];
  for (let k = 0; k <= N; k++) {
    const s = k / N, base = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 0.85);
    top.push([s, -wid * base * (1 + 0.05 * Math.sin(s * 30 + ph))]);
    bot.push([s, wid * base * (1 + 0.05 * Math.sin(s * 30 + ph + 1.5))]);
  }
  ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  for (let k = N; k >= 0; k--) ctx.lineTo(bot[k][0], bot[k][1]);
  ctx.closePath();
}
function drawLeaf(wid, tone, ph) {
  leafOutline(wid, ph);
  let g = ctx.createLinearGradient(0, -wid, 0, wid);
  g.addColorStop(0, `rgb(${14 + 10 * tone | 0},${52 + 26 * tone | 0},${28 + 12 * tone | 0})`);
  g.addColorStop(0.5, `rgb(${26 + 14 * tone | 0},${96 + 30 * tone | 0},${48 + 14 * tone | 0})`);
  g.addColorStop(1, `rgb(${10 + 8 * tone | 0},${40 + 22 * tone | 0},${22 + 10 * tone | 0})`);
  ctx.fillStyle = g; ctx.fill();
  // gloss
  g = ctx.createLinearGradient(0, 0, 1, 0);
  g.addColorStop(0, 'rgba(220,255,200,0)'); g.addColorStop(0.45, 'rgba(220,255,200,0.14)'); g.addColorStop(1, 'rgba(220,255,200,0)');
  ctx.fillStyle = g; ctx.fill();
  // midrib and lateral veins
  ctx.strokeStyle = 'rgba(190,230,150,0.5)'; ctx.lineWidth = 0.008; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0.96, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,230,150,0.25)'; ctx.lineWidth = 0.004;
  for (let k = 1; k <= 9; k++) {
    const s0 = 0.08 + k * 0.085, wv = wid * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(0.98, s0 + 0.12), 0.85)), 0.85) * 0.88;
    for (const sg of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s0, 0);
      ctx.quadraticCurveTo(s0 + 0.04, sg * wv * 0.5, s0 + 0.12, sg * wv); ctx.stroke();
    }
  }
}

// ---------- scene data ----------
const leaves = Array.from({ length: 11 }, (_, i) => ({
  a: i / 11 * TAU + rnd(-0.15, 0.15), len: rnd(1.05, 1.4), wid: rnd(0.2, 0.23),
  ph: rnd(0, TAU), tone: rnd(0, 1), r0: rnd(0.15, 0.35),
}));
const smalls = [[-1.0, -0.5, 0.40, 0.78], [0.98, -0.55, 0.44, 0.72], [0.92, 0.62, 0.36, 0.80],
                [-0.85, 0.72, 0.40, 0.66], [0.05, -1.05, 0.32, 0.70], [0.10, 1.05, 0.34, 0.75]]
  .map(([x, y, s, tilt]) => ({ x, y, s, tilt, rot: rnd(0, TAU), f: makeFlower(), ph: rnd(0, TAU) }));
const mainF = makeFlower();
const falling = Array.from({ length: 14 }, () => ({
  x: rnd(-1, 1), y: rnd(-1.1, 1.1), s: rnd(0.07, 0.12), sp: rnd(0.025, 0.06),
  ph: rnd(0, TAU), spin: rnd(-0.6, 0.6), f: makeFlower(),
}));
const specks = Array.from({ length: 60 }, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), r: rnd(0.6, 1.8), sp: rnd(0.008, 0.03), ph: rnd(0, TAU) }));

// ---------- interaction ----------
let mx = 0, my = 0, tmx = 0, tmy = 0, t = 0, bt = still ? 99 : 0, last = performance.now();
addEventListener('pointermove', e => { tmx = e.clientX / W * 2 - 1; tmy = e.clientY / H * 2 - 1; });
window.bakulaBloom = () => { if (!still) bt = 0; };

const ease = x => 1 - Math.pow(1 - clamp(x), 3);
let lastDraw = 0;

// ---------- main loop ----------
function frame(now, once) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  // While the reader is deep in the text, draw at ~30fps to stay light on phones.
  if (!once && scrollY > H * 0.9 && now - lastDraw < 33) { requestAnimationFrame(frame); return; }
  lastDraw = now;
  t += dt; bt += dt;
  mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
  const cx = W / 2, cy = H * CY;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // background: deep green with a warm glow behind the flower
  let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#16241b'); g.addColorStop(1, '#030605');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.6);
  g.addColorStop(0, 'rgba(240,210,120,0.20)'); g.addColorStop(1, 'rgba(240,210,120,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // golden specks drifting up
  for (const s of specks) {
    const y = ((s.y - t * s.sp + 3) % 2) - 1, x = s.x + Math.sin(t * 0.3 + s.ph) * 0.03;
    ctx.fillStyle = `rgba(245,225,150,${0.10 + 0.12 * Math.sin(t + s.ph)})`;
    ctx.beginPath(); ctx.arc(cx + x * W * 0.5, cy + y * H * 0.5, s.r, 0, TAU); ctx.fill();
  }

  // leaves (rosette behind the flowers)
  const lg = ease(bt / 1.6);
  for (const l of leaves) {
    ctx.save();
    ctx.translate(cx - mx * R * 0.03 + Math.cos(l.a) * l.r0 * R, cy - my * R * 0.03 + Math.sin(l.a) * l.r0 * R);
    ctx.rotate(l.a + Math.sin(t * 0.5 + l.ph) * 0.03);
    const sc = l.len * R * lg; ctx.scale(sc, sc);
    drawLeaf(l.wid, l.tone, l.ph);
    ctx.restore();
  }

  // smaller flowers, tilted so they feel angled toward the viewer
  smalls.forEach((s, i) => {
    const b = ease((bt - 0.35 * (i + 1)) / 2.6);
    if (b <= 0.01) return;
    const sway = Math.sin(t * 0.6 + s.ph) * 0.02;
    placeFlower(cx + s.x * R + mx * R * 0.04, cy + s.y * R + my * R * 0.04 + sway * R,
      s.s * R, s.tilt, s.rot + Math.sin(t * 0.25 + s.ph) * 0.05, s.f, b, t, true);
  });

  // main flower
  placeFlower(cx + mx * R * 0.02, cy + my * R * 0.02, 0.8 * R, 1, Math.sin(t * 0.2) * 0.04,
    mainF, ease(bt / 3.2), t, true);

  // falling flowers (bakula blossoms drop when ripe)
  ctx.globalAlpha = 0.92;
  for (const f of falling) {
    const yy = ((f.y + t * f.sp * 2 + 1.1) % 2.2) - 1.1;
    const px = cx + f.x * W * 0.5 + Math.sin(t * 0.6 + f.ph) * 0.04 * W + mx * R * 0.08;
    const py = cy + yy * H * 0.55;
    const tilt = 0.3 + 0.7 * Math.abs(Math.cos(t * 0.8 + f.ph));
    placeFlower(px, py, f.s * R, tilt, f.ph + t * f.spin, f.f, 1, t, false);
  }
  ctx.globalAlpha = 1;

  if (!once && !still) requestAnimationFrame(frame);
}

// Test hook: ?t=12 renders a single settled frame at that time (used to make the thumbnail).
if (params.has('t')) { t = parseFloat(params.get('t')) || 0; bt = 99; resize(true); frame(performance.now(), true); }
else { resize(true); if (still) frame(performance.now(), true); else requestAnimationFrame(frame); }
})();
