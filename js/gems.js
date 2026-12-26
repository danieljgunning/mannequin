// What is stuck on his airbrushed hoodie: small dark crystals scattered over the paint, and a few silver charms. They ride on the cloth.
import * as THREE from 'three';
import { ARMHOLE, FRONT, MIDDLE, NECK, TALL, moved } from './panels.js';
import { abs, cos, cross, max, min, sin, unit, PI, TAU } from './shoes.js';

const list = (s) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number));
/** Every crystal on the back, from the photo, those on the left of it first. */
const LEFT = list(`416,439 426,440 463,439 481,449 467,455 413,452 405,460 397,468 380,464 370,475 353,479 338,483 337,463 388,492 396,494 409,501 385,505 352,506 366,520 351,526 360,529
  424,483 420,493 427,495 394,475 438,513 482,471 508,480 525,500 534,486 541,513 527,529 507,531 551,534 530,549 539,550 502,564 496,575 499,590 516,579 474,600 508,601 375,550 376,571
  344,580 338,600 342,610 362,612 399,607 408,613 415,612 408,622 412,628 382,619 366,625 368,638 391,640 406,632 404,644 424,627 378,651 385,656 397,657 414,654 447,655 377,666 385,670
  343,637 357,644 356,694 369,699 402,687 503,637`);
const RIGHT = list(`648,430 648,448 670,440 692,401 703,410 705,428 698,432 690,443 729,430 702,417 657,488 680,469 683,480 677,497 683,498 661,498 697,505 707,505 711,492 711,482 725,474 748,488
  766,492 689,517 652,538 695,559 653,598 663,610 690,584 728,511 660,572`);
const MID = list('552,470 567,488 577,497 576,449 548,440 583,438 593,526 582,526 591,636 633,472 632,478 624,482 639,482 644,487 634,489 626,496 647,496 649,506 639,515 635,531 614,545 628,541 636,549 627,556 641,569 611,590 616,629 620,515');
const HEART = list('932,770 958,775 930,792 988,770 1024,782 940,860 952,868 965,858 1026,858 977,838 976,890');
/** The charms: which, where, and how far it leans. */
const CHARMS = { back: [['star', 292, 452, 0.3], ['skull', 424, 552, 0.05], ['bow', 470, 568, -0.2], ['star', 601, 520, -0.3], ['heart', 767, 591, 0.25], ['crown', 718, 750, -0.08], ['bow', 868, 640, 0.3]], front: [['crown', 586, 452, 0], ['star', 402, 520, 0.3], ['skull', 744, 560, -0.08], ['heart', 462, 706, -0.2]] };

/** The outline of each charm in millimetres, with any holes in it. */
function shape(kind) {
  const s = new THREE.Shape(), ring = (x, y, r) => { const p = new THREE.Path(); p.absellipse(x, y, r, r * 1.15, 0, TAU, true); return p; };
  if (kind === 'heart') { s.moveTo(0, -7.5); s.bezierCurveTo(-3, -4.5, -8, -1, -7.5, 3); s.bezierCurveTo(-7, 7.5, -1.5, 7.5, 0, 3.6); s.bezierCurveTo(1.5, 7.5, 7, 7.5, 7.5, 3); s.bezierCurveTo(8, -1, 3, -4.5, 0, -7.5); }
  if (kind === 'star') for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 3.3 : 7.8; s[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r); }
  if (kind === 'crown') { s.moveTo(-6.5, -5); for (const [x, y] of [[6.5, -5], [8, 4], [3.8, 0.4], [0, 6.4], [-3.8, 0.4], [-8, 4]]) s.lineTo(x, y); s.lineTo(-6.5, -5); for (const x of [-3.6, 0, 3.6]) s.holes.push(ring(x, -2.4, 0.8)); }
  if (kind === 'skull') { s.moveTo(-3.4, -7.5); s.lineTo(3.4, -7.5); s.lineTo(3.6, -3.6); s.bezierCurveTo(8.6, -2, 7.8, 7.6, 0, 7.6); s.bezierCurveTo(-7.8, 7.6, -8.6, -2, -3.6, -3.6); s.lineTo(-3.4, -7.5); s.holes.push(ring(-2.9, 0.7, 1.75), ring(2.9, 0.7, 1.75), ring(0, -2.6, 0.7), ring(-1.2, -5.6, 0.35), ring(1.2, -5.6, 0.35)); }
  if (kind === 'bow') { s.moveTo(-1.5, 0.9); s.bezierCurveTo(-4, 5.6, -8.5, 5.4, -8, 0.6); s.bezierCurveTo(-7.8, -3.6, -4, -3.6, -1.9, -1.4); s.lineTo(-4.4, -7); s.lineTo(-2, -6.4); s.lineTo(0, -1.8); s.lineTo(2, -6.4); s.lineTo(4.4, -7); s.lineTo(1.9, -1.4); s.bezierCurveTo(4, -3.6, 7.8, -3.6, 8, 0.6); s.bezierCurveTo(8.5, 5.4, 4, 5.6, 1.5, 0.9); s.lineTo(-1.5, 0.9); s.holes.push(ring(-5, 1, 1.3), ring(5, 1, 1.3)); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelSize: 0.7, bevelThickness: 0.8, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, 0.9); g.scale(0.00102, 0.00102, 0.00102); return g;
}

