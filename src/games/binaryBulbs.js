// Binary Bulbs — switch light bulbs on and off to build a number in binary.
import * as THREE from 'three';
import { createStage, textSprite } from '../lib/stage.js';
import { panel, button, toast, el } from '../lib/ui.js';

const MAX_BITS = 8;

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x1e1610, camPos: [0, 2.2, 13], target: [0, 1.2, 0], envIntensity: 0.2 });
  const { scene } = S;
  S.controls.maxPolarAngle = Math.PI * 0.55;
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x332211, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(3, 8, 6);
  scene.add(key);

  // shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 2.4), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 }));
  shelf.position.y = -0.4;
  scene.add(shelf);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: 0x33271c, roughness: 1 }));
  wall.position.set(0, 4, -2);
  scene.add(wall);

  const glassGeo = new THREE.SphereGeometry(0.7, 32, 24);
  const neckGeo = new THREE.CylinderGeometry(0.32, 0.4, 0.5, 24);
  const baseGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.5, 24, 4);
  const filGeo = new THREE.TorusGeometry(0.18, 0.025, 8, 24, Math.PI);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.9, roughness: 0.3 });

  const bulbs = [];
  for (let i = 0; i < MAX_BITS; i++) {
    const value = 2 ** (MAX_BITS - 1 - i);
    const g = new THREE.Group();
    g.position.set((i - (MAX_BITS - 1) / 2) * 2, 0, 0);
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0, emissive: 0xffaa33, emissiveIntensity: 0, clearcoat: 1 });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.y = 1.55;
    const neck = new THREE.Mesh(neckGeo, glassMat);
    neck.position.y = 0.95;
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.45;
    const filMat = new THREE.MeshBasicMaterial({ color: 0x553311 });
    const fil = new THREE.Mesh(filGeo, filMat);
    fil.position.y = 1.62;
    fil.rotation.z = Math.PI; // a little smile
    const light = new THREE.PointLight(0xffb347, 0, 6, 1.5);
    light.position.y = 1.6;
    const label = textSprite(value, { size: 0.55, color: '#ffd9a0' });
    label.position.y = -1.05;
    const bit = textSprite('0', { size: 0.6, color: '#777' });
    bit.position.y = 2.75;
    g.add(glass, neck, base, fil, light, label, bit);
    g.traverse((o) => (o.userData.bulb = i));
    scene.add(g);
    bulbs.push({ g, glassMat, filMat, light, bit, value, on: false, glow: 0 });
  }
  const pickables = bulbs.map((b) => b.g);

  // big number display
  const display = textSprite('0', { size: 1.6, color: '#ffd23f' });
  display.position.set(0, 4.6, -1);
  scene.add(display);

  let bits = 4, target = 0, level = 1, solved = 0;

  const p = panel(root, 'left', `<h3>Build the number</h3>
    <p>Computers store numbers using only <b>on (1)</b> and <b>off (0)</b>. Each bulb is worth double the one to its right.</p>
    <p>Click bulbs to switch them so they add up to the target.</p>`);
  const targetEl = el('div', { class: 'big' });
  const statusEl = el('div');
  p.append(targetEl, statusEl);
  button(p, 'Skip', () => newTarget(), 'ghost');
  button(p, 'All off', () => { bulbs.forEach((b) => (b.on = false)); update(); }, 'ghost');
  p.appendChild(el('p', { class: 'hint', html: '🧠 With 8 bulbs you can make every number from 0 to 255. That group of 8 bits is called a <b>byte</b>.' }));

  function current() {
    return bulbs.reduce((s, b) => s + (b.on ? b.value : 0), 0);
  }

  function update() {
    const v = current();
    display.userData.setText(v);
    bulbs.forEach((b, i) => {
      b.bit.userData.setText(b.on ? '1' : '0');
      b.bit.material.color.set(b.on ? '#ffd23f' : '#777777');
      const active = i >= MAX_BITS - bits;
      b.g.visible = active;
      b.g.position.x = (i - (MAX_BITS - bits) - (bits - 1) / 2) * 2; // keep the active bulbs centred
    });
    const binary = bulbs.slice(MAX_BITS - bits).map((b) => (b.on ? 1 : 0)).join('');
    targetEl.innerHTML = `Target: <span style="color:var(--accent)">${target}</span>`;
    statusEl.innerHTML = `<div class="stat">Your bulbs <b>${v}</b></div>
      <div class="stat">In binary <b>${binary}</b></div>
      <div class="stat">Level <b>${level}</b></div>
      <div class="stat">Solved <b>${solved}</b></div>`;
    if (v === target) {
      solved++;
      if (solved % 3 === 0 && bits < MAX_BITS) { bits++; level++; }
      toast(root, `${target} = ${binary} ✔`, 1300);
      setTimeout(newTarget, 1300);
      target = -1; // prevent double-scoring while waiting
    }
  }

  function newTarget() {
    bulbs.forEach((b) => (b.on = false));
    const max = 2 ** bits - 1;
    target = 1 + Math.floor(Math.random() * max);
    update();
  }

  let downAt = null;
  S.dom.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  S.dom.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6 || target < 0) return;
    const hit = S.pick(e, pickables.filter((g) => g.visible))[0];
    if (hit === undefined) return;
    const b = bulbs[hit.object.userData.bulb];
    b.on = !b.on;
    update();
  });

  S.onTick((dt, t) => {
    for (const b of bulbs) {
      b.glow += ((b.on ? 1 : 0) - b.glow) * Math.min(1, dt * 10);
      b.glassMat.emissiveIntensity = b.glow * 2.2;
      b.glassMat.opacity = 0.35 + b.glow * 0.5;
      b.filMat.color.setRGB(0.33 + b.glow * 0.67, 0.2 + b.glow * 0.75, 0.07 + b.glow * 0.5);
      b.light.intensity = b.glow * (6 + Math.sin(t * 30 + b.value) * 0.3);
    }
  });

  newTarget();
  return () => S.dispose();
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const binaryBulbsGame = wrapLabGame('binary-bulbs', mount, '8-Bit Byte Builder');
