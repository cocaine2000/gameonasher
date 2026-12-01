// Fractal Forest — one rule ("split into smaller copies of yourself") repeated to grow a 3D tree.
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, slider, button, el } from '../lib/ui.js';

const MAX_BRANCHES = 40000;
const SEASONS = [
  { name: 'Spring', leaf: 0x9be35b, ground: 0x3c6e2f },
  { name: 'Summer', leaf: 0x2f9e44, ground: 0x2d5a24 },
  { name: 'Autumn', leaf: 0xff7b25, ground: 0x6b4a22 },
  { name: 'Winter', leaf: 0xf2f6ff, ground: 0xdfe8f2 },
];

// tiny seeded random so the same settings always grow the same tree
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x9fd4ff, camPos: [9, 5, 11], target: [0, 4, 0], fog: { color: 0x9fd4ff, near: 30, far: 90 } });
  const { scene } = S;
  addDefaultLights(scene, { sun: [8, 16, 6], shadowSize: 10 });
  S.controls.autoRotate = true;
  S.controls.autoRotateSpeed = 0.6;

  const groundMat = new THREE.MeshStandardMaterial({ color: SEASONS[0].ground, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const opts = { depth: 7, branches: 2, angle: 30, ratio: 0.72, twist: 40, wobble: 0.25, seed: 7 };
  let season = 0;
  let branchData = [];
  let trunks = null, leaves = null;
  let grow = 0;

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: SEASONS[0].leaf, roughness: 0.7, flatShading: true });
  const cylGeo = new THREE.CylinderGeometry(0.7, 1, 1, 7, 1);
  cylGeo.translate(0, 0.5, 0);
  const leafGeo = new THREE.IcosahedronGeometry(1, 0);

  const UP = new THREE.Vector3(0, 1, 0);
  function countBranches(b, d) {
    let total = 0;
    for (let k = 0; k <= d; k++) total += b ** k;
    return total;
  }

  function generate(animate = false) {
    let depth = opts.depth;
    while (countBranches(opts.branches, depth) > MAX_BRANCHES) depth--;
    const rand = rng(opts.seed * 9973 + 1);
    branchData = [];
    const angle = THREE.MathUtils.degToRad(opts.angle);
    const twist = THREE.MathUtils.degToRad(opts.twist);
    (function branch(pos, quat, len, radius, level) {
      branchData.push({ pos, quat, len, radius, level, tip: level === depth });
      if (level === depth) return;
      const end = pos.clone().add(UP.clone().applyQuaternion(quat).multiplyScalar(len));
      for (let i = 0; i < opts.branches; i++) {
        const spin = twist * level + (i * Math.PI * 2) / opts.branches + (rand() - 0.5) * opts.wobble;
        const tilt = angle * (1 + (rand() - 0.5) * opts.wobble);
        const q = quat.clone()
          .multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin))
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
        const l = len * opts.ratio * (1 + (rand() - 0.5) * opts.wobble * 0.6);
        branch(end, q, l, radius * opts.ratio * 0.95, level + 1);
      }
    })(new THREE.Vector3(), new THREE.Quaternion(), 2.6, 0.22, 0);

    if (trunks) { scene.remove(trunks, leaves); trunks.dispose(); leaves.dispose(); }
    trunks = new THREE.InstancedMesh(cylGeo, barkMat, branchData.length);
    trunks.castShadow = true;
    const tips = branchData.filter((b) => b.tip);
    leaves = new THREE.InstancedMesh(leafGeo, leafMat, tips.length);
    leaves.castShadow = true;
    scene.add(trunks, leaves);
    grow = animate ? 0 : 1;
    layout();
    drawStats(depth);
  }

  const m = new THREE.Matrix4(), sc = new THREE.Vector3(), dirV = new THREE.Vector3(), tipPos = new THREE.Vector3();
  function layout() {
    const depth = branchData.reduce((d, b) => Math.max(d, b.level), 0);
    const g = grow * (depth + 1.5);
    let li = 0;
    branchData.forEach((b, i) => {
      const f = THREE.MathUtils.clamp(g - b.level, 0, 1); // each level grows after the one before
      sc.set(b.radius * Math.max(f, 0.001), b.len * Math.max(f, 0.001), b.radius * Math.max(f, 0.001));
      m.compose(b.pos, b.quat, sc);
      trunks.setMatrixAt(i, m);
      if (b.tip) {
        const lf = THREE.MathUtils.clamp(g - b.level - 1, 0, 1);
        dirV.copy(UP).applyQuaternion(b.quat);
        tipPos.copy(b.pos).addScaledVector(dirV, b.len * f);
        const s = (0.12 + b.len * 0.35) * lf + 0.0001;
        m.compose(tipPos, b.quat, sc.set(s, s, s));
        leaves.setMatrixAt(li++, m);
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
  }

  const p = panel(root, 'left', `<h3>Grow a fractal</h3>
    <p>The rule: <b>every branch splits into smaller branches</b>. Do that again and again and you get a tree. Nature uses this trick in ferns, rivers, lungs, and lightning!</p>`);
  const regen = () => generate();
  slider(p, { label: 'Levels', min: 1, max: 10, value: opts.depth, onInput: (v) => { opts.depth = v; regen(); } });
  slider(p, { label: 'Branches per split', min: 2, max: 5, value: opts.branches, onInput: (v) => { opts.branches = v; regen(); } });
  slider(p, { label: 'Branch angle', min: 5, max: 90, value: opts.angle, unit: '°', onInput: (v) => { opts.angle = v; regen(); } });
  slider(p, { label: 'Shrink ratio', min: 0.5, max: 0.9, step: 0.01, value: opts.ratio, onInput: (v) => { opts.ratio = v; regen(); } });
  slider(p, { label: 'Twist', min: 0, max: 180, value: opts.twist, unit: '°', onInput: (v) => { opts.twist = v; regen(); } });
  slider(p, { label: 'Wildness', min: 0, max: 1, step: 0.05, value: opts.wobble, onInput: (v) => { opts.wobble = v; regen(); } });
  button(p, '🌱 Regrow', () => { opts.seed++; generate(true); });
  const seasonBtn = button(p, `Season: ${SEASONS[0].name}`, () => {
    season = (season + 1) % SEASONS.length;
    leafMat.color.setHex(SEASONS[season].leaf);
    groundMat.color.setHex(SEASONS[season].ground);
    seasonBtn.textContent = `Season: ${SEASONS[season].name}`;
  }, 'ghost');
  const stats = el('div');
  p.appendChild(stats);

  function drawStats(depth) {
    const b = opts.branches;
    const capped = depth < opts.depth ? ` <span class="hint">(capped at ${depth} levels so your computer doesn't melt)</span>` : '';
    stats.innerHTML = `<div class="stat">Branches <b>${branchData.length.toLocaleString()}</b></div>
      <p class="hint">🧠 1 + ${b} + ${b}² + … + ${b}^${depth}. Each extra level multiplies the new branches by ${b}. That's <b>exponential growth</b>.${capped}</p>`;
  }

  S.onTick((dt) => {
    if (grow < 1) {
      grow = Math.min(1, grow + dt * 0.45);
      layout();
    }
  });

  generate(true);
  return () => { leafGeo.dispose(); cylGeo.dispose(); S.dispose(); };
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const fractalForestGame = wrapLabGame('fractal-forest', mount, '3D Recursive Tree');
