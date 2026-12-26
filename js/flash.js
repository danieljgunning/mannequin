// Tattoo artwork: the flash designs (drawn in sigils.js), lettering and uploads.
// Every design is drawn on a 512 x 512 canvas in one ink colour (black here;
// the tattoo material tints it).
import { SIGILS } from './sigils.js';

export const ART = 512;
const TAU = Math.PI * 2;

const blank = () => { const c = document.createElement('canvas'); c.width = c.height = ART; return c; };

function pen(g, w = 7) {
  g.strokeStyle = g.fillStyle = '#000';
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
}
const path = (g, fn, { fill = false, stroke = true } = {}) => { g.beginPath(); fn(g); if (fill) g.fill(); if (stroke) g.stroke(); };
/** Cut a hole so an outline shape hides what is behind it. */
const erase = (g, fn) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); fn(g); g.fill(); g.restore(); };
/** Dotwork shading that thins out along a direction. */
function stipple(g, inside, x0, y0, x1, y1, n, density, seed = 1) {
  let s = seed * 9301 + 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = new Path2D(), m = g.getTransform();
  inside(p);
  // isPointInPath wants canvas pixels, not the design's own coordinates.
  const within = (x, y) => g.isPointInPath(p, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
  g.save();
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    if (r() < density(x, y) && within(x, y)) { g.beginPath(); g.arc(x, y, 1.5 + r() * 0.9, 0, TAU); g.fill(); }
  }
  g.restore();
}

const leaf = (g, x, y, a, l, w, vein = true) => {
  g.save(); g.translate(x, y); g.rotate(a);
  const f = (q) => { q.moveTo(0, 0); q.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.85, l, 0); q.bezierCurveTo(l * 0.7, w * 0.85, l * 0.25, w, 0, 0); };
  erase(g, f); path(g, f);
  if (vein) {
    const lw = g.lineWidth; g.lineWidth = lw * 0.6;
    path(g, (q) => { q.moveTo(l * 0.08, 0); q.lineTo(l * 0.84, 0); for (let i = 1; i < 5; i++) { const t = i / 5.6; q.moveTo(l * t, 0); q.lineTo(l * (t + 0.13), w * 0.42 * Math.sin(Math.PI * (t + 0.1))); } });
    g.lineWidth = lw;
  }
  g.restore();
};

