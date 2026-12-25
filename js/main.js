// Wires the look (state.js) to the 3D figure and builds the controls round it.
import * as THREE from 'three';
import { Stage, MOODS } from './stage.js';
import { BodyModel } from './body.js';
import { Figure } from './figure.js';
import { Wardrobe, CATALOG } from './clothes.js';
import { SOLE } from './cloth/shoe.js';
import { Tattoos, ART } from './tattoos.js';
import { FLASH, LETTERING, flashArt, textArt, imageArt, importImage } from './flash.js';
import { loadLook, saveLook, defaultLook, contrast, garment } from './state.js';
import { tucked } from './skin.js';
import { Swim } from './swim.js';
import { h, tape, chips, swatches, check, toast, signed, percent } from './ui.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const narrow = matchMedia('(max-width: 820px)');
let look = loadLook(), tab = 'body', slot = null, stage, man, swim, wardrobe, tattoos;
const save = () => saveLook(look, () => toast('This browser would not store your look. It will be lost when you close the page.'));

const DYES = {
  Vermilion: '#d9230f', Marigold: '#f0a30a', Emerald: '#0a7f55', Cobalt: '#1546c8', Violet: '#5b2fb5', Fuchsia: '#d81f78',
  Rust: '#a8441b', Sand: '#cdb58c', Olive: '#5f6426', Sky: '#7db4dc', Lilac: '#b7a2dd', Blush: '#efaea6',
  White: '#f2f2f0', Stone: '#b3b0a8', Slate: '#565b63', Navy: '#1b2747', Wine: '#5d1224', Black: '#141414',
};
const DENIMS = { Indigo: '#24395e', 'Mid blue': '#4a6a93', 'Light blue': '#89a5c1', Black: '#1d1e21', Grey: '#6d7074', Ecru: '#ddd4bf' };
const FIRST = { swim: '#d9230f', tee: '#efeeea', jeans: DENIMS.Indigo, shorts: '#b7a88d', shoes: '#efeeea' };
const RACK = [['The rail', ['tee', 'jeans', 'shorts', 'shoes', 'swim']]];
const INKS = { Black: '#0b0b0b', Grey: '#5a5a5a', Pale: '#a8a8a8', White: '#f6f6f6' };

// --- Body ----------------------------------------------------------------------

// Where each control sits, in the order its leader line leaves the body.
const LEFT = { shoulders: 'Shoulders', bust: 'Chest', torso: 'Torso length', waist: 'Waist', belly: 'Stomach', hips: 'Hips', seat: 'Butt' };
const RIGHT = { neck: 'Neck', arms: 'Upper arm', reach: 'Arm length', thighs: 'Thigh', legs: 'Inside leg', calves: 'Calf' };
let calls = [];

const cm = (key) => () => `${man.sizes[key].cm.toFixed(key === 'height' ? 0 : 1).replace(/\.0$/, '')}`;
function sized(el, key) { const out = el.querySelector('output'); el.size = () => { out.replaceChildren(cm(key)(), h('small', {}, 'cm')); }; el.size(); return el; }

let shaping = 0;
function reshape() {
  // Pointer events can outpace the screen, so reshape at most once a frame.
  shaping ||= requestAnimationFrame(() => {
    shaping = 0;
    man.shape(look.body); wardrobe.reshape(); dressed();
    for (const c of calls) c.el.size?.();
    word();
  });
}
const change = (key) => (v) => { look.body[key] = v; reshape(); save(); };

