// Fold-a-Cube — will this flat shape (a "net") fold into a cube?
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, button, toast, el } from '../lib/ui.js';

const DIRS = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };
const COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff924c];

// Roll an imaginary cube across the squares. Each square gets whichever cube face lands on it.
// If all 6 squares get different faces, the shape folds into a cube.
function foldsToCube(cells) {
  const key = (c) => c.join(',');
  const set = new Set(cells.map(key));
  const face = new Map();
  const start = { bottom: 0, top: 1, N: 2, S: 3, E: 4, W: 5 };
  face.set(key(cells[0]), start);
  const queue = [cells[0]];
  while (queue.length) {
    const c = queue.shift();
    const f = face.get(key(c));
    for (const [d, [dx, dz]] of Object.entries(DIRS)) {
      const n = [c[0] + dx, c[1] + dz];
      if (!set.has(key(n)) || face.has(key(n))) continue;
      const g = { ...f };
      const opp = { E: 'W', W: 'E', N: 'S', S: 'N' }[d];
      // rolling toward d: the d side ends up on the bottom
      g.bottom = f[d]; g[d] = f.top; g.top = f[opp]; g[opp] = f.bottom;
      face.set(key(n), g);
      queue.push(n);
    }
  }
  const bottoms = new Set([...face.values()].map((f) => f.bottom));
  return bottoms.size === 6;
}

