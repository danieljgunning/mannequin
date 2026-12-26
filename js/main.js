// Wires the look (state.js) to the 3D figure and builds the controls round it.
import * as THREE from 'three';
import { Stage, MOODS } from './stage.js';
import { BodyModel } from './body.js';
import { Figure } from './figure.js';
import { ready as sums } from './cloth/heap.js';
import { Wardrobe, CATALOG, clothWorker } from './clothes.js';
import { Tattoos, ART } from './tattoos.js';
import { FLASH, LETTERING, flashArt, textArt, imageArt, importImage } from './flash.js';
import { TEMPLATES, layOut, preview } from './templates.js';
import { loadLook, readLook, saveLook, defaultLook, garment } from './state.js';
import { allLooks, putLook, dropLook, linkTo, lookInLink } from './looks.js';
import { tucked } from './skin.js';
import { Bikini } from './bikini.js';
import { Boots } from './boots.js';
import { Loafers } from './loafers.js';
import { Runners } from './runners.js';
import { Zips } from './zips.js';
import { Socks } from './socks.js';
import { HighTops } from './hightops.js';
import { Skates } from './skates.js';
import { Mask } from './mask.js';
import { Cap } from './cap.js';
import { POSES, stance } from './pose.js';
import { h, tape, chips, pair, swatches, check, toast, signed, percent } from './ui.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const narrow = matchMedia('(max-width: 820px)');
let look = loadLook(), tab = 'body', stage, man, bikini, footwear, wardrobe, tattoos;
const save = () => { saveLook(look, () => toast('This browser would not store your look. It will be lost when you close the page.')); clearTimeout(noting); noting = setTimeout(note, 450); };

// --- Going back ------------------------------------------------------------------

// The look is plain data, so each step is simply the whole of it, as text. A slider being dragged is one step, made once it rests.
const past = [], ahead = []; let noting = 0, latest = JSON.stringify(look);
function note() {
  clearTimeout(noting); const now = JSON.stringify(look); if (now === latest) return;
  past.push(latest); latest = now; ahead.length = 0; $('undo').disabled = false;
  for (let all = past.reduce((n, s) => n + s.length, 0); past.length > 60 || all > 8e6;) all -= past.shift().length; // uploaded pictures make them long
}
function step(from, to) {
  note(); const s = from.pop(); if (!s) return;
  to.push(latest); latest = s; swap(JSON.parse(s)); $('undo').disabled = !past.length;
}
/** Put on a whole other look. */
function swap(to) {
  const turned = look.pose !== to.pose, tall = look.body.height !== to.body.height; look = to; selected = null; tattoos.select(null); if (pending) arm(null);
  const inked = applyAll(); if (turned) lookFrom(POSES[look.pose].view); else if (tall && stage.current) stage.view(stage.current);
  openTab(tab); save(); return inked;
}

const DYES = {
  Vermilion: '#d9230f', Marigold: '#f0a30a', Emerald: '#0a7f55', Cobalt: '#1546c8', Violet: '#5b2fb5', Fuchsia: '#d81f78',
  Rust: '#a8441b', Sand: '#cdb58c', Olive: '#5f6426', Sky: '#7db4dc', Lilac: '#b7a2dd', Rose: '#e4a3c2',
  White: '#f2f2f0', Stone: '#b3b0a8', Slate: '#565b63', Navy: '#1b2747', Wine: '#5d1224', Black: '#141414',
};
const INKS = { Black: '#0b0b0b', Grey: '#5a5a5a', Pale: '#a8a8a8', White: '#f6f6f6' };

// --- Body ----------------------------------------------------------------------

// Where each control sits, in the order its leader line leaves the body.
const LEFT = { shoulders: 'Shoulders', bust: 'Chest', torso: 'Torso length', waist: 'Waist', belly: 'Stomach', hips: 'Hips', seat: 'Butt' };
const RIGHT = { neck: 'Neck', arms: 'Upper arm', reach: 'Arm length', thighs: 'Thigh', legs: 'Inside leg', calves: 'Calf' };
let calls = [];

const cm = (key) => () => `${man.sizes[key].cm.toFixed(key === 'height' ? 0 : 1).replace(/\.0$/, '')}`;
function sized(el, key) { const out = el.querySelector('output'); el.size = () => { out.replaceChildren(cm(key)(), h('small', {}, 'cm')); el.input.setAttribute('aria-valuetext', `${cm(key)()} cm`); }; el.size(); return el; }

let unfinished = false; // whether a slider was moved before what it does to the body had loaded
// The bikini comes off before the body turns into his: it is not cut for him, and his clothes need skin it no longer presses.
function reform() {
  unfinished = !man.body.knows(look.body);
  if (his() && POSES[look.pose].hers) { pose('stand', true); lookFrom('front'); } // some poses are only hers
  for (const b of $('poses').children) b.hidden = his() && Boolean(POSES[b.dataset.pose].hers);
  if (!on().includes('bikini')) bikini.wear(null); man.shape(look.body); wardrobe.reshape(true);
}
let shaping = 0;
function reshape() {
  // Pointer events can outpace the screen, so reshape at most once a frame.
  shaping ||= requestAnimationFrame(() => {
    shaping = 0;
    reform();
    if (his() === wearing) dressed(); else dress(); // each build has its own clothes
    for (const c of calls) c.el.size?.();
  });
}
const change = (key) => (v) => { look.body[key] = v; reshape(); save(); };