function bodySheet() {
  const call = (key, label) => {
    const el = sized(tape({ label, value: look.body[key], rest: 0, oninput: change(key) }), key);
    const on = (v) => () => { man.showTape(v || el.matches(':focus-within') ? key : null); c.g?.classList.toggle('on', v); };
    el.addEventListener('pointerenter', on(true)); el.addEventListener('pointerleave', on(false));
    el.input.addEventListener('focus', on(true)); el.input.addEventListener('blur', on(false));
    const c = { el, key, side: key in LEFT ? 'left' : 'right' };
    calls.push(c);
    return el;
  };
  const b = look.body, form = (v) => (v < 0.08 ? 'Female' : v > 0.92 ? 'Male' : `${Math.round(v * 100)}% male`);
  const height = sized(tape({ label: 'Height', value: b.height, min: 145, max: 205, step: 1, rest: 172, show: (v) => `${v}`, oninput: change('height'), onchange: () => stage.current && stage.view(stage.current) }), 'height');
  calls.push({ el: height, key: 'height' });
  return {
    left: Object.entries(LEFT).map(([k, l]) => call(k, l)),
    right: Object.entries(RIGHT).map(([k, l]) => call(k, l)),
    foot: [
      tape({ label: 'Form', value: b.form, min: 0, max: 1, rest: 0, show: form, oninput: change('form') }), height,
      tape({ label: 'Weight', value: b.weight, show: signed, oninput: change('weight') }),
      tape({ label: 'Muscle', value: b.muscle, show: signed, oninput: change('muscle') }),
    ],
  };
}

// --- Clothes -------------------------------------------------------------------

function wear(kind) {
  const def = CATALOG[kind], c = look.clothes;
  if (c[def.slot]?.kind === kind) { slot = def.slot; return openTab('clothes'); }
  c[def.slot] = garment(kind, FIRST[kind]);
  slot = def.slot; dress(); openTab('clothes');
}
function dress() { dressed(); wardrobe.apply(look.clothes); man.setLift(look.clothes.shoes ? SOLE : 0); wardrobe.setLift(man.lift); save(); }

function clothesSheet() {
  const worn = look.clothes;
  if (!worn[slot]) slot = ['top', 'bottom', 'shoes', 'swim'].find((s) => worn[s]) || null;
  const it = worn[slot], def = it && CATALOG[it.kind];
  const rack = RACK.map(([title, kinds]) => h('div', { class: 'group rack' }, h('h2', {}, title), kinds.map((k) => {
    const on = worn[CATALOG[k].slot]?.kind === k;
    return h('button', { type: 'button', 'aria-pressed': String(on), 'data-kind': k, '--c': on ? worn[CATALOG[k].slot].color : 'none', onclick: () => wear(k) }, h('span', { class: 'dye' }), CATALOG[k].name);
  })));
  const finish = (it) => (v) => {
    // Shorts change to a colour that suits the cloth, unless one has been chosen.
    if (it.kind === 'shorts' && v !== it.finish && !it.picked) it.color = v === 'denim' ? DENIMS['Mid blue'] : FIRST.shorts;
    it.finish = v; if (!it.dyed) it.second = contrast(it.color); dress(); openTab('clothes');
  };
  const style = (v) => { if (v !== it.style && !it.picked) it.color = v === 'bandeau' ? DYES.Black : FIRST.swim; it.style = v; if (!it.dyed) it.second = contrast(it.color); dress(); openTab('clothes'); };
  const cut = (key) => (v) => { it[key] = v; clearTimeout(cut.t); cut.t = setTimeout(dress, 120); };
  const sizes = def ? (def.fixed ? [] : ['length', 'fit']) : [];
  const right = !it ? [h('h3', {}, 'Nothing on'), h('p', { class: 'note' }, 'Pick something from the rail to dress the mannequin.')] : [
    h('h3', {}, def.name),
    h('div', { class: 'group' }, swatches({ label: 'Colour', colors: it.kind === 'jeans' || it.finish === 'denim' ? DENIMS : DYES, value: it.color, onpick: (c) => { it.color = c; it.picked = true; if (!it.dyed) { it.second = contrast(c); const i = $('right').querySelector('.second'); if (i) i.value = it.second; } dress(); $('left').querySelector(`[data-kind="${it.kind}"]`)?.style.setProperty('--c', c); place(); } })),
    // The styles are hers; a masculine build wears swim shorts.
    def.styles && look.body.form <= 0.5 && h('div', { class: 'group' }, h('h2', {}, def.styles[0]), chips({ label: def.styles[0], options: def.styles[1], value: it.style, onpick: style })),
    def.finish && h('div', { class: 'group' }, h('h2', {}, def.finish[0]), chips({ label: def.finish[0], options: def.finish[1], value: it.finish, onpick: finish(it) }),
      ['stripe', 'contrast'].includes(it.finish) && h('label', { class: 'custom' }, it.finish === 'stripe' ? 'Stripe colour' : 'Edging colour', h('input', { type: 'color', class: 'second', value: it.second, oninput: (e) => { it.second = e.target.value; it.dyed = true; dress(); } }))),
    sizes.length > 0 && h('div', { class: 'group' }, sizes.includes('length') && tape({ label: 'Length', value: it.length, min: 0, max: 1, rest: CATALOG[it.kind].length, show: percent, oninput: cut('length') }),
      sizes.includes('fit') && tape({ label: 'Looseness', value: it.fit, min: 0, max: 1, rest: CATALOG[it.kind].fit, show: percent, oninput: cut('fit') })),
    h('div', { class: 'group' }, h('button', { type: 'button', class: 'plain', onclick: () => { const s = slot, was = look.clothes[s]; delete look.clothes[s]; dress(); openTab('clothes'); toast(`${def.name} taken off.`, { label: 'Undo', run: () => { look.clothes[s] = was; slot = s; dress(); openTab('clothes'); } }); } }, 'Take it off')),
  ];
  calls = it && slot !== 'swim' ? [{ el: right[0], side: 'right', slot }] : [];
  return { left: rack, right, foot: [
    tape({ label: 'Wind', value: look.wind, min: 0, max: 1, rest: 0, show: (v) => (v < 0.02 ? 'Still' : v < 0.35 ? 'Breeze' : v < 0.7 ? 'Windy' : 'Gale'), oninput: (v) => { look.wind = v; blow(); save(); } }),
    h('p', { class: 'hint' }, 'Pull the cloth to move it. Flick the ring on the floor to spin.'),
  ] };
}
const blow = () => wardrobe.air(look.wind < 0.02 ? 0 : look.wind * 7, 0.7);

