// Small DOM helpers and the control widgets used across the page.

/** h('button', { class: 'chip', onclick }, 'Label') */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else if (k.startsWith('--')) el.style.setProperty(k, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((c) => c != null && c !== false));
  return el;
}

/**
 * A slider: a line with a round handle, filled in from where it starts to where it is now, a button at each end for small
 * steps (held down, they go on), and Reset once it has been moved. rest: where it starts. It catches there lightly when
 * dragged past. nudge: how much a button moves it. show: turns the value into the big readout.
 */
export function tape({ label, value, min = -1, max = 1, step = 0.01, rest = 0, nudge = Math.max(step, 0.05), show, oninput, onchange }) {
  const out = h('output', {}), input = h('input', { type: 'range', min, max, step, 'aria-label': label });
  input.value = value;
  const now = () => Number(input.value), moved = () => Math.abs(now() - rest) > step / 2;
  const paint = () => {
    const v = now(), at = (q) => (q - min) / (max - min);
    input.style.setProperty('--from', Math.min(at(v), at(rest))); input.style.setProperty('--to', Math.max(at(v), at(rest))); input.style.setProperty('--rest', at(rest));
    out.textContent = show ? show(v) : signed(v);
    input.setAttribute('aria-valuetext', out.textContent);
    less.disabled = v <= min; more.disabled = v >= max; back.classList.toggle('on', moved()); back.disabled = !moved();
  };
  const put = (v) => { const was = now(); input.value = v; if (now() === was) return false; paint(); oninput?.(now()); return true; };
  const done = () => onchange?.(now());
  let dragging = false;
  input.addEventListener('pointerdown', () => { dragging = true; });
  for (const e of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(e, () => { dragging = false; });
  input.addEventListener('input', () => { if (dragging && Math.abs(now() - rest) < (max - min) * 0.015) input.value = rest; paint(); oninput?.(now()); });
  input.addEventListener('change', done);
  const reset = () => { if (put(rest)) done(); };
  input.addEventListener('dblclick', reset);
  // The arrow keys do the same as these two, so Tab passes them by.
  const button = (sign, way, name) => {
    const go = () => put(Math.round((now() + way * nudge) / nudge) * nudge); let timer = 0;
    const stop = () => { if (timer) { clearTimeout(timer); timer = 0; done(); } };
    const again = (wait) => { timer = setTimeout(() => { if (el.isConnected && go()) again(70); else stop(); }, wait); };
    const b = h('button', { type: 'button', class: 'step', tabindex: -1, 'aria-label': `${name} ${label}`, onpointerdown: (e) => { if (e.button) return; e.preventDefault(); b.setPointerCapture(e.pointerId); stop(); go(); again(380); },
      onclick: (e) => { if (!e.detail && go()) done(); }, oncontextmenu: (e) => e.preventDefault() }, sign);
    for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, stop);
    return b;
  };
  const less = button('\u2212', -1, 'Less'), more = button('+', 1, 'More');
  const back = h('button', { type: 'button', class: 'back', 'aria-label': `Reset ${label}`, onclick: () => { reset(); input.focus({ preventScroll: true }); } }, 'Reset');
  const el = h('div', { class: 'tape' }, h('span', { class: 'name' }, label), back, out, h('div', { class: 'line' }, less, input, more));
  paint(); el.input = input;
  return el;
}

export const signed = (v) => { const n = Math.round(v * 100); return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'; };
export const percent = (v) => `${Math.round(v * 100)}%`;

/** Pick one from a row of named options. */
export function chips({ label, options, value, onpick }) {
  const box = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const buttons = Object.entries(options).map(([id, name]) =>
    h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === value), onclick: () => { box.set(id); onpick(id); } }, name));
  box.append(...buttons);
  box.set = (v) => Object.keys(options).forEach((id, i) => buttons[i].setAttribute('aria-pressed', String(id === v)));
  return box;
}

/** One button in two halves, for picking between two things. */
export function pair({ label, options, value, onpick }) {
  const halves = chips({ label, options, value, onpick });
  halves.className = 'halves';
  return h('div', { class: 'pair' }, h('span', { class: 'name' }, label), halves);
}

/** Named colours plus a custom picker. */
/** `looks` are what to show in place of plain colours, and then there are no others to choose. */
export function swatches({ label, colors, value, onpick, looks }) {
  const box = h('div', { class: 'swatches', role: 'group', 'aria-label': label });
  const buttons = Object.entries(colors).map(([name, c]) =>
    h('button', { type: 'button', class: 'swatch', '--c': looks?.[name] || c, title: name, 'aria-label': name, 'aria-pressed': String(c === value), onclick: () => { box.set(c); onpick(c); } }));
  const custom = h('input', { type: 'color', 'aria-label': `Custom ${label.toLowerCase()}`, value });
  custom.addEventListener('input', () => { box.set(custom.value); onpick(custom.value); });
  box.append(...buttons); if (!looks) box.append(h('label', { class: 'custom' }, 'Custom', custom));
  box.set = (v) => { Object.values(colors).forEach((c, i) => buttons[i].setAttribute('aria-pressed', String(c === v))); custom.value = v; };
  return box;
}

export const check = ({ label, checked, onchange }) =>
  h('label', { class: 'check' }, h('input', { type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }), h('span', {}, label));

let toastTimer = 0;
export function toast(message, action) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.replaceChildren(h('span', {}, message), ...(action ? [h('button', { type: 'button', onclick: () => { el.hidden = true; action.run(); } }, action.label)] : []));
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, action ? 8000 : 4000);
}