function bodySheet() {
  const call = (key, label) => {
    const el = sized(tape({ label, value: look.body[key], rest: 0, oninput: change(key) }), key);
    const on = (v) => () => { man.showTape(v || el.matches(':focus-within') ? key : null); c.hot = v; stage.invalidate(); };
    el.addEventListener('pointerenter', on(true)); el.addEventListener('pointerleave', on(false));
    el.input.addEventListener('focus', on(true)); el.input.addEventListener('blur', on(false));
    const c = { el, key, side: key in LEFT ? 'left' : 'right' };
    calls.push(c);
    return el;
  };
  const b = look.body;
  const height = sized(tape({ label: 'Height', value: b.height, min: 145, max: 205, step: 1, rest: 172, show: (v) => `${v}`, oninput: change('height'), onchange: () => stage.current && stage.view(stage.current) }), 'height');
  calls.push({ el: height, key: 'height' });
  return {
    left: Object.entries(LEFT).map(([k, l]) => call(k, l)),
    right: Object.entries(RIGHT).map(([k, l]) => call(k, l)),
    foot: [
      pair({ label: 'Form', options: { female: 'Female', male: 'Male' }, value: b.form ? 'male' : 'female', onpick: (v) => change('form')(v === 'male' ? 1 : 0) }), height,
      tape({ label: 'Weight', value: b.weight, show: signed, oninput: change('weight') }),
      tape({ label: 'Muscle', value: b.muscle, show: signed, oninput: change('muscle') }),
    ],
  };
}

// --- Clothes -------------------------------------------------------------------

const his = () => look.body.form > 0.5;
/** The pieces made for the build as it is now, hers or his, and those of them that are on. */
const kinds = () => Object.keys(CATALOG).filter((k) => CATALOG[k].his === his());
const on = () => { const all = kinds().filter((k) => look.clothes[k]), alone = all.find((k) => CATALOG[k].alone); return alone ? all.filter((k) => k === alone || CATALOG[k].free) : all; };
let wearing = null, picked = null;
function dress() {
  wearing = his(); const now = on();
  if (bikini.on && !now.includes('bikini')) { bikini.wear(null); wardrobe.reshape(); } // the rest need skin it no longer presses
  shoes(); wardrobe.apply(Object.fromEntries(now.filter((k) => CATALOG[k].cloth).map((k) => [k, look.clothes[k]]))); dressed(); save();
}
/** Whether two pieces can't be worn together. */
const clash = (a, b) => a !== b && Boolean((CATALOG[a].shoe && CATALOG[b].shoe) || (CATALOG[a].legs && CATALOG[b].legs) || (CATALOG[a].top && CATALOG[b].top) || ((CATALOG[a].hood || CATALOG[a].opens) && (CATALOG[b].hood || CATALOG[b].opens)) || (!CATALOG[a].free && !CATALOG[b].free && (CATALOG[a].alone || CATALOG[b].alone)));
const lately = {}; // what has been taken off, to go back on as it was
/** Put a piece on, and take off what it can't be worn with. From the bikini or a dress a top and something for the legs go on
 *  together, or she would be left half dressed: what she last had on, or else the first on the rail. */
function putOn(k) {
  const was = { ...look.clothes }, off = on().filter((q) => clash(q, k)), add = [k], past = Object.keys(lately);
  const whole = ({ alone, top, legs }) => alone || (top && legs); // the bikini, or a dress
  if (off.some((q) => whole(CATALOG[q])) && !whole(CATALOG[k]) && !CATALOG[k].free) for (const q of kinds().sort((a, b) => past.indexOf(b) - past.indexOf(a))) if (!CATALOG[q].free && !add.some((p) => p === q || clash(p, q))) add.push(q);
  for (const q of off) { const it = look.clothes[q]; delete lately[q]; lately[q] = it; delete look.clothes[q]; }
  for (const q of add) look.clothes[q] ||= lately[q] || garment(q);
  if (off.length) toast(`${off.map((q) => CATALOG[q].name).join(' and ')} taken off.`, { label: 'Undo', run: () => { for (const q of kinds()) if (was[q]) look.clothes[q] = was[q]; else delete look.clothes[q]; picked = off[0]; dress(); openTab('clothes'); } });
}

function takeOff(k) {
  const it = look.clothes[k], again = () => { dress(); openTab('clothes'); }; delete lately[k]; lately[k] = it; delete look.clothes[k]; again();
  toast(`${CATALOG[k].name} taken off.`, { label: 'Undo', run: () => { look.clothes[k] = it; for (const q of on()) if (clash(q, k)) delete look.clothes[q]; picked = k; again(); } });
}