// --- Tattoos ---------------------------------------------------------------------

let source = 'flash', pending = null, selected = null, drawing = null, clothesOn = false;
const words = { text: '', font: Object.keys(LETTERING)[0] };
const current = () => look.tattoos.find((t) => t.id === selected);

/** Rest-pose spots found from the joints, for placing without a pointer. */
const SPOTS = { Chest: ['spine-1', 0.07, 0.02, 1], Back: ['spine-1', 0, 0.02, -1], 'Upper arm': ['l-shoulder', 0.075, -0.1, 0.4, 'l-elbow'], Forearm: ['l-elbow', 0.05, -0.05, 0.5, 'l-hand'], Stomach: ['spine-4', 0.06, -0.02, 1], Thigh: ['l-upper-leg', 0.05, -0.2, 1], Calf: ['l-knee', 0.05, -0.14, -0.4], Neck: ['neck', 0.05, 0.03, 0.3] };
function spot(name) {
  const [j, x, y, z] = SPOTS[name], J = restJoints[j];
  return tattoos.man.rest.slice(tattoos.nearest([J[0] + x, J[1] + y, J[2] + z * 0.12]) * 3).slice(0, 3);
}
let restJoints;

function arm(next) {
  pending = next;
  $('stage').classList.toggle('placing', Boolean(next));
  $('foot').querySelector('.hint')?.replaceChildren(tattooHint());
}
const tattooHint = () => (pending ? `Click the mannequin where you want ${pending.words}.` : look.tattoos.length ? 'Drag a tattoo to move it.' : 'Pick a design, then click the mannequin to place it.');

function put(at) {
  const t = { id: `t${Date.now().toString(36)}`, name: pending.name, source: pending.source, at: Array.from(at), size: pending.source.type === 'text' ? 14 : 12, rot: 0, ink: INKS.Black, opacity: 0.9, flip: false };
  look.tattoos.push(t); selected = t.id; arm(null);
  tattoos.sync(t); tattoos.order(look.tattoos); tattoos.select(t.id); save(); openTab('tattoos');
}
function removeTattoo(id) {
  const i = look.tattoos.findIndex((t) => t.id === id), [t] = look.tattoos.splice(i, 1);
  if (selected === id) selected = null;
  tattoos.remove(id); save(); openTab('tattoos');
  toast(`${t.name} removed.`, { label: 'Undo', run: () => { look.tattoos.splice(i, 0, t); selected = t.id; tattoos.sync(t); tattoos.order(look.tattoos); tattoos.select(t.id); save(); openTab('tattoos'); } });
}
function thumb(art, size = 160) {
  const c = h('canvas', { width: size, height: size, 'aria-hidden': 'true' });
  Promise.resolve(art).then((a) => c.getContext('2d').drawImage(a, 0, 0, size, size));
  return c;
}
const miniature = ({ source: s }) => thumb(s.type === 'flash' ? flashArt(s.id) : s.type === 'text' ? textArt(s.text, s.font) : imageArt(s.data, s.stencil), 80);