/** The first set, no longer on the wall. Looks saved with one still need it. */
const DESIGNS = {
  fern: ['Fern sprig', (g) => {
    pen(g, 6);
    const at = (t) => [256 + 34 * Math.sin(t * 2.7), 484 - t * 440];
    path(g, (q) => { q.moveTo(...at(0)); for (let i = 1; i <= 40; i++) q.lineTo(...at(i / 40)); });
    for (let i = 1; i < 12; i++) {
      const t = 0.1 + (i / 12) * 0.86, [x, y] = at(t), l = 148 * Math.sin(Math.PI * (0.2 + t * 0.72)), up = -Math.PI / 2;
      leaf(g, x, y, up - 1.05 + t * 0.35, l, l * 0.17);
      leaf(g, x, y, up + 1.05 - t * 0.35, l, l * 0.17);
    }
    leaf(g, ...at(0.97), -Math.PI / 2 + 0.1, 46, 10);
  }],
  rose: ['Rose', (g) => {
    pen(g, 7);
    for (const [a, l] of [[2.55, 190], [0.62, 190], [1.62, 176]]) leaf(g, 256, 270, a, l + 36, 48);
    // Petals from the outside in, each covering the last.
    const petal = (cx, cy, a, r, w) => {
      const f = (q) => {
        q.moveTo(cx, cy);
        const p = (d, k) => [cx + Math.cos(a + d) * r * k, cy + Math.sin(a + d) * r * k];
        q.bezierCurveTo(...p(-w * 1.25, 0.55), ...p(-w * 1.05, 1.08), ...p(-w * 0.35, 1.02));
        q.quadraticCurveTo(...p(0, 0.93), ...p(w * 0.35, 1.02));
        q.bezierCurveTo(...p(w * 1.05, 1.08), ...p(w * 1.25, 0.55), cx, cy);
      };
      erase(g, f); path(g, f);
      stipple(g, f, cx - r, cy - r, cx + r, cy + r, 2600 * (r / 170), (x, y) => { const d = Math.hypot(x - cx, y - cy) / r; return Math.max(0, 1.15 - d * 1.3); }, Math.round(a * 10 + r));
    };
    const X = 256, Y = 222;
    for (let i = 0; i < 5; i++) petal(X, Y, i * TAU / 5 - 0.3, 172, 0.78);
    for (let i = 0; i < 5; i++) petal(X, Y, i * TAU / 5 + 0.35, 128, 0.8);
    for (let i = 0; i < 4; i++) petal(X, Y, i * TAU / 4 + 0.1, 86, 0.95);
    const core = (q) => q.arc(X, Y, 45, 0, TAU);
    erase(g, core); path(g, core);
    path(g, (q) => { for (let i = 0; i <= 70; i++) { const a = i * 0.19, r = 40 - i * 0.52; q[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.94); } });
  }],
  snake: ['Snake', (g) => {
    const at = (t) => { const a = 0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 1.2)); return [256 + 136 * a * Math.sin(t * 9.6 + 0.4), 74 + t * 380]; };
    const N = 260, wid = (t) => 25 * Math.min(1, 0.55 + t * 5) * (1 - Math.max(0, (t - 0.45) / 0.55) ** 1.7 * 0.93);
    const L = [], R = [], D = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = at(t), q = at(t + 0.002), a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = wid(t);
      L.push([p[0] + Math.sin(a) * w, p[1] - Math.cos(a) * w]); R.push([p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w]); D.push([...p, a, w]);
    }
    pen(g, 6);
    const body = (q) => { L.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); R.slice().reverse().forEach((p) => q.lineTo(...p)); q.closePath(); };
    path(g, body);
    for (let i = 12; i < N - 8; i += 7) {
      const [x, y, a, w] = D[i];
      g.save(); g.translate(x, y); g.rotate(a);
      path(g, (q) => { q.moveTo(-w * 0.42, 0); q.lineTo(0, -w * 0.62); q.lineTo(w * 0.42, 0); q.lineTo(0, w * 0.62); q.closePath(); }, { fill: (i / 7) % 2 < 1, stroke: false });
      g.lineWidth = 3; path(g, (q) => { q.moveTo(0, -w); q.lineTo(0, -w * 0.68); q.moveTo(0, w); q.lineTo(0, w * 0.68); });
      g.restore();
    }
    const [hx, hy, ha] = D[0];
    g.save(); g.translate(hx, hy); g.rotate(ha + Math.PI); g.lineWidth = 6;
    const head = (q) => { q.moveTo(-8, -15); q.bezierCurveTo(12, -36, 40, -30, 62, -10); q.quadraticCurveTo(70, 0, 62, 10); q.bezierCurveTo(40, 30, 12, 36, -8, 15); q.closePath(); };
    erase(g, head); path(g, head);
    path(g, (q) => { q.arc(34, -14, 4.5, 0, TAU); }, { fill: true }); path(g, (q) => { q.arc(34, 14, 4.5, 0, TAU); }, { fill: true });
    g.lineWidth = 4; path(g, (q) => { q.moveTo(68, 0); q.lineTo(92, 0); q.lineTo(106, -10); q.moveTo(92, 0); q.lineTo(106, 10); });
    g.restore();
  }],
  moth: ['Moth', (g) => {
    pen(g, 7);
    for (const s of [-1, 1]) {
      g.save(); g.translate(256, 0); g.scale(s, 1);
      const low = (q) => { q.moveTo(8, 268); q.bezierCurveTo(60, 262, 150, 300, 146, 356); q.bezierCurveTo(140, 412, 84, 420, 62, 380); q.bezierCurveTo(44, 348, 20, 330, 8, 300); };
      const up = (q) => { q.moveTo(8, 226); q.bezierCurveTo(50, 150, 150, 96, 232, 108); q.bezierCurveTo(238, 170, 214, 250, 160, 288); q.bezierCurveTo(110, 304, 44, 290, 8, 262); q.closePath(); };
      path(g, low); stipple(g, low, 0, 250, 170, 430, 2600, (x, y) => Math.max(0, 1 - x / 120), 3);
      erase(g, up); path(g, up); stipple(g, up, 0, 90, 240, 310, 4200, (x) => Math.max(0, 1 - x / 150), 5);
      const eye = (q) => q.arc(136, 196, 27, 0, TAU);
      erase(g, eye); path(g, eye); path(g, (q) => q.arc(136, 196, 13, 0, TAU), { fill: true });
      path(g, (q) => q.arc(98, 350, 13, 0, TAU), { fill: true });
      g.lineWidth = 4; path(g, (q) => { q.moveTo(216, 122); q.bezierCurveTo(212, 180, 190, 232, 150, 268); });
      g.lineWidth = 5; path(g, (q) => { q.moveTo(8, 176); q.bezierCurveTo(24, 130, 50, 104, 84, 92); });
      g.lineWidth = 3; path(g, (q) => { for (let i = 1; i < 9; i++) { const t = i / 9, x = 8 + 76 * t, y = 176 - 84 * Math.sin(t * 1.55); q.moveTo(x, y); q.lineTo(x + 13, y + 9); q.moveTo(x, y); q.lineTo(x - 3, y - 15); } });
      g.restore();
    }
    g.lineWidth = 6;
    const b = (q) => q.ellipse(256, 292, 21, 92, 0, 0, TAU), h = (q) => q.arc(256, 192, 19, 0, TAU);
    erase(g, b); path(g, b); erase(g, h); path(g, h, { fill: true });
    for (let i = 0; i < 7; i++) path(g, (q) => { const y = 246 + i * 20, w = 20 * Math.sqrt(Math.max(0, 1 - ((y - 292) / 92) ** 2)); q.moveTo(256 - w, y); q.quadraticCurveTo(256, y + 11, 256 + w, y); });
  }],
  dagger: ['Dagger', (g) => {
    pen(g, 7);
    const blade = (q) => { q.moveTo(230, 192); q.lineTo(234, 400); q.lineTo(256, 484); q.lineTo(278, 400); q.lineTo(282, 192); q.closePath(); };
    path(g, blade); path(g, (q) => { q.moveTo(256, 196); q.lineTo(256, 440); });
    stipple(g, (q) => { q.moveTo(256, 192); q.lineTo(256, 484); q.lineTo(278, 400); q.lineTo(282, 192); q.closePath(); }, 256, 192, 284, 484, 1500, (x, y) => 0.25 + (x - 256) / 40, 2);
    const guard = (q) => { q.moveTo(164, 160); q.bezierCurveTo(196, 186, 220, 170, 256, 170); q.bezierCurveTo(292, 170, 316, 186, 348, 160); q.bezierCurveTo(356, 190, 330, 206, 300, 200); q.lineTo(212, 200); q.bezierCurveTo(182, 206, 156, 190, 164, 160); };
    erase(g, guard); path(g, guard, { fill: true });
    path(g, (q) => { q.roundRect(238, 74, 36, 96, 8); });
    for (let i = 0; i < 5; i++) path(g, (q) => { q.moveTo(238, 92 + i * 17); q.lineTo(274, 80 + i * 17); });
    path(g, (q) => q.arc(256, 52, 21, 0, TAU)); path(g, (q) => q.arc(256, 52, 8, 0, TAU), { fill: true });
  }],
  sun: ['Sun', (g) => {
    pen(g, 7);
    path(g, (q) => q.arc(256, 256, 92, 0, TAU)); g.lineWidth = 4; path(g, (q) => q.arc(256, 256, 78, 0, TAU));
    g.lineWidth = 6;
    for (let i = 0; i < 16; i++) {
      g.save(); g.translate(256, 256); g.rotate(i * TAU / 16);
      if (i % 2) path(g, (q) => { q.moveTo(106, -13); q.bezierCurveTo(140, -30, 158, 14, 196, -6); q.bezierCurveTo(166, 34, 140, 0, 106, 13); q.closePath(); });
      else path(g, (q) => { q.moveTo(106, -17); q.lineTo(228, 0); q.lineTo(106, 17); q.closePath(); q.moveTo(106, 0); q.lineTo(222, 0); });
      g.restore();
    }
    stipple(g, (q) => q.arc(256, 256, 76, 0, TAU), 176, 176, 336, 336, 2600, (x, y) => Math.max(0, (x + y - 480) / 130), 4);
    g.lineWidth = 5;
    for (const s of [-1, 1]) {
      path(g, (q) => { q.moveTo(256 + s * 14, 246); q.quadraticCurveTo(256 + s * 30, 260, 256 + s * 48, 244); });
      path(g, (q) => { q.moveTo(256 + s * 12, 226); q.quadraticCurveTo(256 + s * 32, 212, 256 + s * 50, 226); });
    }
    path(g, (q) => { q.moveTo(256, 232); q.lineTo(249, 274); q.lineTo(260, 276); }); path(g, (q) => { q.moveTo(232, 294); q.quadraticCurveTo(256, 312, 280, 294); });
  }],
  moon: ['Moon phases', (g) => {
    pen(g, 6);
    [[-2, 26], [-1, 36], [0, 56], [1, 36], [2, 26]].forEach(([i, r]) => {
      const x = 256 + i * 88 + Math.sign(i) * 14, y = 256;
      path(g, (q) => q.arc(x, y, r, 0, TAU));
      if (!i) { stipple(g, (q) => q.arc(x, y, r, 0, TAU), x - r, y - r, x + r, y + r, 1500, (px, py) => Math.max(0, (px - x + py - y) / r - 0.05), 2); for (const [a, b, c] of [[-16, -14, 9], [14, 8, 6], [-8, 22, 5]]) path(g, (q) => q.arc(x + a, y + b, c, 0, TAU)); return; }
      const s = Math.sign(i), k = Math.abs(i) === 1 ? 0.15 : -0.5;
      path(g, (q) => { q.arc(x, y, r, -Math.PI / 2, Math.PI / 2, s < 0); q.ellipse(x, y, r * Math.abs(k), r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === (s < 0)); }, { fill: true, stroke: false });
    });
    g.lineWidth = 4;
    for (const s of [-1, 1]) { path(g, (q) => { q.moveTo(256, 256 + s * 74); q.lineTo(256, 256 + s * 132); }); path(g, (q) => { const y = 256 + s * 150; q.moveTo(256, y - 14); q.quadraticCurveTo(256, y, 268, y); q.quadraticCurveTo(256, y, 256, y + 14); q.quadraticCurveTo(256, y, 244, y); q.quadraticCurveTo(256, y, 256, y - 14); }, { fill: true }); }
  }],
  mandala: ['Mandala', (g) => {
    pen(g, 5);
    const ring = (n, fn) => { for (let i = 0; i < n; i++) { g.save(); g.translate(256, 256); g.rotate((i * TAU) / n); fn(i); g.restore(); } };
    ring(16, () => { path(g, (q) => { q.moveTo(168, -30); q.quadraticCurveTo(208, -24, 238, 0); q.quadraticCurveTo(208, 24, 168, 30); }); path(g, (q) => q.arc(192, 0, 6, 0, TAU), { fill: true }); });
    path(g, (q) => q.arc(256, 256, 166, 0, TAU));
    ring(8, () => { const f = (q) => { q.moveTo(70, 0); q.bezierCurveTo(90, -56, 136, -46, 160, 0); q.bezierCurveTo(136, 46, 90, 56, 70, 0); }; path(g, f); stipple(g, f, 60, -60, 165, 60, 900, (x) => Math.max(0, 1 - (x - 66) / 70), 6); path(g, (q) => { q.moveTo(92, 0); q.quadraticCurveTo(116, -20, 140, 0); q.quadraticCurveTo(116, 20, 92, 0); }); });
    ring(8, () => path(g, (q) => { q.arc(150, 58, 5, 0, TAU); }, { fill: true }));
    path(g, (q) => q.arc(256, 256, 66, 0, TAU));
    ring(12, () => path(g, (q) => { q.moveTo(26, 0); q.quadraticCurveTo(42, -15, 60, 0); q.quadraticCurveTo(42, 15, 26, 0); }, { fill: true }));
    path(g, (q) => q.arc(256, 256, 18, 0, TAU)); path(g, (q) => q.arc(256, 256, 7, 0, TAU), { fill: true });
  }],
  swallow: ['Swallow', (g) => {
    pen(g, 7);
    g.translate(512, 0); g.scale(-1, 1);
    const wing = (q) => { q.moveTo(214, 232); q.bezierCurveTo(196, 150, 236, 78, 330, 34); q.bezierCurveTo(318, 100, 324, 160, 300, 238); q.closePath(); };
    const far = (q) => { q.moveTo(196, 226); q.bezierCurveTo(140, 200, 92, 140, 84, 60); q.bezierCurveTo(150, 90, 214, 140, 236, 214); q.closePath(); };
    const tail = (q) => { q.moveTo(330, 288); q.bezierCurveTo(390, 306, 440, 372, 470, 452); q.bezierCurveTo(424, 412, 392, 388, 366, 376); q.bezierCurveTo(384, 408, 388, 444, 384, 482); q.bezierCurveTo(362, 424, 326, 372, 290, 330); q.closePath(); };
    const body = (q) => { q.moveTo(66, 236); q.bezierCurveTo(92, 226, 104, 200, 142, 198); q.bezierCurveTo(200, 198, 290, 226, 342, 296); q.bezierCurveTo(330, 330, 304, 344, 284, 338); q.bezierCurveTo(214, 336, 150, 312, 118, 262); q.bezierCurveTo(104, 246, 86, 244, 66, 236); };
    path(g, far, { fill: true }); path(g, tail, { fill: true }); erase(g, body); path(g, body); erase(g, wing); path(g, wing);
    stipple(g, wing, 190, 30, 340, 245, 5200, (x, y) => Math.max(0.05, 1 - Math.hypot(x - 330, y - 50) / 190 + 0.25), 3);
    g.lineWidth = 4; for (let i = 0; i < 5; i++) path(g, (q) => { q.moveTo(226 + i * 16, 226); q.quadraticCurveTo(222 + i * 18, 150 - i * 8, 262 + i * 13, 92 - i * 9); });
    path(g, (q) => { q.moveTo(80, 236); q.bezierCurveTo(100, 206, 130, 200, 160, 202); q.bezierCurveTo(140, 222, 118, 236, 80, 236); }, { fill: true });
    erase(g, (q) => q.arc(127, 214, 5.5, 0, TAU));
  }],
  heart: ['Heart and banner', (g) => {
    pen(g, 8);
    const h = (q) => { q.moveTo(256, 446); q.bezierCurveTo(110, 344, 66, 250, 92, 170); q.bezierCurveTo(116, 96, 214, 88, 256, 168); q.bezierCurveTo(298, 88, 396, 96, 420, 170); q.bezierCurveTo(446, 250, 402, 344, 256, 446); };
    path(g, h); stipple(g, h, 70, 90, 440, 446, 9000, (x, y) => Math.max(0, (x - 250) / 260 + (y - 280) / 330), 8);
    for (const s of [-1, 1]) { const t = (q) => { q.moveTo(256 + s * 170, 262); q.lineTo(256 + s * 238, 236); q.lineTo(256 + s * 214, 278); q.lineTo(256 + s * 240, 316); q.lineTo(256 + s * 170, 326); q.closePath(); }; erase(g, t); path(g, t); }
    const b = (q) => { q.moveTo(58, 240); q.quadraticCurveTo(256, 312, 454, 240); q.lineTo(454, 304); q.quadraticCurveTo(256, 376, 58, 304); q.closePath(); };
    erase(g, b); path(g, b);
  }],
  band: ['Thorn band', (g) => {
    pen(g, 9);
    const y = (x, s) => 256 + s * 17 * Math.sin((x / 512) * TAU * 3);
    for (const s of [-1, 1]) path(g, (q) => { for (let x = 0; x <= 512; x += 6) q[x ? 'lineTo' : 'moveTo'](x, y(x, s)); });
    for (let i = 0; i < 6; i++) { const x = 512 * ((i + 0.5) / 6), s = i % 2 ? 1 : -1; for (const k of [-1, 1]) path(g, (q) => { q.moveTo(x - 14, 256 + k * 17); q.quadraticCurveTo(x + s * 4, 256 + k * 26, x + s * 20, 256 + k * 62); q.quadraticCurveTo(x + 10, 256 + k * 32, x + 14, 256 + k * 17); q.closePath(); }, { fill: true, stroke: false }); }
  }],
  wave: ['Wave', (g) => {
    pen(g, 7);
    path(g, (q) => q.arc(330, 170, 74, 0, TAU)); stipple(g, (q) => q.arc(330, 170, 74, 0, TAU), 256, 96, 404, 244, 2600, (x, y) => Math.max(0, (y - 130) / 120), 9);
    const w = (q) => { q.moveTo(40, 420); q.bezierCurveTo(60, 250, 150, 130, 262, 132); q.bezierCurveTo(330, 138, 344, 206, 300, 232); q.bezierCurveTo(300, 196, 262, 190, 244, 222); q.bezierCurveTo(222, 268, 262, 350, 472, 372); q.lineTo(472, 420); q.closePath(); };
    erase(g, w); path(g, w);
    g.lineWidth = 5;
    for (let i = 1; i < 6; i++) { const t = i * 15; path(g, (q) => { q.moveTo(40 + t * 1.7, 420); q.bezierCurveTo(70 + t * 1.2, 280 + t * 0.4, 150 + t * 0.55, 168 + t * 0.5, 226 + t * 0.12, 160 + t * 0.75); }); }
    for (const [x, y, r] of [[318, 146, 9], [340, 176, 7], [330, 220, 8], [296, 116, 6], [356, 206, 5]]) { erase(g, (q) => q.arc(x, y, r, 0, TAU)); path(g, (q) => q.arc(x, y, r, 0, TAU)); }
    for (let i = 0; i < 3; i++) path(g, (q) => { q.moveTo(60 + i * 40, 442 + i * 16); q.quadraticCurveTo(256, 430 + i * 16, 450 - i * 40, 442 + i * 16); });
  }],
};

