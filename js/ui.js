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
 * A slider drawn as a ruler. rest: where it starts, marked on the ruler and
 * restored by a double-click. show: turns the value into the big readout.
 */
export function tape({ label, value, min = -1, max = 1, step = 0.01, rest = 0, show, oninput, onchange, onfocus, onblur }) {
  const out = h('output', {});
  const input = h('input', { type: 'range', min, max, step, 'aria-label': label });
  input.value = value;
  const paint = () => {
    const v = Number(input.value), at = (q) => ((q - min) / (max - min)) * 100;
    input.style.setProperty('--at', at(v) / 100);
    input.style.setProperty('--rest', at(rest) / 100);
    out.textContent = show ? show(v) : signed(v);
    input.setAttribute('aria-valuetext', out.textContent);
  };
  input.addEventListener('input', () => { paint(); oninput?.(Number(input.value)); });
  input.addEventListener('change', () => onchange?.(Number(input.value)));
  // Double-click puts a slider back to its resting point.
  input.addEventListener('dblclick', () => { input.value = rest; paint(); oninput?.(rest); onchange?.(rest); });
  if (onfocus) { input.addEventListener('pointerdown', onfocus); input.addEventListener('focus', onfocus); }
  if (onblur) { input.addEventListener('pointerup', onblur); input.addEventListener('blur', onblur); }
  paint();
  const el = h('label', { class: 'tape' }, h('span', { class: 'name' }, label), out, input);
  el.set = (v) => { input.value = v; paint(); };
  el.refresh = paint; el.input = input;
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
export function swatches({ label, colors, value, onpick }) {
  const box = h('div', { class: 'swatches', role: 'group', 'aria-label': label });
  const buttons = Object.entries(colors).map(([name, c]) =>
    h('button', { type: 'button', class: 'swatch', '--c': c, title: name, 'aria-label': name, 'aria-pressed': String(c === value), onclick: () => { box.set(c); onpick(c); } }));
  const custom = h('input', { type: 'color', 'aria-label': `Custom ${label.toLowerCase()}`, value });
  custom.addEventListener('input', () => { box.set(custom.value); onpick(custom.value); });
  box.append(...buttons); box.append(h('label', { class: 'custom' }, 'Custom', custom));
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
