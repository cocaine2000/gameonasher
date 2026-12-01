import { sound } from '../utils/audio.js';
import { progressStore } from '../utils/storage.js';

export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  if (tag === 'button' && !('type' in attrs)) {
    n.type = 'button';
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2).toLowerCase(), v);
    else n.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}

export function panel(root, where, html = '') {
  const p = el('div', { class: `panel ${where}`, html });
  root.appendChild(p);
  return p;
}

export function slider(parent, { label, min, max, step = 1, value, unit = '', format, onInput }) {
  const val = el('span', { class: 'val' });
  const input = el('input', { type: 'range', min, max, step, value });
  const fmt = format || ((v) => `${v}${unit}`);
  const syncProps = () => {
    input.style.setProperty('--attr-min', String(min));
    input.style.setProperty('--attr-max', String(max));
    input.style.setProperty('--control-value', String(input.value));
  };
  const show = () => {
    val.textContent = fmt(Number(input.value));
    syncProps();
  };
  input.addEventListener('input', () => {
    show();
    onInput?.(Number(input.value));
  });
  show();
  parent.append(el('label', {}, label, val), input);
  return {
    input,
    get: () => Number(input.value),
    set: (v) => {
      input.value = v;
      show();
    },
  };
}

export function button(parent, text, onClick, cls = '') {
  const b = el(
    'button',
    {
      type: 'button',
      class: `btn ${cls}`,
      onClick: (e) => {
        sound.click();
        onClick?.(e);
      },
    },
    text
  );
  parent.appendChild(b);
  return b;
}

export function toast(root, text, ms = 1600) {
  const str = String(text);
  if (/[✔✨🎉🏆🌟⚡🏀🎯]/.test(str)) {
    sound.win();
    progressStore.addBonusXp(40);
  } else {
    sound.pop(500);
  }
  const t = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }, str);
  root.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, ms);
}
