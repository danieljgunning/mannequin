// The fine lines from the controls to the parts of the figure they change. They are laid flat on the picture, but drawn
// with the scene, as far away as can be: over the floor, and behind whatever stands on it.
import * as THREE from 'three';

export class Leaders {
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 ink; attribute vec3 off; varying vec4 vInk; varying vec3 vOff; void main(){ vInk = ink; vOff = off; gl_Position = vec4(position.xy, .99999, 1.); }',
      // `off` is how far from the middle of the line or dot, and how thick that is either side, in screen points.
      fragmentShader: 'varying vec4 vInk; varying vec3 vOff; void main(){ gl_FragColor = vec4(vInk.rgb, vInk.a * clamp(vOff.z + .5 - length(vOff.xy), 0., 1.)); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.mesh.renderOrder = 1; // after the floor, before the tattoos
  }

  /** Each has `line`, its points in page pixels, `ink` and `alpha`, and `dot`, the colour of its end. */
  draw(list, w, h, ratio) {
    this.mesh.visible = list.length > 0;
    if (!list.length) return;
    const pos = [], ink = [], off = [], c = new THREE.Color();
    const quad = (corners, colour, alpha) => {
      const { r, g, b } = c.set(colour).getRGB({}, THREE.SRGBColorSpace);
      for (const k of [0, 1, 2, 0, 2, 3]) { const [x, y, ...o] = corners[k]; pos.push((x / w) * 2 - 1, 1 - (y / h) * 2, 0); off.push(...o); ink.push(r, g, b, alpha); }
    };
    for (const { line, colour, alpha, dot } of list) {
      const half = ratio / 2, reach = (half + 1) / ratio; // one page pixel thick, with room for a soft edge
      for (let i = 0; i + 1 < line.length; i++) {
        const [[ax, ay], [bx, by]] = [line[i], line[i + 1]], l = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / l) * reach, ny = ((bx - ax) / l) * reach;
        quad([[ax + nx, ay + ny, 0, half + 1, half], [bx + nx, by + ny, 0, half + 1, half], [bx - nx, by - ny, 0, -half - 1, half], [ax - nx, ay - ny, 0, -half - 1, half]], colour, alpha);
      }
      const [x, y] = line.at(-1), r = 2.5 * ratio, o = r + 1, d = o / ratio;
      quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [x + p * d, y + q * d, p * o, q * o, r]), dot, 1);
    }
    const g = this.mesh.geometry, put = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    if (g.getAttribute('position')?.count === pos.length / 3) { for (const [name, a] of [['position', pos], ['ink', ink], ['off', off]]) { const q = g.getAttribute(name); q.array.set(a); q.needsUpdate = true; } } else { g.dispose(); put('position', pos, 3); put('ink', ink, 4); put('off', off, 3); }
  }
}
