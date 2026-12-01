// Pendulum Wave — pendulums with carefully chosen lengths drift in and out of sync.
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, slider, button, el } from '../lib/ui.js';

const CYCLE = 60;      // seconds for the whole pattern to repeat
const BASE_SWINGS = 51; // the longest pendulum swings 51 times per cycle
const G = 9.8;
const SCALE = 10;      // draw 1 real metre as 10 units

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x150a24, camPos: [9, 1, 9], target: [0, 1.5, 0] });
  const { scene, camera, controls } = S;
  addDefaultLights(scene, { sun: [6, 14, 10], shadowSize: 12 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x24133a, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.5;
  floor.receiveShadow = true;
  scene.add(floor);

  const TOP = 5;
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0b0, metalness: 0.9, roughness: 0.25 });
  const frame = new THREE.Group();
  scene.add(frame);

  let count = 15, amp = 25, speed = 1, t = 0;
  let pends = [];

  function build() {
    frame.clear();
    pends.forEach((p) => { p.ball.geometry.dispose(); p.ball.material.dispose(); p.line.geometry.dispose(); });
    pends = [];
    const width = (count - 1) * 0.55;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.2, 0.3), metal);
    bar.position.y = TOP;
    bar.castShadow = true;
    frame.add(bar);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, TOP + 2.5, 12), metal);
      leg.position.set(sx * (width / 2 + 0.6), (TOP - 2.5) / 2, 0);
      leg.castShadow = true;
      frame.add(leg);
    }
    for (let k = 0; k < count; k++) {
      const swings = BASE_SWINGS + k;
      const omega = (2 * Math.PI * swings) / CYCLE;     // ω = 2π × swings ÷ time
      const L = G / (omega * omega);                     // from ω = √(g / L)
      const color = new THREE.Color().setHSL(k / count, 0.8, 0.58);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.2, emissive: color, emissiveIntensity: 0.15 }));
      ball.castShadow = true;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.6 }));
      line.frustumCulled = false;
      frame.add(ball, line);
      pends.push({ x: -width / 2 + k * 0.55, L, omega, ball, line });
    }
    t = 0;
  }

  const p = panel(root, 'left', `<h3>Pendulum Wave</h3>
    <p>Each pendulum is a little shorter than the one before, so it swings a little faster. Watch them make waves, snakes, and messy chaos, then <b>line up perfectly</b> again.</p>`);
  slider(p, { label: 'Pendulums', min: 5, max: 24, value: 15, onInput: (v) => { count = v; build(); } });
  slider(p, { label: 'Swing size', min: 5, max: 40, value: 25, unit: '°', onInput: (v) => (amp = v) });
  slider(p, { label: 'Time speed', min: 0.25, max: 4, step: 0.25, value: 1, unit: '×', onInput: (v) => (speed = v) });
  button(p, 'Release!', () => (t = 0));
  button(p, 'Side view', () => view('side'), 'ghost');
  button(p, 'Top view', () => view('top'), 'ghost');
  button(p, 'Angle view', () => view('angle'), 'ghost');
  const clock = el('div');
  p.appendChild(clock);
  p.appendChild(el('p', { class: 'hint', html: '🧠 A pendulum’s swing time depends only on its <b>length</b> and <b>gravity</b>, not on how heavy it is: <b>T = 2π√(L/g)</b>.' }));

  let camGoal = null;
  function view(kind) {
    const views = {
      side: [new THREE.Vector3(0, 2.6, 14), new THREE.Vector3(0, 2, 0)],
      top: [new THREE.Vector3(0, 16, 0.01), new THREE.Vector3(0, 0, 0)],
      angle: [new THREE.Vector3(9, 1, 9), new THREE.Vector3(0, 1.5, 0)],
    };
    camGoal = views[kind];
  }

  let lastText = '';
  S.onTick((dt) => {
    t += dt * speed;
    const a0 = THREE.MathUtils.degToRad(amp);
    for (const q of pends) {
      const th = a0 * Math.cos(q.omega * t); // small-angle pendulum motion
      const len = q.L * SCALE;
      const bx = q.x, by = TOP - len * Math.cos(th), bz = len * Math.sin(th);
      q.ball.position.set(bx, by, bz);
      const pos = q.line.geometry.attributes.position;
      pos.setXYZ(0, bx, TOP, 0);
      pos.setXYZ(1, bx, by, bz);
      pos.needsUpdate = true;
    }
    if (camGoal) {
      camera.position.lerp(camGoal[0], Math.min(1, dt * 3));
      controls.target.lerp(camGoal[1], Math.min(1, dt * 3));
      if (camera.position.distanceTo(camGoal[0]) < 0.05) camGoal = null;
    }
    const left = CYCLE - (t % CYCLE);
    const text = `<div class="stat">Back in sync in <b>${left.toFixed(0)} s</b></div>`;
    if (text !== lastText) clock.innerHTML = lastText = text;
  });

  build();
  return () => S.dispose();
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const pendulumWaveGame = wrapLabGame('pendulum-wave', mount, '3D Wave Harmonics');