export const FLASH = Object.fromEntries(Object.entries(SIGILS).map(([id, [name]]) => [id, name]));

const cache = new Map(), waiting = new Map(), FINE = 2; // drawn at twice the size, since some run the length of a back
let needle = null;
/** Asks for a design in the background (needle.js). If that can't be had, it comes back empty rather than never. */
function sent(id, size) {
  if (!needle) {
    needle = new Worker(new URL('./needle.js', import.meta.url), { type: 'module' });
    needle.onmessage = ({ data: { id, size, image } }) => { const c = blank(); c.width = c.height = size; c.getContext('2d').putImageData(image, 0, 0); waiting.get(`${id} ${size}`)?.(c); waiting.delete(`${id} ${size}`); };
    needle.onerror = (e) => { console.error('Needle:', e.message); for (const ok of waiting.values()) ok(blank()); waiting.clear(); needle = null; };
  }
  return new Promise((ok) => { waiting.set(`${id} ${size}`, ok); needle.postMessage({ id, size }); });
}
function drawn(id, size) {
  if (SIGILS[id]) return sent(id, size);
  const c = blank(), g = c.getContext('2d'); c.width = c.height = size; g.scale(size / ART, size / ART); (DESIGNS[id] || DESIGNS.fern)[1](g);
  return c;
}
/** A design's artwork, in a moment. With `size`, a small one for a button. */
export function flashArt(id, size) {
  const key = size ? `${id} ${size}` : id; if (cache.has(key)) return cache.get(key);
  const art = (async () => {
    // The small ones all come from one drawing, halved until it is near the size, or fine lines break up.
    if (!size) return drawn(id, ART * FINE);
    let c = await (cache.get(`${id} of`) || (cache.set(`${id} of`, Promise.resolve(drawn(id, ART))), cache.get(`${id} of`)));
    while (c.width > size) { const n = Math.max(size, c.width / 2), q = blank(); q.width = q.height = n; const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n, n); c = q; }
    return c;
  })();
  cache.set(key, art);
  return art;
}