/** A tick that shows on a colour: without one, black in Spotlight looks like an empty box. */
const tick = (c = '#000000') => ([1, 3, 5].reduce((s, i, k) => s + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) > 140 ? '#111' : '#fff');
/** The colours something can be, and for what is tie-dyed, how each of them looks. */
const coloured = ({ ways }) => (!ways ? { colors: DYES } : { colors: Object.fromEntries(Object.entries(ways).map(([n, w]) => [n, w.color])), looks: Object.fromEntries(Object.entries(ways).map(([n, { color, dye }]) => { const [a, b, c] = dye || []; return [n, dye ? `linear-gradient(135deg, ${a} 22%, ${b} 42%, ${c} 54%, ${b} 68%, ${a} 88%)` : color]; })) });
function clothesSheet() {
  const now = on(); if (!now.includes(picked)) picked = now[0] ?? kinds()[0];
  const k = picked, def = CATALOG[k], it = now.includes(k) && look.clothes[k], again = () => { dress(); openTab('clothes'); };
  const RAIL = 'The rail', section = (q) => CATALOG[q].section || RAIL;
  const racks = [...new Set(kinds().map(section))].map((name) => h('div', { class: 'group rack', role: 'group', 'aria-label': name }, h('h2', {}, name), kinds().filter((q) => section(q) === name).map((q) => { const worn = now.includes(q); const wear = () => { putOn(q); show(); }, show = () => { picked = q; again(); if (closeUp() !== stage.current && /close|feet|head/.test(stage.current)) lookFrom('close'); };
    // The box puts a piece on and takes it off, whatever is picked. So does the name, but for one that is on and not picked, which it picks first.
    return h('div', { class: 'peg' }, h('button', { type: 'button', class: 'box', role: 'checkbox', 'aria-checked': String(worn), 'aria-label': `Wear ${CATALOG[q].name.toLowerCase()}`, title: worn ? 'Take it off' : 'Put it on', 'data-box': q, '--c': worn ? look.clothes[q].color : 'transparent', '--tick': tick(look.clothes[q]?.color), onclick: () => (worn ? takeOff(q) : wear()) }, h('span', { class: 'dye' })),
      h('button', { type: 'button', 'aria-pressed': String(worn), ...(worn && q === k && { 'aria-current': 'true' }), 'data-kind': q, onclick: () => (!worn ? wear() : q === k ? takeOff(q) : show()) }, CATALOG[q].name)); })));
  const cut = (key) => (v) => { it[key] = v; clearTimeout(cut.t); cut.t = setTimeout(dress, 120); };
  const right = !it ? [h('h3', {}, 'Nothing on'), h('p', { class: 'note' }, 'Pick something from the rail to dress the mannequin.')] : [
    h('h3', {}, def.name),
    h('div', { class: 'group' }, swatches({ label: def.ways ? 'Colourway' : 'Colour', ...coloured(def), value: it.color, onpick: (c) => { it.color = c; dress(); $('left').querySelector(`[data-box="${k}"]`)?.style.setProperty('--c', c); $('left').querySelector(`[data-box="${k}"]`)?.style.setProperty('--tick', tick(c)); stage.invalidate(); } })),
    def.hood && h('div', { class: 'group' }, pair({ label: 'Hood', options: { down: 'Down', up: 'Up' }, value: it.up ? 'up' : 'down', onpick: (v) => { it.up = v === 'up'; dress(); } })),
    def.opens && h('div', { class: 'group' }, pair({ label: 'Front', options: { shut: 'Buttoned', open: 'Open' }, value: it.open ? 'open' : 'shut', onpick: (v) => { it.open = v === 'open'; dress(); } })),
    def.opens && h('div', { class: 'group' }, pair({ label: 'Sleeves', options: { down: 'Down', up: 'Rolled up' }, value: it.rolled ? 'up' : 'down', onpick: (v) => { it.rolled = v === 'up'; dress(); } })),
    def.cloth && h('div', { class: 'group' }, tape({ label: 'Length', value: it.length, min: 0, max: 1, rest: def.length, show: percent, oninput: cut('length') }),
      tape({ label: 'Looseness', value: it.fit, min: 0, max: 1, rest: def.fit, show: percent, oninput: cut('fit') })),
    h('div', { class: 'group' }, h('button', { type: 'button', class: 'plain', onclick: () => takeOff(k) }, 'Take it off')),
  ];
  calls = it && def.cloth ? [{ el: right[0], side: 'right', slot: k }] : [];
  return { left: racks, right, foot: [
    // The bikini fits too closely to be moved by the wind.
    now.some((q) => CATALOG[q].cloth) && tape({ label: 'Wind', value: look.wind, min: 0, max: 1, rest: 0, show: (v) => (v < 0.02 ? 'Still' : v < 0.35 ? 'Breeze' : v < 0.7 ? 'Windy' : 'Gale'), oninput: (v) => { look.wind = v; blow(); save(); } }),
    now.some((q) => CATALOG[q].cloth) && h('p', { class: 'hint' }, 'Pull the cloth to move it.'),
  ] };
}
const blow = () => wardrobe.air(look.wind < 0.02 ? 0 : look.wind * 7, 0.7);

// --- Tattoos ---------------------------------------------------------------------

let source = 'sets', pending = null, selected = null, drawing = null, clothesOn = true;
const words = { text: '', font: Object.keys(LETTERING)[0] };
const current = () => look.tattoos.find((t) => t.id === selected);

