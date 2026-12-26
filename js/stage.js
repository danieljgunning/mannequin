// The studio: renderer, camera, floor, turntable and lights. Everything here is
// neutral grey, so the only colour on the page is the clothes. The exception is the sunset, which the owner asked for.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Leaders } from './leaders.js';
import { weaving } from './fabric.js';

// three.js softens a shadow with five looks at random, which leaves its edge grainy. Many looks, evenly spread, leave it smooth.
// Where they are is written into a table, ordered so that the first few come from all over: when those are all in the light, or all in
// the shade, the rest would only say the same, and are left out. The graphics card does this for every dot of the picture, so it adds up.
const LOOKS = 32, FIRST = 12, spread = Array.from({ length: LOOKS }, (_, i) => { const k = (i * 13) % LOOKS, r = Math.sqrt((k + 0.5) / LOOKS), a = k * 2.399963; return `vec3(${[Math.cos(a) * r, Math.sin(a) * r, (1 - (k + 0.5) / LOOKS) * 2 / LOOKS].map((v) => v.toFixed(6))})`; });
const look = 'float s = textureGrad(shadowMap, vec3(shadowCoord.xy + SPREAD[i].xy * radius, shadowCoord.z), vec2(0.), vec2(0.)); shadow += s * SPREAD[i].z;';
THREE.ShaderChunk.shadowmap_pars_fragment = `const vec3 SPREAD[${LOOKS}] = vec3[${LOOKS}](${spread});\n` + THREE.ShaderChunk.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise[^;]*;\s*shadow = \([\s\S]*?\) \* 0\.2;/,
  `shadow = 0.; float lit = 0.; for (int i = 0; i < ${LOOKS}; i++) { ${look} lit += s; if (i == ${FIRST - 1} && (lit < .001 || lit > ${FIRST}. - .001)) { shadow = step(1., lit); break; } }`);

export const MOODS = {
  studio: { back: '#e9e9e9', pool: '#ffffff', exposure: 1.0, env: 0.56, key: 62, keyPos: [2.7, 3.7, 2.7], angle: 0.42, fill: 7, rim: 26, beam: 0, shadow: 0.62 },
  spotlight: { back: '#0b0b0b', pool: '#575757', exposure: 1.05, env: 0.20, key: 80, keyPos: [1.2, 4.6, 2.9], angle: 0.27, fill: 2.2, rim: 44, beam: 0.13, shadow: 0.9 },
  // A low sun from one side, with the cool of the evening sky filling in the other. `sky` is the backdrop from top to bottom,
  // `dusk` the colour its shadow falls in on the floor, and `tint` the light of the key, the two rims, the fill and the reflections.
  sunset: { back: '#f0bd92', sky: ['#cf9da0', '#e8ab8c 38%', '#f7cb93 70%', '#eeb383'], pool: '#ffe2b0', exposure: 1.0, env: 0.62, key: 92, keyPos: [3.3, 2.45, 3.0], angle: 0.42, fill: 13, rim: 40, beam: 0, shadow: 0.6, dusk: '#6b3440',
    tint: { key: '#ffcb9c', rimL: '#ff9d74', rimR: '#ffcf96', fill: '#d3c0ea', room: '#ffe7d3' } },
};

export const VIEWS = {
  front: { target: [0, 0.86, 0], from: [0.0, 0.1, 1], fit: 2.12 },
  side: { target: [0, 0.86, 0], from: [1, 0.08, 0.02], fit: 2.12 },
  back: { target: [0, 0.86, 0], from: [0, 0.1, -1], fit: 2.12 },
  shoulder: { target: [0, 0.86, 0], from: [0, 0.08, 1], fit: 2.12, turn: 2.48 }, // she turns away on the turntable, so the light still falls on what is seen
  lean: { target: [0, 0.86, 0], from: [0, 0.03, 1], fit: 2.12, turn: -0.85 }, // from low down and half to the side, which shows the lean
  close: { target: [0, 1.22, 0], from: [0.3, 0.08, 1], fit: 1.05 },
  feet: { target: [0.01, 0.15, 0.04], from: [0.85, 0.34, 0.85], fit: 0.56 }, // what Close shows while something for them is picked
  head: { target: [0, 1.60, 0.02], from: [0.80, 0.06, 0.80], fit: 0.50 }, // and while something for the head is
};