function drawPad() {
  const c = h('canvas', { class: 'pad', width: ART, height: ART, 'aria-label': 'Drawing pad' }), g = c.getContext('2d', { willReadFrequently: true }), undo = [];
  let size = 9, rubber = false, last = null;
  const go = h('button', { type: 'button', class: 'btn primary', disabled: !drawing, onclick: () => arm({ name: 'Drawing', words: 'your drawing', source: { type: 'image', data: c.toDataURL('image/png'), stencil: true } }) }, 'Place drawing');
  const keep = () => { drawing = c.toDataURL('image/png'); go.disabled = false; };
  if (drawing) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0); i.src = drawing; }
  const at = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * ART, ((e.clientY - r.top) / r.height) * ART]; };
  const stroke = (p) => {
    g.globalCompositeOperation = rubber ? 'destination-out' : 'source-over';
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000'; g.lineWidth = rubber ? size * 2.5 : size;
    g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p;
  };
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); undo.push(g.getImageData(0, 0, ART, ART)); if (undo.length > 20) undo.shift(); last = at(e); stroke([last[0] + 0.01, last[1]]); });
  c.addEventListener('pointermove', (e) => { if (last) for (const q of e.getCoalescedEvents?.() ?? [e]) stroke(at(q)); });
  const end = () => { if (last) { last = null; keep(); } };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  return [c, chips({ label: 'Tool', options: { pen: 'Pen', rubber: 'Eraser' }, value: 'pen', onpick: (v) => { rubber = v === 'rubber'; } }),
    tape({ label: 'Line width', value: size, min: 2, max: 40, step: 1, rest: 9, show: (v) => `${v}`, oninput: (v) => { size = v; } }),
    h('div', { class: 'btns' }, go,
      h('button', { type: 'button', class: 'btn', onclick: () => { const p = undo.pop(); if (p) { g.putImageData(p, 0, 0); keep(); } } }, 'Undo'),
      h('button', { type: 'button', class: 'btn', onclick: () => { undo.push(g.getImageData(0, 0, ART, ART)); g.clearRect(0, 0, ART, ART); drawing = null; go.disabled = true; } }, 'Clear'))];
}

