// Tower Shuffle — the classic three-peg stacking puzzle, in 3D, with a recursive auto-solver.
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, button, slider, toast, el } from '../lib/ui.js';

const PEG_X = [-4, 0, 4];
const DISK_H = 0.4;
const LIFT_Y = 4.6;

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x1a1020, camPos: [0, 4.2, 15.5], target: [0, 1.9, 0] });
  const { scene } = S;
  addDefaultLights(scene, { sun: [5, 12, 8] });

  // table + pegs
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.6 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(13, 0.5, 4), wood);
  table.position.y = -0.25;
  table.receiveShadow = true;
  table.castShadow = true;
  scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x2a1a33 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2;
  floor.receiveShadow = true;
  scene.add(floor);

  const pegMat = new THREE.MeshStandardMaterial({ color: 0xd9c7a7, roughness: 0.4 });
  const pegHits = PEG_X.map((x, i) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.6, 16), pegMat);
    peg.position.set(x, 1.8, 0);
    peg.castShadow = true;
    scene.add(peg);
    // a big invisible column so pegs are easy to click
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 5, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, 2, 0);
    hit.userData.peg = i;
    scene.add(hit);
    return hit;
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0 });
  const selRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.1, 48), ringMat);
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.02;
  scene.add(selRing);

  let n = 4;
  let pegs = [[], [], []];
  let disks = [];
  let held = null;       // { disk, from }
  let anim = [];         // queue of { disk, path:[Vector3...] }
  let moves = 0;
  let solving = false;
  let won = false;

  const p = panel(root, 'left', `<h3>Rules</h3>
    <p>Move the whole tower to the <b>right-hand peg</b>.</p>
    <p>• Move one disk at a time.<br>• Never put a bigger disk on a smaller one.</p>
    <p class="hint">Click a peg to pick up its top disk, then click where it should go.</p>`);
  const sizeSlider = slider(p, { label: 'Disks', min: 3, max: 8, value: 4, onInput: (v) => { n = v; reset(); } });
  button(p, 'Restart', () => reset(), 'ghost');
  button(p, '🤖 Watch the robot solve it', () => autoSolve());
  const stats = el('div');
  p.appendChild(stats);
  p.appendChild(el('p', { class: 'hint', html: '🧠 The fewest moves for <i>n</i> disks is <b>2ⁿ − 1</b>. The robot uses <b>recursion</b>: to move n disks, move n−1 out of the way, move the biggest, then move the n−1 back on top.' }));

  function drawStats() {
    const best = 2 ** n - 1;
    stats.innerHTML = `<div class="stat">Moves <b>${moves}</b></div><div class="stat">Fewest possible <b>${best}</b></div>`;
  }

  const diskY = (level) => DISK_H / 2 + level * DISK_H + 0.001;

  function reset() {
    for (const d of disks) { scene.remove(d); d.geometry.dispose(); d.material.dispose(); }
    disks = [];
    pegs = [[], [], []];
    held = null; anim = []; moves = 0; solving = false; won = false;
    selRing.material.opacity = 0;
    for (let size = n; size >= 1; size--) {
      const r = 0.45 + (size / n) * 1.35;
      const geo = new THREE.CylinderGeometry(r, r, DISK_H * 0.92, 48);
      const color = new THREE.Color().setHSL((size / n) * 0.8, 0.75, 0.55);
      const d = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1 }));
      d.castShadow = d.receiveShadow = true;
      d.userData.size = size;
      d.position.set(PEG_X[0], diskY(pegs[0].length), 0);
      pegs[0].push(d);
      disks.push(d);
      scene.add(d);
    }
    drawStats();
  }

  function queueMove(disk, from, to, lifted = false) {
    const level = pegs[to].length;
    const path = [];
    if (!lifted) path.push(new THREE.Vector3(PEG_X[from], LIFT_Y, 0));
    path.push(new THREE.Vector3(PEG_X[to], LIFT_Y, 0), new THREE.Vector3(PEG_X[to], diskY(level), 0));
    pegs[to].push(disk);
    anim.push({ disk, path });
  }

  function legal(from, to) {
    const d = pegs[from].at(-1);
    const top = pegs[to].at(-1);
    return d && (!top || top.userData.size > d.userData.size);
  }

  function checkWin() {
    if (!won && pegs[2].length === n) {
      won = true;
      const best = 2 ** n - 1;
      toast(root, moves <= best ? `Perfect! ${moves} moves 🏆` : `Solved in ${moves} moves! 🎉`, 2200);
    }
  }

  function clickPeg(i) {
    if (solving || anim.length) return;
    if (!held) {
      const d = pegs[i].at(-1);
      if (!d) return;
      pegs[i].pop();
      held = { disk: d, from: i };
      anim.push({ disk: d, path: [new THREE.Vector3(PEG_X[i], LIFT_Y, 0)] });
      selRing.position.x = PEG_X[i];
      selRing.material.opacity = 0.9;
      return;
    }
    const { disk, from } = held;
    const top = pegs[i].at(-1);
    if (top && top.userData.size < disk.userData.size) {
      toast(root, 'Too big! 🚫', 800);
      return;
    }
    held = null;
    selRing.material.opacity = 0;
    queueMove(disk, from, i, true);
    if (i !== from) moves++;
    drawStats();
  }

  function autoSolve() {
    reset();
    solving = true;
    const steps = [];
    // the classic recursive solution
    (function hanoi(k, from, to, via) {
      if (k === 0) return;
      hanoi(k - 1, from, via, to);
      steps.push([from, to]);
      hanoi(k - 1, via, to, from);
    })(n, 0, 2, 1);
    solveSteps = steps;
  }
  let solveSteps = [];

  let downAt = null;
  S.dom.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  S.dom.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const hit = S.pick(e, pegHits, false)[0];
    if (hit) clickPeg(hit.object.userData.peg);
  });

  S.onTick((dt) => {
    selRing.rotation.z += dt;
    if (!anim.length && solving && solveSteps.length) {
      const [from, to] = solveSteps.shift();
      if (legal(from, to)) { queueMove(pegs[from].pop(), from, to); moves++; drawStats(); }
    }
    if (anim.length) {
      const a = anim[0];
      const speed = solving ? Math.max(14, n * 4) : 16;
      const goal = a.path[0];
      const pos = a.disk.position;
      const dist = pos.distanceTo(goal);
      const step = speed * dt;
      if (dist <= step) {
        pos.copy(goal);
        a.path.shift();
        if (!a.path.length) {
          anim.shift();
          if (!anim.length) {
            if (solving && !solveSteps.length) solving = false;
            checkWin();
          }
        }
      } else {
        pos.addScaledVector(goal.clone().sub(pos).normalize(), step);
      }
    }
  });

  reset();
  return () => S.dispose();
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const towerShuffleGame = wrapLabGame('tower-shuffle', mount, '3D Towers & Auto-Solver');