/** Rest-pose spots found from the joints, for placing without a pointer. */
const SPOTS = { Chest: ['spine-1', 0.07, 0.07, 1], Back: ['spine-1', 0, 0.02, -1], 'Upper arm': ['l-shoulder', 0.075, -0.1, 0.4, 'l-elbow'], Forearm: ['l-elbow', 0.05, -0.05, 0.5, 'l-hand'], Stomach: ['spine-4', 0.06, 0.09, 1], Thigh: ['l-upper-leg', 0.05, -0.2, 1], Calf: ['l-knee', 0.05, -0.14, -0.4], Neck: ['neck', 0.05, 0.03, 0.3] };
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
const tattooHint = () => (pending ? `Click the mannequin where you want ${pending.words}.` : look.tattoos.length ? 'Drag a tattoo to move it.' : source === 'sets' ? 'Pick a template to put on the whole set.' : 'Pick a design, then click the mannequin to place it.');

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
/** Swap every tattoo at once, with a way back. */
function swapTattoos(list, message) {
  const was = look.tattoos, show = (q) => { look.tattoos = q; selected = null; inkAll(); save(); openTab('tattoos'); };
  arm(null); show(list); toast(message, { label: 'Undo', run: () => show(was) });
}
/** Put on a template, in place of any other. Tattoos placed by hand are left alone. Picking it again takes it off. */
function template(id) {
  const { name, view } = TEMPLATES[id], off = look.tattoos.some((t) => t.set === id), own = look.tattoos.filter((t) => !t.set);
  swapTattoos(off ? own : [...own, ...layOut(id, tattoos, restJoints, FLASH, INKS.Black)], `${name} ${off ? 'taken off' : 'put on'}.`);
  if (!off) lookFrom(view);
}
function thumb(art, size = 160) {
  const c = h('canvas', { width: size, height: size, 'aria-hidden': 'true' });
  Promise.resolve(art).then((a) => c.getContext('2d').drawImage(a, 0, 0, size, size));
  return c;
}
const miniature = ({ source: s }) => thumb(s.type === 'flash' ? flashArt(s.id, 80) : s.type === 'text' ? textArt(s.text, s.font) : imageArt(s.data, s.stencil), 80);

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
      h('button', { type: 'button', class: 'btn unstroke', onclick: () => { const p = undo.pop(); if (p) { g.putImageData(p, 0, 0); keep(); } } }, 'Undo'),
      h('button', { type: 'button', class: 'btn', onclick: () => { undo.push(g.getImageData(0, 0, ART, ART)); g.clearRect(0, 0, ART, ART); drawing = null; go.disabled = true; } }, 'Clear'))];
}

/** The buttons show each template on the figure as it is now, drawn one at a time so the panel opens at once. */
const shown = new Map(); let drawn = '';
function templateSheet() {
  const now = JSON.stringify([look.body, narrow.matches]); if (now !== drawn) { shown.clear(); drawn = now; }
  const todo = [], box = h('div', { class: 'sets', role: 'group', 'aria-label': 'Templates' }, Object.entries(TEMPLATES).map(([id, { name }]) => {
    const pic = h('span', { class: 'figures', 'aria-hidden': 'true' });
    if (shown.has(id)) pic.append(shown.get(id)); else todo.push([id, pic]);
    return h('button', { type: 'button', 'aria-label': name, 'aria-pressed': String(look.tattoos.some((t) => t.set === id)), onclick: () => template(id) }, pic, h('span', {}, name));
  }));
  const next = async () => { const [id, pic] = todo.shift() || []; if (!id || drawn !== now || !box.isConnected) return; const p = await preview(layOut(id, tattoos, restJoints, FLASH, INKS.Black), tattoos); if (drawn !== now) return; shown.set(id, p); pic.append(p); setTimeout(next, 0); };
  setTimeout(next, 0);
  return [box];
}

function sourceSheet() {
  if (source === 'sets') return templateSheet();
  if (source === 'flash') {
    const grid = h('div', { class: 'flash' }), todo = []; // drawn one at a time, so the panel opens at once
    grid.append(...Object.entries(FLASH).map(([id, name]) => h('button', { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(pending?.source.id === id), onclick: (e) => {
      for (const b of grid.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      arm({ name, words: `the ${name.toLowerCase()}`, source: { type: 'flash', id } });
    } }, (() => { const c = h('canvas', { width: 160, height: 160, 'aria-hidden': 'true' }); todo.push([c, id]); return c; })())));
    const next = async () => { const [c, id] = todo.shift() || []; if (!c || !grid.isConnected) return; c.getContext('2d').drawImage(await flashArt(id, 160), 0, 0); next(); };
    setTimeout(next, 0);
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
    left: [h('div', { class: 'group' }, chips({ label: 'Where the design comes from', options: { sets: 'Templates', flash: 'Designs', text: 'Lettering', draw: 'Draw', upload: 'Upload' }, value: source, onpick: (v) => { source = v; arm(null); openTab('tattoos'); } }), ...sourceSheet())],
    right: [
      look.tattoos.length > 0 && h('div', { class: 'group' }, h('h2', {}, 'On the body'), h('ul', { class: 'placed' }, look.tattoos.map((q) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(q.id === selected), onclick: () => { selected = q.id === selected ? null : q.id; tattoos.select(selected); openTab('tattoos'); } }, h('span', { class: 'thumb' }, miniature(q)), q.name)))),
        look.tattoos.length > 1 && h('button', { type: 'button', class: 'plain', onclick: () => swapTattoos([], 'All tattoos removed.') }, 'Remove them all')),
      t && h('div', { class: 'group' },
        tape({ label: 'Size', value: t.size, min: 2, max: 45, step: 0.5, rest: 12, show: (v) => `${v} cm`, oninput: edit('size') }),
        tape({ label: 'Turn', value: Math.round((t.rot * 180) / Math.PI), min: -180, max: 180, step: 1, rest: 0, nudge: 5, show: (v) => `${v}°`, oninput: (v) => edit('rot')((v * Math.PI) / 180) }),
        tape({ label: 'Strength', value: t.opacity, min: 0.15, max: 1, rest: 0.9, show: percent, oninput: edit('opacity') })),
      t && (t.source.type !== 'image' || t.source.stencil) && h('div', { class: 'group' }, h('h2', {}, 'Ink'), chips({ label: 'Ink', options: Object.fromEntries(Object.entries(INKS).map(([n, c]) => [c, n])), value: t.ink, onpick: edit('ink') })),
      t && h('div', { class: 'group' }, check({ label: 'Mirror it', checked: t.flip, onchange: edit('flip') }), h('button', { type: 'button', class: 'plain', onclick: () => removeTattoo(t.id) }, 'Remove it')),
      h('div', { class: 'group' }, h('h2', {}, t && !pending ? 'Move it to' : 'Place it on'), h('div', { class: 'chips' }, Object.keys(SPOTS).map((name) => h('button', { type: 'button', class: 'chip', onclick: () => {
        const at = spot(name);
        if (pending) put(at); else if (current()) { current().at = Array.from(at); tattoos.sync(current()); save(); } else toast('Pick a design first, then a spot.');
      } }, name)))),
    ],
    foot: [h('p', { class: 'hint' }, tattooHint()), on().length > 0 && check({ label: 'Show clothes', checked: clothesOn, onchange: (v) => { clothesOn = v; dressed(); } })],
  };
}
// --- Looks -------------------------------------------------------------------------