function randomHexomino() {
  const cells = [[0, 0]];
  const has = (c) => cells.some((x) => x[0] === c[0] && x[1] === c[1]);
  while (cells.length < 6) {
    const c = cells[Math.floor(Math.random() * cells.length)];
    const [dx, dz] = Object.values(DIRS)[Math.floor(Math.random() * 4)];
    const n = [c[0] + dx, c[1] + dz];
    if (!has(n)) cells.push(n);
  }
  return cells;
}

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x10202a, camPos: [0, 6, 5.2] });
  const { scene } = S;
  addDefaultLights(scene, { sun: [4, 10, 6], shadowSize: 8 });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x1c3644, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.03;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(18, 18, 0x2f5566, 0x24485a);
  grid.position.y = -0.02;
  scene.add(grid);

  let netGroup = null;
  let hinges = [];     // { obj, axis:'x'|'z', sign }
  let squares = [];    // meshes
  let isCube = false;
  let fold = 0, foldGoal = 0;
  let phase = 'guess'; // guess | folding | done
  let score = 0, streak = 0, rounds = 0, guess = null;

  const p = panel(root, 'left', `<h3>Will it fold?</h3>
    <p>This flat shape is made of 6 squares. If you fold along the lines, will it make a <b>closed cube</b>?</p>`);
  const row = el('div');
  p.appendChild(row);
  const yesBtn = button(row, '✅ Yes, a cube', () => answer(true));
  const noBtn = button(row, '❌ No way', () => answer(false));
  const result = el('p');
  p.appendChild(result);
  const nextBtn = button(p, 'Next shape →', () => newNet(), 'ghost');
  const replayBtn = button(p, 'Fold / unfold', () => (foldGoal = foldGoal ? 0 : 1), 'ghost');
  const scoreEl = el('div');
  p.appendChild(scoreEl);
  p.appendChild(el('p', { class: 'hint', html: '🧠 There are exactly <b>11</b> different shapes that fold into a cube. Can you find them all?' }));
  const found = new Set();

  function drawScore() {
    scoreEl.innerHTML = `<div class="stat">Score <b>${score} / ${rounds}</b></div>
      <div class="stat">Streak <b>${streak}🔥</b></div>
      <div class="stat">Cube shapes discovered <b>${found.size} / 11</b></div>`;
    yesBtn.disabled = noBtn.disabled = phase !== 'guess';
    nextBtn.disabled = replayBtn.disabled = phase === 'guess';
  }

  // A signature that's the same for a shape no matter how it's rotated or flipped.
  function signature(cells) {
    const forms = [];
    let c = cells;
    for (let flip = 0; flip < 2; flip++) {
      for (let r = 0; r < 4; r++) {
        c = c.map(([x, z]) => [-z, x]);
        const mx = Math.min(...c.map((q) => q[0])), mz = Math.min(...c.map((q) => q[1]));
        forms.push(c.map(([x, z]) => `${x - mx},${z - mz}`).sort().join('|'));
      }
      c = c.map(([x, z]) => [-x, z]);
    }
    return forms.sort()[0];
  }

  function newNet() {
    if (netGroup) {
      scene.remove(netGroup);
      netGroup.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    }
    const wantCube = Math.random() < 0.5;
    let cells;
    do { cells = randomHexomino(); } while (foldsToCube(cells) !== wantCube);
    isCube = wantCube;
    // pick a central-ish square as the root so the cube folds up in a nice spot
    const cx = cells.reduce((s, c) => s + c[0], 0) / 6, cz = cells.reduce((s, c) => s + c[1], 0) / 6;
    cells.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
    netGroup = new THREE.Group();
    netGroup.userData.cells = cells;
    hinges = []; squares = [];

    const sqGeo = new THREE.BoxGeometry(0.97, 0.05, 0.97);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    function makeSquare(i) {
      const m = new THREE.Mesh(sqGeo, new THREE.MeshStandardMaterial({ color: COLORS[i], roughness: 0.5, side: THREE.DoubleSide }));
      m.castShadow = true;
      m.receiveShadow = true;
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(sqGeo), lineMat));
      squares.push(m);
      return m;
    }

    // build a hinge tree: each square is attached to the one it was reached from
    const key = (c) => c.join(',');
    const idx = new Map(cells.map((c, i) => [key(c), i]));
    const nodes = new Map();
    const rootSq = makeSquare(0);
    rootSq.position.y = 0.025;
    netGroup.add(rootSq);
    nodes.set(key(cells[0]), rootSq);
    const queue = [cells[0]];
    while (queue.length) {
      const c = queue.shift();
      const parent = nodes.get(key(c));
      for (const [dx, dz] of Object.values(DIRS)) {
        const n = [c[0] + dx, c[1] + dz];
        const k = key(n);
        if (!idx.has(k) || nodes.has(k)) continue;
        const hinge = new THREE.Group();
        hinge.position.set(dx * 0.5, 0, dz * 0.5);
        const sq = makeSquare(idx.get(k));
        sq.position.set(dx * 0.5, 0, dz * 0.5);
        hinge.add(sq);
        parent.add(hinge);
        // fold upward: rotate about z for east/west hinges, about x for north/south ones
        if (dx) hinges.push({ obj: hinge, axis: 'z', sign: dx });
        else hinges.push({ obj: hinge, axis: 'x', sign: -dz });
        nodes.set(k, sq);
        queue.push(n);
      }
    }
    // center the flat net on screen
    netGroup.position.set(-(cx - cells[0][0]), 0, -(cz - cells[0][1]));
    scene.add(netGroup);
    fold = foldGoal = 0;
    phase = 'guess';
    guess = null;
    result.innerHTML = '';
    drawScore();
  }

  function answer(saysCube) {
    if (phase !== 'guess') return;
    guess = saysCube;
    phase = 'folding';
    foldGoal = 1;
    drawScore();
  }

  function finish() {
    phase = 'done';
    rounds++;
    const right = guess === isCube;
    if (right) { score++; streak++; } else streak = 0;
    if (isCube) found.add(signature(netGroup.userData.cells));
    // highlight squares that crash into each other
    if (!isCube) {
      const centers = squares.map((s) => s.getWorldPosition(new THREE.Vector3()));
      centers.forEach((a, i) => centers.forEach((b, j) => {
        if (i < j && a.distanceTo(b) < 0.2) {
          squares[i].material.emissive.setHex(0xff0000);
          squares[j].material.emissive.setHex(0xff0000);
        }
      }));
    }
    result.innerHTML = isCube
      ? `It's a cube! ${right ? 'You got it.' : 'Tricky one.'}`
      : `Not a cube: the <b style="color:#ff6b6b">glowing</b> faces crash into each other, leaving a hole. ${right ? 'Nice call!' : ''}`;
    toast(root, right ? 'Correct! 🎉' : 'Oops! 🙃', 1200);
    drawScore();
  }

  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  S.onTick((dt) => {
    if (fold !== foldGoal) {
      fold += Math.sign(foldGoal - fold) * dt * 0.6;
      fold = THREE.MathUtils.clamp(fold, 0, 1);
      const a = ease(fold) * Math.PI / 2;
      for (const h of hinges) h.obj.rotation[h.axis] = a * h.sign;
      if (fold === foldGoal && phase === 'folding') finish();
    }
  });

  newNet();
  return () => S.dispose();
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const foldCubeGame = wrapLabGame('fold-cube', mount, '11 Cube Nets Challenge');
