import { createStage } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

// Color bitmasks: 1 = Red, 2 = Green, 4 = Blue
const COLOR_HEX = {
  1: 0xff3355, // Red
  2: 0x22ee88, // Green
  3: 0xfbbf24, // Yellow (R + G)
  4: 0x38bdf8, // Blue
  5: 0xe879f9, // Magenta (R + B)
  6: 0x22d3ee, // Cyan (G + B)
  7: 0xffffff, // White (R + G + B)
};

const COLOR_NAME = {
  1: 'Red',
  2: 'Green',
  3: 'Yellow (R+G)',
  4: 'Blue',
  5: 'Magenta (R+B)',
  6: 'Cyan (G+B)',
  7: 'White (R+G+B)',
};

// Directions: 0 = East (+X), 1 = South (+Z), 2 = West (-X), 3 = North (-Z)
const DX = [1, 0, -1, 0];
const DZ = [0, 1, 0, -1];

const LEVELS = [
  {
    name: '1. Reflection 101',
    desc: 'Click the 3D mirrors on the optical bench to rotate them 90° and bounce the Red laser into the Red Crystal!',
    emitters: [{ x: 0, z: 3, dir: 0, color: 1 }],
    targets: [{ x: 5, z: 5, color: 1 }],
    walls: [
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    pieces: [
      { x: 2, z: 3, type: 'mirror', rot: 1 }, // Needs 0 (/)
      { x: 2, z: 1, type: 'mirror', rot: 1 }, // Needs 0 (/)
      { x: 5, z: 1, type: 'mirror', rot: 0 }, // Needs 1 (\)
    ],
  },
  {
    name: '2. Dual Beam Splitter',
    desc: 'A Beam Splitter lets 50% of light pass straight through AND reflects 50% at 90°! Power both Cyan crystals.',
    emitters: [{ x: 0, z: 5, dir: 0, color: 6 }],
    targets: [
      { x: 5, z: 1, color: 6 },
      { x: 5, z: 5, color: 6 },
    ],
    walls: [{ x: 3, z: 5 }],
    pieces: [
      { x: 2, z: 5, type: 'mirror', rot: 1 }, // Needs 0 (/) -> North
      { x: 2, z: 3, type: 'splitter', rot: 0 }, // Needs 1 (\) -> passes North + reflects East!
      { x: 2, z: 1, type: 'mirror', rot: 1 }, // Needs 0 (/) -> East to (5,1)
      { x: 5, z: 3, type: 'mirror', rot: 0 }, // Needs 1 (\) -> South to (5,5)
    ],
  },
  {
    name: '3. RGB Fusion: Magenta',
    desc: 'Additive Light Physics! Combine the Red beam and Blue beam into the center crystal to create Magenta (R + B)!',
    emitters: [
      { x: 0, z: 1, dir: 0, color: 1 },
      { x: 0, z: 5, dir: 0, color: 4 },
    ],
    targets: [{ x: 4, z: 3, color: 5 }],
    walls: [
      { x: 2, z: 3 },
      { x: 5, z: 3 },
    ],
    pieces: [
      { x: 4, z: 1, type: 'mirror', rot: 0 }, // Needs 1 (\) -> South into (4,3)
      { x: 4, z: 5, type: 'mirror', rot: 1 }, // Needs 0 (/) -> North into (4,3)
      { x: 2, z: 1, type: 'mirror', rot: 0 }, // Decoy?Wait if at (2,1) beam hits it! Move decoy to (6,1)
    ].filter((_, idx) => idx < 2).concat([{ x: 6, z: 2, type: 'mirror', rot: 0 }]),
  },
  {
    name: '4. Full Spectrum Prism',
    desc: 'Master Challenge! Route Red, Green & Blue beams through splitters to power BOTH Yellow (R+G) and White (R+G+B) crystals!',
    emitters: [
      { x: 0, z: 1, dir: 0, color: 1 }, // Red East
      { x: 6, z: 5, dir: 3, color: 2 }, // Green North
      { x: 0, z: 5, dir: 0, color: 4 }, // Blue East
    ],
    targets: [
      { x: 6, z: 1, color: 3 }, // Yellow (R+G)
      { x: 3, z: 3, color: 7 }, // White (R+G+B)
    ],
    walls: [{ x: 1, z: 3 }],
    pieces: [
      { x: 3, z: 1, type: 'splitter', rot: 0 }, // Needs 1 (\): passes East to (6,1) + South to (3,3)
      { x: 6, z: 3, type: 'splitter', rot: 0 }, // Needs 1 (\): North passes to (6,1) + reflects West to (3,3)
      { x: 3, z: 5, type: 'mirror', rot: 1 }, // Needs 0 (/): East reflects North to (3,3)
    ],
  },
];

export const laserPrismGame = {
  id: 'laser-prism',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x060914,
      cameraPos: [0, 14.5, 11.5],
      fov: 45,
      fog: false,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let levelState = null;
    let movesCount = 0;
    let solved = false;

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const beamGroup = new THREE.Group();
    scene.add(beamGroup);

    const GRID_SIZE = 7;
    const TILE_STEP = 2.0;
    const toWorld = (gx, gz) => new THREE.Vector3((gx - 3) * TILE_STEP, 0, (gz - 3) * TILE_STEP);

    // Optical Bench Base
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.6, 15.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.3 })
    );
    bench.position.y = -0.35;
    bench.receiveShadow = true;
    scene.add(bench);

    const gridLines = new THREE.GridHelper(14, 7, 0x334155, 0x1e293b);
    gridLines.position.y = 0.01;
    scene.add(gridLines);

    const clickableMeshes = [];

    function orientMirrorMesh(group, rot) {
      // rot=0 ('/' from (-x,+z) to (+x,-z)) => angle +45 deg around Y when box width is along X
      // Wait: BoxGeometry(1.45, 1.1, 0.14) initially spans X from -0.72 to +0.72.
      // Rotating around Y by +Math.PI/4 sends (+1, 0, 0) -> (+0.707, 0, -0.707) and (-1, 0, 0) -> (-0.707, 0, +0.707)!
      // That EXACTLY spans (-x, +z) to (+x, -z) ('/')!
      // And rot=1 ('\') rotates by -Math.PI/4, sending (-1,0,0)->(-0.707,0,-0.707) and (+1,0,0)->(+0.707,0,+0.707)!
      group.userData.targetRotY = rot === 0 ? Math.PI / 4 : -Math.PI / 4;
    }

    function traceLasers() {
      while (beamGroup.children.length) {
        const c = beamGroup.children[0];
        beamGroup.remove(c);
        c.geometry.dispose();
        c.material.dispose();
      }

      const targetHits = new Map();
      levelState.targets.forEach((_, idx) => targetHits.set(idx, 0));

      const queue = levelState.emitters.map((e) => ({
        x: e.x,
        z: e.z,
        dir: e.dir,
        color: e.color,
        depth: 0,
      }));
      const visited = new Set();

      const addBeamSegment = (x1, z1, x2, z2, colorMask) => {
        const p1 = toWorld(x1, z1);
        const p2 = toWorld(x2, z2);
        p1.y = 0.65;
        p2.y = 0.65;
        const dist = p1.distanceTo(p2);
        if (dist < 0.01) return;
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, dist, 10),
          new THREE.MeshBasicMaterial({ color: COLOR_HEX[colorMask] || 0xffffff })
        );
        cyl.position.copy(mid);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        beamGroup.add(cyl);

        // Outer soft glow tube
        const glow = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, dist, 10),
          new THREE.MeshBasicMaterial({
            color: COLOR_HEX[colorMask] || 0xffffff,
            transparent: true,
            opacity: 0.24,
          })
        );
        glow.position.copy(mid);
        glow.quaternion.copy(cyl.quaternion);
        beamGroup.add(glow);
      };

      while (queue.length > 0) {
        const ray = queue.shift();
        if (ray.depth > 28) continue;
        const key = `${ray.x},${ray.z},${ray.dir},${ray.color}`;
        if (visited.has(key)) continue;
        visited.add(key);

        let cx = ray.x;
        let cz = ray.z;

        while (true) {
          const nx = cx + DX[ray.dir];
          const nz = cz + DZ[ray.dir];

          if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) {
            addBeamSegment(ray.x, ray.z, cx + DX[ray.dir] * 0.45, cz + DZ[ray.dir] * 0.45, ray.color);
            break;
          }

          // Check Wall
          if (levelState.walls.some((w) => w.x === nx && w.z === nz)) {
            addBeamSegment(ray.x, ray.z, nx - DX[ray.dir] * 0.35, nz - DZ[ray.dir] * 0.35, ray.color);
            break;
          }

          // Check Emitter block
          if (levelState.emitters.some((e) => e.x === nx && e.z === nz)) {
            addBeamSegment(ray.x, ray.z, nx - DX[ray.dir] * 0.35, nz - DZ[ray.dir] * 0.35, ray.color);
            break;
          }

          // Check Target Crystal
          const tIdx = levelState.targets.findIndex((t) => t.x === nx && t.z === nz);
          if (tIdx !== -1) {
            addBeamSegment(ray.x, ray.z, nx, nz, ray.color);
            targetHits.set(tIdx, targetHits.get(tIdx) | ray.color);
            break;
          }

          // Check Mirror or Splitter
          const piece = levelState.pieces.find((p) => p.x === nx && p.z === nz);
          if (piece) {
            addBeamSegment(ray.x, ray.z, nx, nz, ray.color);
            const reflectedDir = piece.rot === 0 ? ray.dir ^ 3 : ray.dir ^ 1;
            queue.push({ x: nx, z: nz, dir: reflectedDir, color: ray.color, depth: ray.depth + 1 });
            if (piece.type === 'splitter') {
              queue.push({ x: nx, z: nz, dir: ray.dir, color: ray.color, depth: ray.depth + 1 });
            }
            break;
          }

          cx = nx;
          cz = nz;
        }
      }

      // Update Crystal Visuals & Check Win
      let allMatched = true;
      levelState.targets.forEach((t, idx) => {
        const received = targetHits.get(idx) || 0;
        const matched = received === t.color;
        if (!matched) allMatched = false;
        t.mesh.material.emissiveIntensity = matched ? 1.25 : 0.22;
        t.ring.material.color.setHex(matched ? 0x34d399 : COLOR_HEX[t.color]);
        t.received = received;
      });

      updateHudStatus();

      if (allMatched && !solved) {
        solved = true;
        sound.win();
        levelState.targets.forEach((t) => {
          stage.spawnBurst(toWorld(t.x, t.z).setY(1), COLOR_HEX[t.color], 26, 9);
        });
        setTimeout(() => {
          api.onWin({
            levelIndex: currentLevelIdx,
            title: 'Optical Circuit Locked!',
            message: `Every crystal receiver is charged with the exact wavelength in ${movesCount} mirror adjustments!`,
            stats: [`Rotations: ${movesCount}`, `Law: θᵢ = θᵣ`],
          });
        }, 450);
      }
    }

    function updateHudStatus() {
      const statusEl = hud.querySelector('#lp-targets-status');
      if (!statusEl || !levelState) return;
      statusEl.innerHTML = levelState.targets
        .map((t, idx) => {
          const ok = t.received === t.color;
          const gotName = COLOR_NAME[t.received] || 'None';
          return `<div class="telemetry-row">
            <span>Crystal #${idx + 1} (${COLOR_NAME[t.color]}):</span>
            <span style="color:${ok ? '#34d399' : '#fbbf24'}">${ok ? '⚡ CHARGED' : gotName}</span>
          </div>`;
        })
        .join('');
      const mvEl = hud.querySelector('#lp-moves');
      if (mvEl) mvEl.textContent = String(movesCount);
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      hud.innerHTML = `
        <div class="hud-panel">
          <h2>🔦 Laser Optics Bench</h2>
          <p class="hud-desc">${lvl.desc}</p>

          <div class="telemetry-box">
            <div id="lp-targets-status"></div>
            <div class="telemetry-row"><span>Mirror Clicks:</span><span id="lp-moves">${movesCount}</span></div>
          </div>

          <div class="hud-desc" style="margin-top:0.5rem;font-size:0.78rem;">
            <strong>Legend:</strong><br/>
            🪞 <strong>Solid Silver Mirror:</strong> Reflects 100% at 90°<br/>
            💎 <strong>Glass Splitter:</strong> Passes 50% + Reflects 50%<br/>
            🌈 <strong>RGB Mixing:</strong> Red + Blue = Magenta, Red + Green = Yellow, R+G+B = White!
          </div>

          <div class="btn-row">
            <button type="button" class="secondary-btn" id="lp-reset-btn">↺ Reset Mirrors</button>
          </div>
        </div>
        <div class="hud-toast">Click any 3D Mirror or Splitter to rotate 90°!</div>
      `;
      hud.querySelector('#lp-reset-btn').addEventListener('click', () => loadLevel(currentLevelIdx));
      updateHudStatus();
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      movesCount = 0;
      solved = false;
      clickableMeshes.length = 0;
      while (boardGroup.children.length) boardGroup.remove(boardGroup.children[0]);

      const raw = LEVELS[idx];
      levelState = {
        emitters: raw.emitters.map((e) => ({ ...e })),
        targets: raw.targets.map((t) => ({ ...t, received: 0 })),
        walls: raw.walls.map((w) => ({ ...w })),
        pieces: raw.pieces.map((p) => ({ ...p })),
      };

      // Tile markers
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gz = 0; gz < GRID_SIZE; gz++) {
          const tile = new THREE.Mesh(
            new THREE.BoxGeometry(1.82, 0.08, 1.82),
            new THREE.MeshStandardMaterial({ color: 0x162038, roughness: 0.7 })
          );
          tile.position.copy(toWorld(gx, gz));
          boardGroup.add(tile);
        }
      }

      // Emitters
      levelState.emitters.forEach((e) => {
        const g = new THREE.Group();
        g.position.copy(toWorld(e.x, e.z));
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 1.1, 1.2),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
        );
        body.position.y = 0.6;
        const nozzle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.35, 0.55, 16),
          new THREE.MeshStandardMaterial({
            color: COLOR_HEX[e.color],
            emissive: COLOR_HEX[e.color],
            emissiveIntensity: 0.8,
          })
        );
        nozzle.position.set(DX[e.dir] * 0.65, 0.65, DZ[e.dir] * 0.65);
        nozzle.rotation.z = e.dir === 0 || e.dir === 2 ? Math.PI / 2 : 0;
        nozzle.rotation.x = e.dir === 1 || e.dir === 3 ? Math.PI / 2 : 0;
        g.add(body, nozzle);
        boardGroup.add(g);
      });

      // Walls
      levelState.walls.forEach((w) => {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(1.65, 1.35, 1.65),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
        );
        block.position.copy(toWorld(w.x, w.z)).setY(0.7);
        block.castShadow = true;
        boardGroup.add(block);
      });

      // Target Crystals
      levelState.targets.forEach((t) => {
        const pos = toWorld(t.x, t.z);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.68, 0),
          new THREE.MeshStandardMaterial({
            color: COLOR_HEX[t.color],
            emissive: COLOR_HEX[t.color],
            emissiveIntensity: 0.25,
            roughness: 0.15,
            metalness: 0.3,
          })
        );
        crystal.position.copy(pos).setY(0.85);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.82, 0.08, 12, 32),
          new THREE.MeshBasicMaterial({ color: COLOR_HEX[t.color] })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(pos).setY(0.12);

        boardGroup.add(crystal, ring);
        t.mesh = crystal;
        t.ring = ring;
      });

      // Rotatable Mirrors & Beam Splitters
      levelState.pieces.forEach((p) => {
        const g = new THREE.Group();
        g.position.copy(toWorld(p.x, p.z));

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.78, 0.22, 24),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.35 })
        );
        pedestal.position.y = 0.12;

        const isSplitter = p.type === 'splitter';
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1.05, 0.14),
          new THREE.MeshStandardMaterial({
            color: isSplitter ? 0x7dd3fc : 0xf8fafc,
            metalness: isSplitter ? 0.2 : 0.9,
            roughness: isSplitter ? 0.08 : 0.12,
            transparent: isSplitter,
            opacity: isSplitter ? 0.58 : 1.0,
          })
        );
        blade.position.y = 0.72;

        // Invisible larger hit box for effortless clicking
        const hitBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 1.6, 1.75),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = 0.8;
        hitBox.userData.piece = p;
        hitBox.userData.pivotGroup = g;
        clickableMeshes.push(hitBox);

        g.add(pedestal, blade, hitBox);
        orientMirrorMesh(g, p.rot);
        g.rotation.y = g.userData.targetRotY;
        boardGroup.add(g);
        p.group = g;
      });

      renderHud();
      traceLasers();
      camera.position.set(0, 15.5, 11.5);
      controls.target.set(0, 0, 0.5);
    }

    // Raycast click to rotate mirrors
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e) => {
      if (solved) return;
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 7) return;
      const rect = stage.renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const piece = hits[0].object.userData.piece;
        piece.rot = piece.rot === 0 ? 1 : 0;
        movesCount++;
        sound.laser();
        orientMirrorMesh(piece.group, piece.rot);
        traceLasers();
      }
    };

    stage.renderer.domElement.addEventListener('pointerdown', onPointerDown);
    stage.renderer.domElement.addEventListener('pointerup', onPointerUp);

    stage.onTick((dt, elapsed) => {
      if (!levelState) return;
      levelState.pieces.forEach((p) => {
        if (p.group) {
          p.group.rotation.y += (p.group.userData.targetRotY - p.group.rotation.y) * Math.min(1, dt * 16);
        }
      });
      levelState.targets.forEach((t) => {
        if (t.mesh) {
          t.mesh.rotation.y = elapsed * 1.4;
          t.mesh.position.y = 0.85 + Math.sin(elapsed * 2.5) * 0.08;
        }
      });
    });

    loadLevel(currentLevelIdx);

    return {
      setLevel(idx) {
        loadLevel(idx);
      },
      dispose() {
        stage.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        stage.renderer.domElement.removeEventListener('pointerup', onPointerUp);
        hud.remove();
        stage.dispose();
      },
    };
  },
};