let kept = [], chosen = null;
const photo = () => { const o = tattoos.outline, was = o.visible; o.visible = false; const pic = stage.portrait(MOODS[look.mood], POSES[look.pose].view); o.visible = was; return pic; };
const refused = () => toast('This browser would not keep it. Copy a link to the look instead.');
const listed = (list) => { kept = list; if (tab === 'looks') openTab('looks'); };
/** Put a look in the list, or a changed one back in its place. */
function store(it) { chosen = it.id; listed([it, ...kept.filter((q) => q.id !== it.id)].sort((a, b) => b.at - a.at)); putLook(it).catch(refused); }
function keepLook() {
  const n = Math.max(0, ...kept.map((q) => Number(/^Look (\d+)$/.exec(q.name)?.[1] || 0))) + 1;
  store({ id: `l${Date.now().toString(36)}`, name: `Look ${n}`, at: Date.now(), look: structuredClone(look), pic: photo() }); toast(`Kept as Look ${n}.`);
}
function wearLook(it) {
  const was = look, before = chosen; chosen = it.id; const inked = swap(readLook(structuredClone(it.look)));
  toast(`${it.name} put on.`, { label: 'Undo', run: () => { chosen = before; swap(was); } });
  if (!it.pic) { const now = look; Promise.all([inked, wardrobe.dressed()]).then(() => { if (look === now && chosen === it.id) store({ ...it, pic: photo() }); }); } // it came by without having its picture taken
}
/** An outfit picked at random, from what goes together. The body and the tattoos stay as they are. */
function surprise() {
  const was = { ...look.clothes }, one = (a) => a[Math.floor(Math.random() * a.length)], all = kinds().sort(() => Math.random() - 0.5), add = [], dyes = [one(Object.values(DYES)), one(['White', 'Stone', 'Slate', 'Navy', 'Black', 'Sand'].map((n) => DYES[n]))];
  const often = ({ free, shoe, head }) => (!free ? 1 : shoe ? 0.85 : head ? 0.12 : 0.45);
  for (const k of [...all.filter((q) => !CATALOG[q].free), ...all.filter((q) => CATALOG[q].free)]) if (!add.some((q) => clash(q, k)) && Math.random() < often(CATALOG[k])) add.push(k);
  for (const k of kinds()) delete look.clothes[k];
  for (const k of add) { look.clothes[k] = garment(k); const { ways } = CATALOG[k]; if (ways) look.clothes[k].color = one(Object.values(ways)).color; else if (Math.random() < (CATALOG[k].fabric === 'denim' ? 0.3 : 0.65)) look.clothes[k].color = one(dyes); }
  picked = null; dress(); openTab(tab); toast('Something different.', { label: 'Undo', run: () => { for (const k of kinds()) if (was[k]) look.clothes[k] = was[k]; else delete look.clothes[k]; dress(); openTab(tab); } });
}
async function share() {
  const link = await linkTo(look), own = look.tattoos.some((t) => t.source.type === 'image') ? ' Your own pictures are left out of it.' : '';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: 'My look', url: link }).catch(() => {});
  try { await navigator.clipboard.writeText(link); toast(`Link copied.${own}`); } catch { const box = h('input', { class: 'link', readonly: true, 'aria-label': 'Link to this look', value: link }); $('right').querySelector('.link')?.remove(); $('share').after(box); box.focus(); box.select(); }
}
function looksSheet() {
  calls = [];
  const it = kept.find((q) => q.id === chosen), button = (label, onclick, more) => h('button', { type: 'button', class: 'btn', onclick, ...more }, label), phone = navigator.share && matchMedia('(pointer: coarse)').matches;
  return {
    left: [h('div', { class: 'group' }, h('div', { class: 'btns' }, button('Keep this look', keepLook, { class: 'btn primary' }), button('Surprise me', surprise, { title: 'Pick an outfit at random' }))),
      h('div', { class: 'group' }, kept.length ? h('div', { class: 'sets', role: 'group', 'aria-label': 'Looks you kept' }, kept.map((q) => h('button', { type: 'button', 'aria-pressed': String(q === it), 'data-look': q.id, onclick: () => wearLook(q) }, q.pic ? h('img', { src: q.pic, alt: '' }) : h('span', { class: 'figures' }), h('span', {}, q.name))))
        : h('p', { class: 'note' }, 'Looks you keep are listed here, so you can go back to them. They stay in this browser.'))],
    right: [
      it && h('div', { class: 'group' }, h('input', { type: 'text', class: 'title', 'aria-label': 'Name of this look', maxlength: 40, value: it.name, onchange: (e) => { const name = e.target.value.trim() || it.name; e.target.value = it.name = name; $('left').querySelector(`[data-look="${it.id}"] span:last-child`).textContent = name; putLook(it).catch(refused); }, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
        h('div', { class: 'btns' }, button('Save changes to it', () => { store({ ...it, look: structuredClone(look), pic: photo() }); toast(`${it.name} saved.`, { label: 'Undo', run: () => store(it) }); })),
        h('button', { type: 'button', class: 'plain', onclick: () => { chosen = null; listed(kept.filter((q) => q !== it)); dropLook(it.id).catch(refused); toast(`${it.name} removed.`, { label: 'Undo', run: () => store(it) }); } }, 'Remove it')),
      h('div', { class: 'group' }, h('h2', {}, 'Show it to someone'), button(phone ? 'Send a link' : 'Copy a link', share, { id: 'share' }), h('p', { class: 'note' }, 'It opens the look you have on now. The look is written in the link itself, so nothing is uploaded.')),
    ],
    foot: [],
  };
}
/** Open the look in the page's address, if it has one, and keep the one that was on. */
async function visit() {
  const sent = await lookInLink().catch(() => { toast('That link could not be read. Ask for it again.'); return null; }); if (!sent) return null;
  if (![JSON.stringify(defaultLook()), JSON.stringify(sent)].includes(JSON.stringify(look))) putLook({ id: `l${Date.now().toString(36)}`, name: 'Before the link', at: Date.now(), look: structuredClone(look), pic: null }).catch(() => {});
  return sent;
}

const welcome = () => toast('This look came with the link.', past.length > 0 && { label: 'Go back to mine', run: () => $('undo').click() });
/** Put on or take off what goes on her feet, and let trouser legs know. */
const shoes = () => {
  const seen = tab !== 'tattoos' || clothesOn, now = on(), soon = seen && now.some((k) => footwear[k] && !footwear[k].drawn); footwear.hightops.tuck(now.includes('skinny'));
  for (const k in footwear) if (!(soon && footwear[k].on && CATALOG[k].his === his() && !now.includes(k))) footwear[k].wear(seen && now.includes(k) ? look.clothes[k].color : null); // what is on stays on until what takes its place is ready
  const { socks } = footwear, shoe = Object.keys(footwear).filter((k) => CATALOG[k].shoe).map((k) => footwear[k]).find((f) => f.on); if (socks.shoe !== shoe) { socks.shoe = shoe; if (socks.on) man.redraw(); }
  return seen && wardrobe.over(Object.entries(footwear).filter(([, f]) => f.on && f.outside));
};
const dressed = () => {
  const seen = (wardrobe.group.visible = tab !== 'tattoos' || clothesOn);
  tucked.value = seen ? 1 : 0;
  bikini.wear(seen && on().includes('bikini') ? look.clothes.bikini.color : null); if (shoes()) wardrobe.apply(); stage.invalidate(); };

// --- Page --------------------------------------------------------------------------

function openTab(name) {
  const fresh = name !== tab, focus = document.activeElement, label = !fresh && focus?.closest('#sheet') ? focus.getAttribute('aria-label') || focus.textContent : null;
  tab = name; root.dataset.tab = name;
  if (fresh && pending) arm(null);
  calls = []; man.showTape(null);
  const s = { body: bodySheet, clothes: clothesSheet, tattoos: tattooSheet, looks: looksSheet }[name]();
  for (const id of ['left', 'right', 'foot']) { const y = $(id).scrollTop; $(id).replaceChildren(...s[id].filter(Boolean)); $(id).scrollTop = fresh ? 0 : y; }
  // Rebuilding a panel must not lose the keyboard's place.
  if (label) [...$('sheet').querySelectorAll('button, input, textarea')].find((e) => (e.getAttribute('aria-label') || e.textContent) === label)?.focus({ preventScroll: true });
  for (const b of $('tabs').children) { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  tattoos.setEditing(name === 'tattoos');
  dressed();
  if (fresh) $('sheet').scrollTop = 0;
  if (name === 'clothes') wardrobe.warm(his());
  if (fresh && name === 'looks') allLooks().then((list) => { if (JSON.stringify(list) !== JSON.stringify(kept)) listed(list); }, () => {});
}

const point = new THREE.Vector3();
/** Run a fine line from each control to the part of the body it changes. Called just before each picture is drawn. */
function place() {
  if (narrow.matches || !calls.length) return stage.leaders.draw([]);
  const lines = [], ink = getComputedStyle(root).getPropertyValue('--ink').trim();
  const w = stage.host.clientWidth, H = stage.host.clientHeight;
  for (const c of calls) {
    if (!c.side) continue; // the controls along the bottom have none
    const r = c.el.getBoundingClientRect();
    if (c.slot) {
      const worn = look.clothes[c.slot] && wardrobe.worn[c.slot]; // one may be on its way off
      if (!worn) continue;
      // Meet the cloth on whichever edge faces the panel just now.
      const x = worn.mesh.geometry.attributes.position.array, e = stage.camera.matrixWorld.elements, a = stage.turntable.rotation.y, rx = e[0] * Math.cos(a) - e[2] * Math.sin(a), rz = e[0] * Math.sin(a) + e[2] * Math.cos(a);
      let best = -9, k = 0, mid = 0;
      for (let i = 1; i < x.length; i += 3) mid += x[i];
      mid /= x.length / 3;
      for (let i = 0; i < x.length; i += 3) { const side = x[i] * rx + x[i + 2] * rz; if (Math.abs(x[i + 1] - mid) < 0.02 && side > best) { best = side; k = i; } }
      point.set(x[k], x[k + 1], x[k + 2]);
    } else {
      // Whichever side of the body is nearer the panel just now.
      const on = (side) => man.group.localToWorld(point.set(...man.gone(man.sizes[c.key][side]))).project(stage.camera).x, l = on('left'), r = on('right');
      if (c.side === 'left' && l < r) on('left');
      if (c.side === 'right' && r < l) on('left');
    }
    if (c.slot) man.group.localToWorld(point).project(stage.camera);
    const px = ((point.x + 1) / 2) * w, py = ((1 - point.y) / 2) * H, left = c.side === 'left', x0 = left ? r.right + 8 : r.left - 8, y0 = r.top + (c.slot ? r.height / 2 : 13);
    const elbow = x0 + (left ? 1 : -1) * Math.max(12, Math.abs(px - x0) * 0.32);
    lines.push({ line: [[x0, y0], [elbow, y0], [px, py]], colour: ink, alpha: c.slot || c.hot ? 1 : 0.38, dot: c.slot ? look.clothes[c.slot].color : ink });
  }
  stage.leaders.draw(lines, w, H, stage.renderer.getPixelRatio());
}

/** The lights, in the order the button goes through them. It names the next one. */
const LIGHTS = { studio: 'Studio light', spotlight: 'Spotlight', sunset: 'Sunset' };
const nextLight = () => { const all = Object.keys(LIGHTS); return all[(all.indexOf(look.mood) + 1) % all.length]; };
function setMood(name) {
  if (!LIGHTS[name]) name = 'studio';
  look.mood = name; root.dataset.mood = name; stage.setMood(name);
  const { sky } = MOODS[name], next = LIGHTS[nextLight()];
  root.style.setProperty('--sky', sky ? `linear-gradient(${sky})` : 'none');
  $('mood').textContent = next;
  $('mood').setAttribute('aria-label', `Switch to ${next.toLowerCase()}`);
}

/** Stand another way, seen from where that looks best. */
function pose(name, instant = false) {
  look.pose = name; man.strike(name, instant);
  for (const b of $('poses').children) b.setAttribute('aria-pressed', String(b.dataset.pose === name));
}
/** What to look at from close by: her feet or the head while something for them is picked, and otherwise the top of the figure. */
const closeUp = () => (tab === 'clothes' && footwear[picked]?.on ? (CATALOG[picked].head ? 'head' : 'feet') : 'close');
function lookFrom(name, instant) { stage.spin = 0; stage.view(name === 'close' ? closeUp() : name, instant, true); for (const q of $('views').querySelectorAll('[data-view]')) if (q.dataset.view === name) q.setAttribute('aria-pressed', 'true'); else q.removeAttribute('aria-pressed'); }

function applyAll() {
  setMood(look.mood); reform(); pose(look.pose, true); dress(); blow();
  return inkAll();
}
/** Bring the tattoos on the skin into line with the look. */
function inkAll() {
  for (const id of [...tattoos.items.keys()]) if (!look.tattoos.some((t) => t.id === id)) tattoos.remove(id);
  const all = Promise.all(look.tattoos.map((t) => tattoos.sync(t))); tattoos.order(look.tattoos); return all;
}

function frameFigure() {
  if (narrow.matches) { stage.fitScale = 1.12; stage.setOffset(0, -0.035); } else { stage.fitScale = 1.2; stage.setOffset(0, -0.06); }
  if (stage.current) stage.view(stage.current, true);
  stage.invalidate();
}

/** Pointer on the figure: pull cloth, move or place tattoos. */
function pointers() {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), canvas = stage.canvas, v = new THREE.Vector3();
  const aim = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(ndc, stage.camera); };
  const cloth = () => (wardrobe.group.visible ? ray.intersectObjects(wardrobe.group.children, false)[0] : null), covers = () => cloth() || ray.intersectObjects([...bikini.pieces(), ...Object.values(footwear).flatMap((f) => f.pieces())], false)[0];
  const skin = () => {
    const s = ray.intersectObject(man.mesh, false)[0];
    if (!s) return null;
    const c = covers();
    if (c && c.distance < s.distance + 0.01) return { covered: true };
    const f = [s.face.a, s.face.b, s.face.c], w = s.barycoord.toArray(), R = man.rest;
    return { at: [0, 1, 2].map((k) => f.reduce((q, i, j) => q + R[i * 3 + k] * w[j], 0)), over: tattoos.hit(f, w, look.tattoos) };
  };
  let press = null, act = null, queued = null;

  canvas.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY];
    if (e.button || act) return;
    aim(e);
    if (tab === 'clothes') {
      const c = cloth();
      if (!c) return;
      const s = c.object.userData.slot;
      act = { type: 'pull', plane: new THREE.Plane().setFromNormalAndCoplanarPoint(stage.camera.getWorldDirection(new THREE.Vector3()), c.point) };
      wardrobe.grab(s, man.group.worldToLocal(c.point.clone()).toArray());
      $('stage').classList.add('pulling');
    } else if (tab === 'tattoos' && !pending) {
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
      if (tab === 'tattoos' && !pending) { aim(e); $('stage').classList.toggle('over-ink', Boolean(look.tattoos.length && skin()?.over)); }
      return;
    }
    if (act.type === 'pull') {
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
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !e.target.matches?.('textarea, [type="text"]')) {
      e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) step(ahead, past); else ($('left').querySelector('.unstroke') || $('undo')).click(); // on the drawing pad, only the last stroke
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && tab === 'tattoos' && selected && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); removeTattoo(selected); }
  });
}

