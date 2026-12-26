// Put into the page by workshop.py. Draws the scene with a flat number for each layer in place of its colours, and from that finds small
// spots of a lower layer inside a higher one, which is what cloth being poked through looks like. Also takes the pictures.
window.workshop = async () => {
  const THREE = await import('three'), { stage, man, wardrobe, footwear, bikini } = mannequin, R = stage.renderer, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  THREE.ShaderChunk.dithering_fragment += '\n#ifdef LAYER\n gl_FragColor = vec4(LAYER, 1.);\n#endif\n';
  const W = 820, H = 1100, names = ['none'], rank = [-1], px = new Uint8Array(W * H * 4), target = new THREE.WebGLRenderTarget(W, H, { samples: 0 });
  const slot = (o) => {
    if (o === man.mesh) return ['skin', 0];
    for (let q = o; q; q = q.parent) {
      if (q === bikini.group) return ['bikini', 1];
      for (const k in footwear) if (q === footwear[k].group || footwear[k].pieces?.().includes(q)) return [k, k === 'socks' ? 1 : 2];
      for (const k in wardrobe.worn) if (wardrobe.worn[k].mesh === q) return [k, /crop|hoodie/.test(k) ? 4 : 3];
      if (q === wardrobe.group) return ['fittings', 5];
    }
    return null;
  };
  /** A camera round the figure: from which side, looking at what height, how far off, how far up, and how wide a lens. */
  const camera = ([a, y, far, up = 0, fov = 24], w = W, h = H) => { const c = new THREE.PerspectiveCamera(fov, w / h, 0.05, 40), r = a / 57.29578, k = man.scale; c.position.set(Math.sin(r) * far * k, (y + up) * k, Math.cos(r) * far * k); c.lookAt(0, y * k, 0); c.updateMatrixWorld(); return c; };
  /** Runs `draw` with the figure facing forwards and every layer as its number. */
  const layers = (draw) => {
    const was = [], hid = [], back = stage.scene.background, alpha = R.getClearAlpha(), clear = R.getClearColor(new THREE.Color()), turned = stage.turntable.rotation.y;
    stage.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const s = slot(o), all = Array.isArray(o.material) ? o.material : [o.material]; if (!s || all.some((m) => (m.transparent && !m.depthWrite) || m.colorWrite === false)) { o.visible = false; hid.push(o); return; }
      let id = names.indexOf(s[0]); if (id < 0) { id = names.push(s[0]) - 1; rank.push(s[1]); }
      for (const m of all) if (!was.some((w) => w.m === m)) { was.push({ m, d: m.defines }); m.defines = { ...m.defines, LAYER: `vec3(${(id / 255).toFixed(6)}, 0., 0.)` }; m.needsUpdate = true; }
    });
    stage.scene.background = null; stage.turntable.rotation.y = 0; stage.scene.updateMatrixWorld(true);
    try { return draw((view) => { R.setRenderTarget(target); R.setClearColor(0, 0); R.clear(); R.render(stage.scene, camera(view)); R.readRenderTargetPixels(target, 0, 0, W, H, px); R.setRenderTarget(null); return px; }); } finally {
      for (const { m, d } of was) { m.defines = d; m.needsUpdate = true; } for (const o of hid) o.visible = true;
      stage.scene.background = back; stage.turntable.rotation.y = turned; R.setClearColor(clear, alpha); stage.invalidate();
    }
  };
  return {
    /** Small spots of one layer nearly surrounded by a higher one: [view, what, size, x, y]. */
    spots: (views) => layers((look) => views.flatMap((view, n) => {
      const p = look(view), seen = new Uint8Array(W * H), todo = new Int32Array(W * H), out = [];
      for (let q = 0; q < W * H; q++) {
        const me = p[q * 4]; if (!me || seen[q]) continue;
        let size = 0, top = 0, sx = 0, sy = 0, all = 0; const edge = {}; todo[top++] = q; seen[q] = 1;
        while (top) {
          const c = todo[--top], x = c % W, y = (c / W) | 0; size++; sx += x; sy += y;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const X = x + dx, Y = y + dy, o = Y * W + X, i = X < 0 || Y < 0 || X >= W || Y >= H ? 0 : p[o * 4];
            if (i !== me || X < 0 || Y < 0 || X >= W || Y >= H) { edge[i] = (edge[i] || 0) + 1; all++; } else if (!seen[o]) { seen[o] = 1; todo[top++] = o; }
          }
        }
        if (size > 2500) continue; const [who, much] = Object.entries(edge).sort((a, b) => b[1] - a[1])[0]; if (much / all < 0.93 || rank[who] <= rank[me]) continue;
        out.push([n, `${names[me]} in ${names[who]}`, size, Math.round(sx / size), H - 1 - Math.round(sy / size)]);
      }
      return out;
    })),
    /** Where one garment can be seen, a row at a time from the top, as runs: [start, length, …]. */
    outline: (view, kind) => layers((look) => { const p = look(view), id = names.indexOf(kind), rows = []; for (let y = H - 1; y >= 0; y--) { const row = []; for (let x = 0, from = -1; x <= W; x++) { const on = x < W && p[(y * W + x) * 4] === id; if (on && from < 0) from = x; if (!on && from >= 0) { row.push(from, x - from); from = -1; } } rows.push(row); } return rows; }),
    /** A picture from the same place, all of it or `half` a square round a spot. */
    picture: (view, at, half) => {
      const k = 2, ratio = R.getPixelRatio(), size = R.getSize(new THREE.Vector2()), turned = stage.turntable.rotation.y, lines = stage.leaders.mesh.visible; stage.leaders.mesh.visible = false; stage.turntable.rotation.y = 0; stage.scene.updateMatrixWorld(true);
      R.setPixelRatio(1); R.setSize(W * k, H * k, false); R.shadowMap.needsUpdate = true; R.render(stage.scene, camera(view));
      const c = document.createElement('canvas'), g = c.getContext('2d'); [c.width, c.height] = at ? [420, 420] : [W, H]; g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
      if (at) { g.drawImage(R.domElement, (at[0] - half) * k, (at[1] - half) * k, half * 2 * k, half * 2 * k, 0, 0, 420, 420); g.strokeStyle = '#0c0'; g.lineWidth = 2; g.strokeRect(160, 160, 100, 100); } else g.drawImage(R.domElement, 0, 0, W, H);
      R.setPixelRatio(ratio); R.setSize(size.x, size.y, false); stage.leaders.mesh.visible = lines; stage.turntable.rotation.y = turned; stage.invalidate(); return c.toDataURL('image/png');
    },
    /** Once the cloth has come to rest and stayed so for a while: a new body or cut can be on its way while it hangs still. Gives how long that took, or -1 if it never did. */
    settled: async (most = 22000) => {
      const t = performance.now(); let since = t;
      while (performance.now() - since < 450) { await wait(30); if (!wardrobe.still || wardrobe.stale || wardrobe.coming() || wardrobe.leaving.length || stage.making.size) since = performance.now(); if (performance.now() - t > most) return -1; }
      return Math.round(performance.now() - t);
    },
  };
};