export class Stage {
  constructor(host) {
    this.host = host;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }));
    this.share = 1; r.setPixelRatio(this.sharp());
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // the shadow is drawn afresh only when something has moved in the light, and not when just the view has
    host.prepend(r.domElement);
    this.canvas = r.domElement;
    this.canvas.addEventListener('webglcontextrestored', () => location.reload()); // the graphics card was taken away for a while, as phones do: all that was on it is gone, but the look is saved
    this.scene = new THREE.Scene();
    this.ready = new WeakSet(); this.making = new Map(); this.times = []; this.idle = 0;
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.05, 40);
    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 0.5, maxDistance: 7, minPolarAngle: 0.3, maxPolarAngle: 1.62, zoomSpeed: 0.8, rotateSpeed: 0.7 });
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { this.flight = null; });

    // Everything that turns with the figure.
    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);
    this.spin = 0; // turning speed
    this.bodyScale = 1;
    this.buildFloor();
    this.leaders = new Leaders(); this.scene.add(this.leaders.mesh);
    this.buildLights();
    this.setMood('studio');
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    this.view('front', true);
    this.last = performance.now();
    r.setAnimationLoop((t) => this.tick(t));
  }

  invalidate() { this.dirty = this.renderer.shadowMap.needsUpdate = true; }

  /** How many dots of the picture there are to each of the page's. */
  sharp() { return Math.min(window.devicePixelRatio || 1, 2); }
  /** Draw with a share of those dots. */
  soften(share) { const to = this.sharp() * share; if (this.renderer.getPixelRatio() !== to) { this.renderer.setPixelRatio(to); this.dirty = true; } }
  /** Where a device can't keep up, the picture is drawn a little coarser while it moves, and sharp again as soon as it rests. If that makes
   *  no difference, because it is not the drawing that holds it up, it stays sharp. */
  keepUp(ms, moving) {
    if (!moving) { this.times.length = 0; if (this.idle++ === 8) this.soften(1); return; }
    if (this.idle > 8) { this.idle = 0; this.soften(this.share); return; } // the first picture after a rest says nothing
    this.idle = 0; if (this.enough || !document.body.classList.contains('ready')) return;
    this.times.push(ms); if (this.times.length < (ms > 120 ? 5 : 20)) return;
    const usual = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.times.length = 0; // the odd hiccup doesn't count
    if (this.before && usual > this.before * 0.88) { this.share = this.tried; this.enough = true; } else if (usual > 24 && this.share > 0.4) { this.before = usual; this.tried = this.share; this.share = Math.max(0.4, this.share * Math.max(0.5, Math.sqrt(18 / usual))); } else { this.before = 0; return; }
    this.soften(this.share);
  }
  /** Whether the graphics card is ready to draw something. Each new material has to be made up for it first, up to half a second's work, and
   *  drawing it at once would hold the whole page up for that. So it is made in the background, and left out of the picture meanwhile. */
  made(o) {
    const m = o.material; if (this.ready.has(m)) return true;
    if (!this.making.has(m)) { this.renderer.compile(o, this.camera, this.scene); this.making.set(m, [...weaving]); m.addEventListener('dispose', () => { this.making.delete(m); this.ready.add(m); }); } // thrown away meanwhile, it is no longer waited for
    return this.done(m);
  }
  done(m) {
    if (this.making.get(m).some((cloth) => weaving.has(cloth)) || this.renderer.properties.get(m).currentProgram?.isReady() === false) return false;
    this.making.delete(m); this.ready.add(m); return true;
  }
  /** Once everything in a group can be drawn, or everything that is on. */
  prepare(group) {
    const all = []; group.traverse((o) => { if (o.material) all.push(o); });
    return new Promise((done) => { const look = () => { if (all.filter((o) => !this.made(o)).length) setTimeout(look, 15); else done(); }; look(); });
  }
  draw(camera = this.camera) {
    const late = []; this.scene.traverseVisible((o) => { if (o.material && !this.made(o)) late.push(o); }); for (const o of late) o.visible = false;
    this.renderer.render(this.scene, camera);
    for (const o of late) o.visible = true;
  }

  buildFloor() {
    // One disc that melts into the backdrop, so there is no horizon.
    this.floorUniforms = { uPool: { value: new THREE.Color() }, uShadow: { value: 0.6 }, uDusk: { value: new THREE.Color() } };
    const mat = new THREE.ShadowMaterial({ transparent: true, depthWrite: false });
    mat.toneMapped = false;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.floorUniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = position.xz;')
        // Skin and cloth look for their shadow from a little way off themselves, so as not to shade themselves. The floor throws none,
        // and there that would leave a pale gap between the feet and where their shadow starts.
        .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias', 'vec3(0.)'));
      s.fragmentShader = s.fragmentShader.replace('#include <shadowmask_pars_fragment>', THREE.ShaderChunk.shadowmask_pars_fragment.replace('spotLight.shadowBias', '0.'))
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor; uniform vec3 uPool; uniform vec3 uDusk; uniform float uShadow;')
        .replace(/gl_FragColor = vec4\( color, opacity \* \( 1\.0 - getShadowMask\(\) \) \);/, `
          float d = length(vFloor), lit = 1. - smoothstep(.5, 2.5, d);
          lit = lit * lit * (3. - 2. * lit);
          float contact = .34 * exp(-pow(d / .3, 2.));
          float shade = uShadow * (1. - (1. - (1. - getShadowMask()) * (.3 + .7 * lit)) * (1. - contact)) * (1. - smoothstep(2.2, 4.2, d));
          float a = 1. - (1. - lit) * (1. - shade);
          gl_FragColor = vec4((uPool * (1. - shade) + uDusk * shade) * lit / max(a, .0001), a);`);
    };
    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 96).rotateX(-Math.PI / 2), mat);
    floor.receiveShadow = true;
    floor.position.y = -0.002;
    this.scene.add(floor);

    this.beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 96, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { k: { value: 0.1 } },
      vertexShader: 'varying float h; varying vec3 n; varying vec3 v; void main(){ h = -position.y; vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }',
      fragmentShader: 'uniform float k; varying float h; varying vec3 n; varying vec3 v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 2.4); gl_FragColor = vec4(1., 1., 1., k * e * smoothstep(1., .2, h) * smoothstep(0., .12, h)); }',
    }));
    this.scene.add(this.beam);
  }

  buildLights() {
    const spot = (cast) => {
      const l = new THREE.SpotLight('#fff', 1, 0, 0.5, 0.85, 2);
      if (cast) {
        l.castShadow = true;
        l.shadow.mapSize.set(1024, 1024);
        l.shadow.camera.near = 1.5; l.shadow.camera.far = 9;
        l.shadow.bias = -0.0003; l.shadow.normalBias = 0.012; l.shadow.radius = 5; // in points of that map: the looks have to lie closer than about two of them, or they show as stripes
      }
      this.scene.add(l, l.target);
      l.target.position.set(0, 0.85, 0);
      return l;
    };
    this.key = spot(true);
    this.rimL = spot(false); this.rimL.position.set(-3.0, 2.6, -2.4); this.rimL.angle = 0.42;
    this.rimR = spot(false); this.rimR.position.set(3.0, 2.2, -2.2); this.rimR.angle = 0.42;
    this.fill = new THREE.PointLight('#fff', 1, 0, 2); this.fill.position.set(-2.2, 1.6, 3.2);
    this.scene.add(this.fill);

    // Crisp strip lights: these are the hard white reflections running down the body.
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), new THREE.MeshBasicMaterial({ color: '#6a6a6a', side: THREE.BackSide })));
    const panel = (i, w, h, p) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(0, 0, 0); room.add(m);
    };
    panel(7, 6, 4, [1, 8, 2]);
    panel(8, 1.3, 9, [-7.5, 1, 1.2]);
    panel(9, 0.7, 9, [7.2, 1, -1.8]);
    panel(4, 2.4, 6, [4.5, 2, 7]);
    panel(6, 0.8, 9, [-2.6, 1, -8]);
    panel(0.05, 14, 14, [0, -7, 0]);
    // The same room again for each colour of light, made the first time it is wanted.
    const rooms = {}, plain = room.children.map((m) => m.material.color.clone());
    this.room = (tint = '#ffffff') => {
      if (rooms[tint]) return rooms[tint];
      const by = new THREE.Color(tint), pm = new THREE.PMREMGenerator(this.renderer);
      room.children.forEach((m, i) => m.material.color.copy(plain[i]).multiply(by));
      rooms[tint] = pm.fromScene(room, 0.03).texture;
      pm.dispose();
      return rooms[tint];
    };
  }

  setMood(name) {
    const m = MOODS[name] || MOODS.studio, tint = m.tint || {};
    for (const k of ['key', 'rimL', 'rimR', 'fill']) this[k].color.set(tint[k] || '#ffffff');
    this.scene.environment = this.room(tint.room);
    this.floorUniforms.uPool.value.set(m.pool); this.floorUniforms.uShadow.value = m.shadow; this.floorUniforms.uDusk.value.set(m.dusk || '#000000');
    this.renderer.toneMappingExposure = m.exposure;
    this.scene.environmentIntensity = m.env;
    this.key.intensity = m.key; this.key.position.set(...m.keyPos); this.key.angle = m.angle;
    this.rimL.intensity = this.rimR.intensity = m.rim; this.fill.intensity = m.fill;
    this.beam.visible = m.beam > 0; this.beam.material.uniforms.k.value = m.beam;
    const from = this.key.position, to = new THREE.Vector3(0, 0, 0), len = from.distanceTo(to) * 1.02;
    this.beam.position.copy(from);
    this.beam.scale.set(len * Math.tan(m.angle * 0.72), len, len * Math.tan(m.angle * 0.72));
    this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.sub(from).normalize());
    this.invalidate();
  }

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h); this.soften(1);
    this.camera.aspect = w / h;
    this.frame();
    if (this.current) this.view(this.current, true);
    this.invalidate();
  }

  /** Slide the figure within the picture without changing the camera angle. */
  setOffset(x, y = 0) { this.offset = [x, y]; this.frame(); this.invalidate(); }
  frame() {
    const w = this.host.clientWidth, h = this.host.clientHeight, [x, y] = this.offset || [0, 0];
    this.camera.setViewOffset(w, h, -x * w, -y * h, w, h);
    this.camera.updateProjectionMatrix();
  }

  /** Move to a view. With `face`, the turntable goes back to where that view wants it too. */
  view(name, instant = false, face = false) {
    const v = VIEWS[name], s = this.bodyScale, target = new THREE.Vector3(...v.target).multiplyScalar(s);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), room = this.fitScale || 1;
    const dist = Math.min(7, Math.max(v.fit / 2 / half, (v.fit > 1.5 ? 1.15 : 0.8) / 2 / half / this.camera.aspect) * s * room);
    const pos = new THREE.Vector3(...v.from).normalize().multiplyScalar(dist).add(target);
    this.current = name;
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); this.flight = null;
      if (face) this.turntable.rotation.y = v.turn || 0;
    } else {
      const from = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)), to = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
      while (to.theta - from.theta > Math.PI) to.theta -= Math.PI * 2;
      while (to.theta - from.theta < -Math.PI) to.theta += Math.PI * 2;
      const r1 = this.turntable.rotation.y, by = face ? (v.turn || 0) - r1 : 0;
      this.flight = { t0: performance.now(), from, to, t1: this.controls.target.clone(), t2: target, r1, by: Math.atan2(Math.sin(by), Math.cos(by)) };
    }
    this.invalidate();
  }

  tick(now) {
    const gone = now - this.last, dt = Math.min(0.05, gone / 1000);
    this.last = now;
    if (this.flight) {
      const f = this.flight, t = Math.min(1, (now - f.t0) / 900), e = 1 - (1 - t) ** 4;
      const sp = new THREE.Spherical(...['radius', 'phi', 'theta'].map((k) => f.from[k] + (f.to[k] - f.from[k]) * e));
      this.controls.target.lerpVectors(f.t1, f.t2, e);
      this.camera.position.setFromSpherical(sp).add(this.controls.target);
      if (f.by) { this.turntable.rotation.y = f.r1 + f.by * e; this.invalidate(); }
      if (t >= 1) this.flight = null;
      this.dirty = true;
    }
    this.controls.update();
    if (this.spin) { this.spin *= Math.exp(-0.55 * dt); if (Math.abs(this.spin) < 0.02) this.spin = 0; }
    if (this.spin) { this.turntable.rotation.y += this.spin * dt; this.invalidate(); }
    for (const m of [...this.making.keys()]) if (this.done(m)) this.invalidate();
    // What moves is worked out after each picture for the next one, and a body isn't shown before the clothes that go with it.
    if (this.between?.going) this.invalidate();
    if (!this.hold?.()) { this.keepUp(gone, this.dirty); if (this.dirty) { this.dirty = false; this.camera.updateMatrixWorld(); this.onframe?.(); const back = this.between?.show(now); this.draw(); back?.(); } } // `onframe` lays out the lines, so it has to know where the camera is now
    this.onstep?.(dt);
  }

  /** A picture of the studio as it stands, on its plain backdrop. */
  async snapshot({ back, sky }) {
    await this.prepare(this.scene);
    const { clientWidth: w, clientHeight: h } = this.host, c = document.createElement('canvas'), lines = this.leaders.mesh.visible;
    this.leaders.mesh.visible = false; // the lines are for the page, not the picture
    this.renderer.setPixelRatio(this.share < 1 ? this.sharp() : Math.max(this.sharp(), Math.min(3, Math.sqrt(8.3e6 / (w * h))))); this.draw(); // finer than the page needs, as it may be looked at closely
    c.width = this.canvas.width; c.height = this.canvas.height; this.paint(c, { back, sky }); c.getContext('2d').drawImage(this.canvas, 0, 0);
    this.leaders.mesh.visible = lines; this.renderer.setPixelRatio(this.sharp()); this.draw();
    return new Promise((r) => c.toBlob(r, 'image/png'));
  }
  /** A small picture of the figure from one of the views, whatever the page is looking at just now. */
  portrait(mood, view, wide = 320, tall = 400) {
    const { clientWidth: w, clientHeight: h } = this.host, lines = this.leaders.mesh.visible, r = this.renderer, v = VIEWS[view], s = this.bodyScale, cam = new THREE.PerspectiveCamera(this.camera.fov, wide / tall, 0.05, 40), turned = this.turntable.rotation.y, high = Math.min(h, (w * tall) / wide), ratio = r.getPixelRatio();
    const target = new THREE.Vector3(...v.target).multiplyScalar(s); cam.position.set(...v.from).normalize().multiplyScalar((v.fit * s * 0.92) / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))).add(target); cam.lookAt(target);
    this.leaders.mesh.visible = false; this.turntable.rotation.y = v.turn || 0; r.shadowMap.needsUpdate = true; r.setViewport(0, 0, (high * wide) / tall, high); this.draw(cam);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = wide; c.height = tall; this.paint(c, mood); g.imageSmoothingQuality = 'high';
    g.drawImage(this.canvas, 0, this.canvas.height - high * ratio, ((high * wide) / tall) * ratio, high * ratio, 0, 0, wide, tall);
    this.leaders.mesh.visible = lines; this.turntable.rotation.y = turned; r.shadowMap.needsUpdate = true; r.setViewport(0, 0, w, h); this.draw(); // before anyone sees
    return c.toDataURL('image/jpeg', 0.88);
  }
  /** The backdrop, which on the page is painted by the page itself. */
  paint(c, { back, sky }) {
    const g = c.getContext('2d'); g.fillStyle = back;
    if (sky) {
      const fade = g.createLinearGradient(0, 0, 0, c.height);
      sky.forEach((s, i) => { const [colour, at] = s.split(' '); fade.addColorStop(at ? parseFloat(at) / 100 : i && 1, colour); });
      g.fillStyle = fade;
    }
    g.fillRect(0, 0, c.width, c.height);
  }
}