function sourceSheet() {
  if (source === 'flash') {
    const grid = h('div', { class: 'flash' });
    grid.append(...Object.entries(FLASH).map(([id, name]) => h('button', { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(pending?.source.id === id), onclick: (e) => {
      for (const b of grid.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      arm({ name, words: `the ${name.toLowerCase()}`, source: { type: 'flash', id } });
    } }, thumb(flashArt(id)))));
    return [grid];
  }
  if (source === 'text') {
    const go = h('button', { type: 'button', class: 'btn primary', disabled: !words.text.trim(), onclick: () => arm({ name: words.text.trim().replace(/\s+/g, ' ').slice(0, 24), words: 'your lettering', source: { type: 'text', ...words } }) }, 'Place lettering');
    const box = h('textarea', { 'aria-label': 'Words', placeholder: 'Type your words', maxlength: 80, rows: 2, oninput: (e) => { words.text = e.target.value; go.disabled = !words.text.trim(); } });
    box.value = words.text;
    return [box, chips({ label: 'Lettering style', options: Object.fromEntries(Object.entries(LETTERING).map(([k, v]) => [k, v.name])), value: words.font, onpick: (f) => { words.font = f; } }), h('div', { class: 'btns' }, go)];
  }
  if (source === 'draw') return drawPad();
  let stencil = true;
  const err = h('p', { class: 'error', role: 'alert', hidden: true });
  const file = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Choose an image', onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    err.hidden = true;
    try { arm({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Upload', words: 'your artwork', source: { type: 'image', data: await importImage(f), stencil } }); } catch { err.textContent = 'That file could not be read as an image. Try a PNG or JPG.'; err.hidden = false; }
    e.target.value = '';
  } });
  return [h('label', { class: 'btn primary file' }, 'Choose an image', file), err,
    check({ label: 'Keep only the dark lines and drop the paper', checked: true, onchange: (v) => { stencil = v; } }),
    h('p', { class: 'note' }, 'Your image stays in this browser. Nothing is uploaded.')];
}

function tattooSheet() {
  calls = [];
  const t = current(), edit = (k) => (v) => { t[k] = v; tattoos.sync(t); save(); };
  return {
    left: [h('div', { class: 'group' }, chips({ label: 'Where the design comes from', options: { flash: 'Flash', text: 'Lettering', draw: 'Draw', upload: 'Upload' }, value: source, onpick: (v) => { source = v; arm(null); openTab('tattoos'); } }), ...sourceSheet())],
    right: [
      look.tattoos.length > 0 && h('div', { class: 'group' }, h('h2', {}, 'On the body'), h('ul', { class: 'placed' }, look.tattoos.map((q) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(q.id === selected), onclick: () => { selected = q.id === selected ? null : q.id; tattoos.select(selected); openTab('tattoos'); } }, h('span', { class: 'thumb' }, miniature(q)), q.name))))),
      t && h('div', { class: 'group' },
        tape({ label: 'Size', value: t.size, min: 2, max: 45, step: 0.5, rest: 12, show: (v) => `${v} cm`, oninput: edit('size') }),
        tape({ label: 'Turn', value: Math.round((t.rot * 180) / Math.PI), min: -180, max: 180, step: 1, rest: 0, show: (v) => `${v}°`, oninput: (v) => edit('rot')((v * Math.PI) / 180) }),
        tape({ label: 'Strength', value: t.opacity, min: 0.15, max: 1, rest: 0.9, show: percent, oninput: edit('opacity') })),
      t && (t.source.type !== 'image' || t.source.stencil) && h('div', { class: 'group' }, h('h2', {}, 'Ink'), chips({ label: 'Ink', options: Object.fromEntries(Object.entries(INKS).map(([n, c]) => [c, n])), value: t.ink, onpick: edit('ink') })),
      t && h('div', { class: 'group' }, check({ label: 'Mirror it', checked: t.flip, onchange: edit('flip') }), h('button', { type: 'button', class: 'plain', onclick: () => removeTattoo(t.id) }, 'Remove it')),
      h('div', { class: 'group' }, h('h2', {}, t && !pending ? 'Move it to' : 'Place it on'), h('div', { class: 'chips' }, Object.keys(SPOTS).map((name) => h('button', { type: 'button', class: 'chip', onclick: () => {
        const at = spot(name);
        if (pending) put(at); else if (current()) { current().at = Array.from(at); tattoos.sync(current()); save(); } else toast('Pick a design first, then a spot.');
      } }, name)))),
    ],
    foot: [h('p', { class: 'hint' }, tattooHint()), Object.keys(look.clothes).some((s) => s !== 'swim') && check({ label: 'Show clothes', checked: clothesOn, onchange: (v) => { clothesOn = v; dressed(); } })],
  };
}
const dressed = () => {
  const on = (wardrobe.group.visible = tab !== 'tattoos' || clothesOn);
  tucked.value = on ? 1 : 0; const { top, bottom } = wardrobe.worn; // only once they are really on
  const own = look.clothes.swim || (!on && (look.clothes.top || look.clothes.bottom) ? garment('swim', '#141414') : null); // hiding the clothes to tattoo leaves swimwear
  swim.wear(own && { color: own.color, style: own.style, edge: own.finish === 'contrast' ? own.second : own.color }, !(on && top), Boolean(on && bottom)); stage.invalidate(); };

// --- Page --------------------------------------------------------------------------