export class Gems {
  constructor(g, skin, { neck, low, chest }) {
    const rest = g.getAttribute('aRest').array, lay = g.getAttribute('aLay').array, top = neck[1] + 0.004, tall = top - low, find = [1, -1].map((s) => this.finder(rest, lay, skin, s));
    const at = ([x, y], front) => find[front ? 0 : 1](((x - MIDDLE) / ARMHOLE) * chest * (front ? 1 : -1), top - ((y - NECK) / TALL) * tall);
    const all = [...[...LEFT, ...RIGHT, ...MID].map((p) => at(p, false)), ...LEFT.map((p) => at(moved(p, FRONT.right), true)), ...RIGHT.map((p) => at(moved(p, FRONT.left), true)), ...HEART.map((p) => at(moved(p, FRONT.heart), true))].filter(Boolean);
    const cut = new THREE.CylinderGeometry(0.00075, 0.00155, 0.0011, 8, 1).toNonIndexed(); cut.rotateX(PI / 2); cut.translate(0, 0, 0.0007); cut.computeVertexNormals();
    this.stones = new THREE.InstancedMesh(cut, new THREE.MeshPhysicalMaterial({ color: '#8d92a6', metalness: 0.9, roughness: 0.20, flatShading: true, clearcoat: 1, clearcoatRoughness: 0.08 }), all.length); this.stones.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.stones.receiveShadow = true; this.stones.frustumCulled = false; this.spots = all;
    const silver = (this.silver = new THREE.MeshPhysicalMaterial({ color: '#c6c8cc', metalness: 1, roughness: 0.26 })), shapes = {}; this.charms = [];
    for (const side of ['back', 'front']) for (const [kind, x, y, lean] of CHARMS[side]) { const spot = at([x, y], side === 'front'); if (!spot) continue; const mesh = new THREE.Mesh((shapes[kind] ||= shape(kind)), silver); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.charms.push({ mesh, spot, lean }); }
    this.meshes = [this.stones, ...this.charms.map((c) => c.mesh)];
  }
  /** Finds the three points of the cloth round a place on its front (1) or back (-1), by how far across and how high. */
  finder(rest, lay, skin, side) {
    const C = 0.012, cells = new Map(), key = (i, j) => (i + 60) * 500 + j;
    for (let t = 0; t < skin.length; t += 3) {
      const v = [skin[t], skin[t + 1], skin[t + 2]]; if (v.some((q) => lay[q * 4 + 1] * side < 0 || lay[q * 4 + 2] > 0.5)) continue;
      const x = v.map((q) => lay[q * 4]), y = v.map((q) => rest[q * 3 + 1]); if (max(...x) - min(...x) > 0.05) continue;
      for (let i = Math.floor(min(...x) / C); i <= Math.floor(max(...x) / C); i++) for (let j = Math.floor(min(...y) / C); j <= Math.floor(max(...y) / C); j++) { const k = key(i, j); if (cells.has(k)) cells.get(k).push(v); else cells.set(k, [v]); }
    }
    return (x, y) => {
      for (const v of cells.get(key(Math.floor(x / C), Math.floor(y / C))) || []) {
        const [ax, bx, cx] = v.map((q) => lay[q * 4]), [ay, by, cy] = v.map((q) => rest[q * 3 + 1]), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (abs(d) < 1e-12) continue;
        const p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (p > -0.001 && q > -0.001 && p + q < 1.001) return { v, w: [p, q, 1 - p - q] };
      }
      return null;
    };
  }
  fit(P, N) {
    const lie = ({ v, w }, lean, M, o) => {
      const p = [0, 0, 0], n = [0, 0, 0]; for (let e = 0; e < 3; e++) for (let c = 0; c < 3; c++) { p[c] += P[v[e] * 3 + c] * w[e]; n[c] += N[v[e] * 3 + c] * w[e]; }
      const z = unit(n), a = unit(cross([0, 1, 0.01], z)), b = cross(z, a), s = sin(lean), k = cos(lean), x = a.map((q, i) => q * k + b[i] * s), y = cross(z, x); [...x, 0, ...y, 0, ...z, 0, ...p, 1].forEach((q, i) => { M[o + i] = q; });
    };
    this.spots.forEach((s, i) => lie(s, i, this.stones.instanceMatrix.array, i * 16)); this.stones.instanceMatrix.needsUpdate = true;
    for (const { mesh, spot, lean } of this.charms) { lie(spot, lean, mesh.matrix.elements, 0); mesh.matrixWorldNeedsUpdate = true; }
  }
}
