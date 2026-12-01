// Circuit Flip — tap a tile to flip it and its 4 neighbours. Light the whole board.
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, button, toast, el } from '../lib/ui.js';

const GAP = 1.15;

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x0c1230, camPos: [0, 8, 6.5], envIntensity: 0.6 });
  const { scene } = S;
  addDefaultLights(scene, { intensity: 1.4 });
  S.controls.maxPolarAngle = Math.PI * 0.42;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.4, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0x2c3a78, metalness: 0.6, roughness: 0.35 }));
  base.position.y = -0.45;
  base.receiveShadow = true;
  scene.add(base);

  const onMat = new THREE.MeshStandardMaterial({ color: 0x40d8ff, emissive: 0x0090ff, emissiveIntensity: 1, roughness: 0.3 });
  const offMat = new THREE.MeshStandardMaterial({ color: 0x3a4570, roughness: 0.5, metalness: 0.4 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x3a4680, metalness: 0.7, roughness: 0.3 });
  const tileGeo = new THREE.BoxGeometry(1, 0.22, 1);
  // Box faces: +x, -x, +y(top), -y(bottom), +z, -z. Top is the "on" side.
  const tileMats = [sideMat, sideMat, onMat, offMat, sideMat, sideMat];
  const hintMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0 });
  const hintGeo = new THREE.RingGeometry(0.5, 0.6, 32);

  let N = 3, level = 1, moves = 0;
  let tiles = [];        // { mesh, on, goal, i, j, hint }
  let answer = null;     // which tiles still need pressing (the solution)
  let group = null;
  let locked = false;

  const p = panel(root, 'left', `<h3>Power up!</h3>
    <p>Every tap flips a tile <b>and</b> the tiles above, below, left and right of it.</p>
    <p>Make <b>every tile glow</b>.</p>`);
  const stats = el('div');
  p.appendChild(stats);
  button(p, '💡 Hint', () => showHint());
  button(p, 'New board', () => build(), 'ghost');
  p.appendChild(el('p', { class: 'hint', html: '🧠 Tapping the same tile twice cancels out, and the order of taps never matters. Mathematicians solve these with <b>linear algebra</b> using only 0s and 1s!' }));

  function drawStats() {
    const lit = tiles.filter((t) => t.on).length;
    stats.innerHTML = `<div class="stat">Level <b>${level}</b></div><div class="stat">Board <b>${N} × ${N}</b></div><div class="stat">Glowing <b>${lit} / ${N * N}</b></div><div class="stat">Taps <b>${moves}</b></div>`;
  }

  function build() {
    if (group) scene.remove(group);
    N = level <= 2 ? 3 : level <= 5 ? 4 : 5;
    group = new THREE.Group();
    tiles = [];
    answer = Array.from({ length: N }, () => Array(N).fill(false));
    moves = 0;
    locked = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const mesh = new THREE.Mesh(tileGeo, tileMats);
      mesh.position.set((i - (N - 1) / 2) * GAP, 0, (j - (N - 1) / 2) * GAP);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.tile = tiles.length;
      const hint = new THREE.Mesh(hintGeo, hintMat.clone());
      hint.rotation.x = -Math.PI / 2;
      hint.position.copy(mesh.position).setY(0.3);
      group.add(mesh, hint);
      tiles.push({ mesh, on: true, goal: 0, i, j, hint });
    }
    scene.add(group);
    // scramble by pressing random tiles from the solved board: guarantees it can be solved
    const presses = Math.min(1 + level, N * N - 2);
    let count = 0;
    while (count < presses) {
      const t = tiles[Math.floor(Math.random() * tiles.length)];
      if (answer[t.j][t.i]) continue;
      press(t, false);
      count++;
    }
    if (tiles.every((t) => t.on)) return build(); // rare: the taps cancelled out
    tiles.forEach((t) => { t.mesh.rotation.x = t.goal; });
    S.camera.position.set(0, N * 2.4, N * 1.9);
    drawStats();
  }

  function flipOne(i, j) {
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const t = tiles[j * N + i];
    t.on = !t.on;
    t.goal += Math.PI;
  }

  function press(t, byPlayer = true) {
    flipOne(t.i, t.j);
    flipOne(t.i + 1, t.j);
    flipOne(t.i - 1, t.j);
    flipOne(t.i, t.j + 1);
    flipOne(t.i, t.j - 1);
    answer[t.j][t.i] = !answer[t.j][t.i];
    if (!byPlayer) return;
    moves++;
    tiles.forEach((x) => (x.hint.material.opacity = 0));
    drawStats();
    if (tiles.every((x) => x.on)) {
      locked = true;
      toast(root, 'Fully powered! ⚡', 1500);
      setTimeout(() => { level++; build(); }, 1700);
    }
  }

  function showHint() {
    const need = tiles.filter((t) => answer[t.j][t.i]);
    if (!need.length) return;
    const t = need[Math.floor(Math.random() * need.length)];
    t.hint.material.opacity = 1;
  }

  let downAt = null;
  S.dom.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  S.dom.addEventListener('pointerup', (e) => {
    if (locked || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const hit = S.pick(e, tiles.map((t) => t.mesh), false)[0];
    if (hit) press(tiles[hit.object.userData.tile]);
  });

  S.onTick((dt, t) => {
    for (const x of tiles) {
      const r = x.mesh.rotation;
      r.x += (x.goal - r.x) * Math.min(1, dt * 10);
      x.mesh.position.y = Math.sin(((r.x % Math.PI) + Math.PI) % Math.PI) * 0.5; // pop up mid-flip
      x.hint.rotation.z = t * 2;
    }
    onMat.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.2;
  });

  build();
  return () => S.dispose();
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const circuitFlipGame = wrapLabGame('circuit-flip', mount, '3D Parity Grid');