function openTab(name) {
  const fresh = name !== tab, focus = document.activeElement, label = !fresh && focus?.closest('#sheet') ? focus.getAttribute('aria-label') || focus.textContent : null;
  tab = name; root.dataset.tab = name;
  if (fresh && pending) arm(null);
  calls = []; man.showTape(null); $('lines').replaceChildren();
  const s = { body: bodySheet, clothes: clothesSheet, tattoos: tattooSheet }[name]();
  for (const id of ['left', 'right', 'foot']) { const y = $(id).scrollTop; $(id).replaceChildren(...s[id].filter(Boolean)); $(id).scrollTop = fresh ? 0 : y; }
  // Rebuilding a panel must not lose the keyboard's place.
  if (label) [...$('sheet').querySelectorAll('button, input, textarea')].find((e) => (e.getAttribute('aria-label') || e.textContent) === label)?.focus({ preventScroll: true });
  for (const b of $('tabs').children) { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  for (const c of calls) if (c.side) { c.g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); c.g.innerHTML = '<path/><circle r="2.5"/>'; if (c.slot) c.g.classList.add('on'); $('lines').append(c.g); }
  tattoos.setEditing(name === 'tattoos');
  dressed(); word(); place();
  if (fresh) $('sheet').scrollTop = 0;
}

/** The giant word behind the figure takes on the body's own build. */
function word() {
  const el = $('word').firstElementChild, text = { body: 'Body', clothes: 'Clothes', tattoos: 'Tattoos' }[tab], b = look.body, w = $('stage').clientWidth, tall = $('stage').clientHeight;
  el.textContent = text;
  const heft = THREE.MathUtils.clamp(b.weight * 0.8 + (b.waist + b.hips + b.belly) * 0.12, -1, 1);
  el.style.setProperty('--s', Math.round(94 + heft * (heft > 0 ? 31 : 32)));
  el.style.setProperty('--w', Math.round(THREE.MathUtils.clamp(560 + b.muscle * 340 + b.form * 120, 120, 900)));
  el.style.setProperty('--size', Math.round(Math.min((w / text.length) * (text.length < 5 ? 1.55 : 1.62) * (heft > 0 ? 1 - heft * 0.13 : 1), tall * 0.8)));
}

const point = new THREE.Vector3();
/** Run a fine line from each control to the part of the body it changes. */
function place() {
  if (narrow.matches || !calls.length) return;
  const w = stage.host.clientWidth, H = stage.host.clientHeight;
  for (const c of calls) {
    if (!c.g) continue;
    const r = c.el.getBoundingClientRect();
    if (c.slot) {
      const worn = look.clothes[c.slot] && wardrobe.worn[c.slot]; // one may be on its way off
      if (!worn) { c.g.style.display = 'none'; continue; }
      // Meet the cloth on whichever edge faces the panel just now.
      const x = worn.x, e = stage.camera.matrixWorld.elements, a = stage.turntable.rotation.y, rx = e[0] * Math.cos(a) - e[2] * Math.sin(a), rz = e[0] * Math.sin(a) + e[2] * Math.cos(a);
      let best = -9, k = 0, mid = 0;
      for (let i = 1; i < x.length; i += 3) mid += x[i];
      mid /= x.length / 3;
      for (let i = 0; i < x.length; i += 3) { const side = x[i] * rx + x[i + 2] * rz; if (Math.abs(x[i + 1] - mid) < 0.02 && side > best) { best = side; k = i; } }
      point.set(x[k], x[k + 1], x[k + 2]);
      c.g.querySelector('circle').style.fill = look.clothes[c.slot].color;
    } else point.set(...man.sizes[c.key][c.side]);
    c.g.style.display = '';
    man.group.localToWorld(point).project(stage.camera);
    const px = ((point.x + 1) / 2) * w, py = ((1 - point.y) / 2) * H, left = c.side === 'left', x0 = left ? r.right + 8 : r.left - 8, y0 = r.top + (c.slot ? r.height / 2 : 13);
    const elbow = x0 + (left ? 1 : -1) * Math.max(12, Math.abs(px - x0) * 0.32);
    c.g.firstChild.setAttribute('d', `M${x0} ${y0}H${elbow}L${px} ${py}`);
    c.g.lastChild.setAttribute('cx', px); c.g.lastChild.setAttribute('cy', py);
  }
}

function setMood(name) {
  look.mood = name; root.dataset.mood = name; stage.setMood(name);
  $('mood').textContent = name === 'studio' ? 'Spotlight' : 'Studio light';
  $('mood').setAttribute('aria-label', name === 'studio' ? 'Switch to spotlight' : 'Switch to studio light');
}