async function start() {
  const body = BodyModel.load(new URL('../assets/body.bin', import.meta.url)), worker = clothWorker(), sent = await visit(); if (sent) { note(); look = sent; note(); save(); }
  for (const { source: s } of look.tattoos) if (s.type === 'flash') flashArt(s.id);
  try { stage = new Stage($('stage')); } catch (e) { e.words = 'This browser can’t show 3D just now. Turn on graphics acceleration in its settings, or try another browser.'; throw e; } // while those load
  const [model] = await Promise.all([body, sums]); if (!model.knows(look.body)) await model.whole;
  man = new Figure(stage, model); bikini = new Bikini(man); footwear = { boots: new Boots(man), loafers: new Loafers(man), runners: new Runners(man), zips: new Zips(man), socks: new Socks(man), hightops: new HighTops(man), skates: new Skates(man), cap: new Cap(man), dadcap: new Cap(man), mask: new Mask(man), balaclava: new Mask(man) }; // and what goes on the head, the caps first, as the masks and hoods go by them
  restJoints = structuredClone(model.joints);
  tattoos = new Tattoos(man);
  wardrobe = new Wardrobe(stage, man, worker);
  wardrobe.onfail = () => toast('The clothes stopped working. Reload the page to try again.');
  wardrobe.onworn = dressed;
  stage.onstep = (dt) => wardrobe.tick(dt, stage.spin); stage.hold = () => wardrobe.late(); stage.between = wardrobe.between;
  $('poses').append(...Object.entries(POSES).map(([k, p]) => h('button', { type: 'button', 'data-pose': k, onclick: () => { if (look.pose === k) return; pose(k); wardrobe.reshape(); lookFrom(p.view); save(); } }, p.name)));
  stage.onframe = () => { root.classList.toggle('near', stage.camera.position.distanceTo(stage.controls.target) < 3.1 * stage.bodyScale); place(); };
  await Promise.all([stance(look.pose, look.body.form).hips && man.poser.ready(), ...on().map((k) => footwear[k]?.ready(false))]); // before trousers are cut to fall over them
  const inked = applyAll().catch(() => {}); man.ondrawn = () => dressed(); lookFrom(POSES[look.pose].view, true); frameFigure(); openTab('body'); pointers();

  for (const b of $('tabs').children) b.addEventListener('click', () => openTab(b.dataset.tab));
  $('tabs').addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = [...$('tabs').children], n = all[(all.findIndex((b) => b.dataset.tab === tab) + d + all.length) % all.length];
    n.focus(); openTab(n.dataset.tab);
  });
  for (const b of $('views').querySelectorAll('[data-view]')) b.addEventListener('click', () => lookFrom(b.dataset.view));
  stage.controls.addEventListener('start', () => { for (const q of $('views').children) q.removeAttribute('aria-pressed'); });
  $('spin').addEventListener('click', () => { stage.spin = Math.min(9, stage.spin + 6); stage.invalidate(); });
  $('mood').addEventListener('click', () => { setMood(nextLight()); save(); });
  $('save').addEventListener('click', async () => {
    const outline = tattoos.outline.visible; tattoos.outline.visible = false;
    const blob = await stage.snapshot(MOODS[look.mood]);
    tattoos.outline.visible = outline; stage.invalidate();
    const a = h('a', { href: URL.createObjectURL(blob), download: 'my-look.png' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('reset').addEventListener('click', () => {
    const was = look; swap(defaultLook());
    toast('Started over.', { label: 'Undo', run: () => swap(was) });
  });
  $('undo').addEventListener('click', () => { step(past, ahead); toast('Undone.', { label: 'Redo', run: () => step(ahead, past) }); });
  addEventListener('hashchange', async () => { const it = await visit(); if (it) { chosen = null; swap(it); listed(await allLooks().catch(() => kept)); welcome(); } });
  addEventListener('resize', frameFigure);
  document.fonts?.ready.then(() => stage.invalidate()); // the lettering can move where the lines start
  model.whole.then(() => { if (unfinished) reshape(); }, () => toast('The sliders could not be loaded. Reload the page to try again.'));
  // The figure comes into view dressed, unless the clothes take long.
  await Promise.race([Promise.all([wardrobe.dressed(), inked]).then(() => stage.prepare(stage.scene)), new Promise((r) => setTimeout(r, 4000))]);
  document.body.classList.add('ready'); man.poser.ready(); // for the first pose
  if (sent) welcome();
  window.mannequin = { get look() { return look; }, stage, man, bikini, footwear, wardrobe, tattoos, openTab };
}

// A timer rather than an animation frame, so a page opened in the background still loads.
setTimeout(() => start().catch((e) => { console.error(e); $('loading').textContent = e.words || 'The studio could not open. Check your connection, then reload the page.'; }), 30);