export const LETTERING = {
  blackletter: { name: 'Blackletter', css: '"Pirata One"', size: 1.1 },
  script: { name: 'Script', css: '"Mrs Saint Delafield"', size: 1.5 },
  typewriter: { name: 'Typewriter', css: '"Special Elite"', size: 0.86 },
  caps: { name: 'Fine capitals', css: '"Cinzel"', size: 0.86 },
};

/** The list of lettering fonts comes in on its own time, so that the page needn't wait for it. Until then asking for one finds nothing. */
const faces = new Promise((ok) => { const l = document.querySelector('link[media=print]'); if (!l) return ok(); l.addEventListener('load', ok); l.addEventListener('error', ok); setTimeout(ok, 6000); });

export async function textArt(text, font) {
  const f = LETTERING[font] || LETTERING.script;
  const lines = (text || ' ').split('\n').slice(0, 4);
  try { await faces; await document.fonts.load(`80px ${f.css}`, text); } catch { /* fall back to a system face */ }
  const c = blank(), g = c.getContext('2d');
  let size = 200 * f.size;
  g.font = `${size}px ${f.css}, serif`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
  size = Math.min(size, (size * 440) / widest, 440 / lines.length / (f.size > 1.3 ? 0.7 : 1.05));
  g.font = `${size}px ${f.css}, serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
  const lh = size * (f.size > 1.3 ? 0.7 : 1.05);
  lines.forEach((l, i) => g.fillText(l, 256, 256 + (i - (lines.length - 1) / 2) * lh));
  return c;
}

const loadImage = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('That file could not be read as an image.')); i.src = src; });

/** Fit an uploaded picture into the art square and hand back a data URL. */
export async function importImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url), c = blank(), g = c.getContext('2d');
    const w = img.naturalWidth || ART, h = img.naturalHeight || ART, k = (ART - 12) / Math.max(w, h);
    g.drawImage(img, (ART - w * k) / 2, (ART - h * k) / 2, w * k, h * k);
    return c.toDataURL('image/webp', 0.9);
  } finally { URL.revokeObjectURL(url); }
}

/** Uploaded art, always in black and grey; `stencil` keeps only the dark lines. */
export async function imageArt(data, stencil) {
  const img = await loadImage(data), c = blank(), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, ART, ART);
  const d = g.getImageData(0, 0, ART, ART), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    if (stencil) p[i + 3] *= Math.min(1, Math.max(0, (0.88 - l / 255) / 0.6));
    p[i] = p[i + 1] = p[i + 2] = stencil ? 0 : l;
  }
  g.putImageData(d, 0, 0);
  return c;
}