function applyAll() {
  setMood(look.mood); man.shape(look.body); wardrobe.reshape(); dress(); blow();
  for (const id of [...tattoos.items.keys()]) if (!look.tattoos.some((t) => t.id === id)) tattoos.remove(id);
  for (const t of look.tattoos) tattoos.sync(t);
  tattoos.order(look.tattoos);
}

function frameFigure() {
  if (narrow.matches) { stage.fitScale = 1.12; stage.setOffset(0, -0.035); } else { stage.fitScale = 1.2; stage.setOffset(0, -0.06); }
  if (stage.current) stage.view(stage.current, true);
  word(); place();
}

/** Pointer on the figure: spin the ring, pull cloth, move or place tattoos. */
function pointers() {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), canvas = stage.canvas, floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
  const aim = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(ndc, stage.camera); };
  const cloth = () => (wardrobe.group.visible ? ray.intersectObjects(wardrobe.group.children, false)[0] : null);
  const skin = () => {
    const s = ray.intersectObject(man.mesh, false)[0];
    if (!s) return null;
    const c = cloth();
    if (c && c.distance < s.distance + 0.01) return { covered: true };
    const f = [s.face.a, s.face.b, s.face.c], w = s.barycoord.toArray(), R = man.rest;
    return { at: [0, 1, 2].map((k) => f.reduce((q, i, j) => q + R[i * 3 + k] * w[j], 0)), over: tattoos.hit(f, w, look.tattoos) };
  };
  const onRing = (e) => { aim(e); if (!ray.ray.intersectPlane(floor, v)) return null; const r = Math.hypot(v.x, v.z); return r > 0.54 && r < 0.78 ? Math.atan2(v.x, v.z) : null; };
  let press = null, act = null, queued = null;

  canvas.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY];
    if (e.button || act) return;
    const ring = onRing(e);
    if (ring !== null && !ray.intersectObject(man.mesh, false).length) act = { type: 'spin', angle: ring, time: e.timeStamp };
    else if (tab === 'clothes') {
      const c = cloth();
      if (!c) return;
      const s = c.object.userData.slot;
      if (s !== slot) { slot = s; openTab('clothes'); }
      if (wardrobe.worn[s].fixed) return;
      act = { type: 'pull', plane: new THREE.Plane().setFromNormalAndCoplanarPoint(stage.camera.getWorldDirection(new THREE.Vector3()), c.point) };
      wardrobe.grab(s, man.group.worldToLocal(c.point.clone()).toArray());
      $('stage').classList.add('pulling');
    } else if (tab === 'tattoos' && !pending) {
      aim(e);
      const t = skin()?.over;
      if (!t) return;
      act = { type: 'ink', t, off: null };
      const p = skin().at; act.off = p.map((q, k) => t.at[k] - q);
      if (selected !== t.id) { selected = t.id; tattoos.select(t.id); openTab('tattoos'); }
    }
    if (act) { stage.controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
  }, true); // before the camera controls hear about it

  canvas.addEventListener('pointermove', (e) => {
    if (!act) {
      if (e.buttons || e.pointerType !== 'mouse') return;
      const ring = onRing(e) !== null;
      $('stage').classList.toggle('over-ring', ring);
      if (tab === 'tattoos' && !pending) { aim(e); $('stage').classList.toggle('over-ink', !ring && Boolean(look.tattoos.length && skin()?.over)); }
      return;
    }
    if (act.type === 'spin') {
      aim(e);
      if (!ray.ray.intersectPlane(floor, v)) return;
      let d = Math.atan2(v.x, v.z) - act.angle; d = Math.atan2(Math.sin(d), Math.cos(d));
      const dt = Math.max(0.008, (e.timeStamp - act.time) / 1000);
      act.angle += d; act.time = e.timeStamp;
      stage.held = true; stage.spin = THREE.MathUtils.clamp(stage.spin * 0.6 + (d / dt) * 0.4, -11, 11); act.idle = e.timeStamp;
      stage.invalidate();
    } else if (act.type === 'pull') {
      aim(e);
      if (ray.ray.intersectPlane(act.plane, v)) wardrobe.drag(man.group.worldToLocal(v.clone()).toArray());
    } else {
      if (!queued) requestAnimationFrame(() => {
        const q = queued; queued = null;
        if (!q || act?.type !== 'ink') return;
        aim(q);
        const p = skin();
        if (!p?.at) return;
        // Let go of the grab offset gradually, or the design would leave the skin.
        act.off = act.off.map((o) => o * 0.9);
        act.t.at = p.at.map((o, k) => o + act.off[k]);
        tattoos.sync(act.t);
      });
      queued = e;
    }
  });
  const release = (e) => {
    if (act) {
      if (act.type === 'spin') { stage.held = undefined; if (e.timeStamp - (act.idle || 0) > 90) stage.spin = 0; }
      if (act.type === 'pull') { wardrobe.release(); $('stage').classList.remove('pulling'); }
      if (act.type === 'ink') save();
      act = null; stage.controls.enabled = true;
    } else if (e.type === 'pointerup' && pending && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 7) {
      aim(e);
      const p = skin();
      if (p?.covered) toast('Clothes are in the way there.', { label: 'Hide them', run: () => { clothesOn = false; openTab('tattoos'); } }); else if (p) put(p.at);
    }
    press = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pending) { arm(null); openTab('tattoos'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && tab === 'tattoos' && selected && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); removeTattoo(selected); }
  });
}

async function start() {
  const model = await BodyModel.load(new URL('../assets/body.bin', import.meta.url));
  stage = new Stage($('stage'));
  man = new Figure(stage, model); swim = new Swim(man);
  restJoints = structuredClone(model.joints);
  tattoos = new Tattoos(man);
  wardrobe = new Wardrobe(stage, man);
  wardrobe.onfail = () => toast('The clothes stopped working. Reload the page to try again.');
  wardrobe.onworn = () => { dressed(); place(); };
  stage.onstep = (dt) => wardrobe.tick(dt, stage.spin);
  stage.onframe = () => { root.classList.toggle('near', stage.camera.position.distanceTo(stage.controls.target) < 3.1 * stage.bodyScale); place(); };
  applyAll(); frameFigure(); openTab('body'); pointers();

  for (const b of $('tabs').children) b.addEventListener('click', () => openTab(b.dataset.tab));
  $('tabs').addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = [...$('tabs').children], n = all[(all.findIndex((b) => b.dataset.tab === tab) + d + all.length) % all.length];
    n.focus(); openTab(n.dataset.tab);
  });
  for (const b of $('views').querySelectorAll('[data-view]')) b.addEventListener('click', () => { stage.spin = 0; stage.turntable.rotation.y = 0; stage.view(b.dataset.view); for (const q of $('views').children) q.removeAttribute('aria-pressed'); b.setAttribute('aria-pressed', 'true'); });
  stage.controls.addEventListener('start', () => { for (const q of $('views').children) q.removeAttribute('aria-pressed'); });
  $('spin').addEventListener('click', () => { stage.spin = Math.min(9, stage.spin + 6); stage.invalidate(); });
  $('mood').addEventListener('click', () => { setMood(look.mood === 'studio' ? 'spotlight' : 'studio'); save(); });
  $('save').addEventListener('click', async () => {
    const outline = tattoos.outline.visible; tattoos.outline.visible = false;
    const blob = await stage.snapshot(MOODS[look.mood].back);
    tattoos.outline.visible = outline; stage.invalidate();
    const a = h('a', { href: URL.createObjectURL(blob), download: 'my-look.png' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('reset').addEventListener('click', () => {
    const was = look;
    look = defaultLook(); selected = slot = null; applyAll(); openTab(tab); save();
    toast('Started over.', { label: 'Undo', run: () => { look = was; applyAll(); openTab(tab); save(); } });
  });
  addEventListener('resize', frameFigure);
  document.fonts?.ready.then(word);
  document.body.classList.add('ready');
  window.mannequin = { get look() { return look; }, stage, man, swim, wardrobe, tattoos, openTab };
}

// A timer rather than an animation frame, so a page opened in the background still loads.
setTimeout(() => start().catch((e) => { console.error(e); $('loading').textContent = 'The studio could not open. Check your connection, then reload the page.'; }), 30);
