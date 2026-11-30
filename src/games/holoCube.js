import { createStage } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

const LEVELS = [
  {
    name: '1. Corner Triad',
    desc: 'Stack 3D holo-cubes so their green shadows match ALL THREE glowing wall blueprints (Top, Front & Side)!',
    par: 4,
    voxels: [
      [0, 0, 0],
      [1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
    ],
  },
  {
    name: '2. Cyber Archway',
    desc: 'Build a 3D archway! Watch all three orthographic projection walls turn solid emerald green.',
    par: 7,
    voxels: [
      [0, 0, 1],
      [0, 1, 1],
      [0, 2, 1],
      [1, 2, 1],
      [2, 2, 1],
      [2, 1, 1],
      [2, 0, 1],
    ],
  },
  {
    name: '3. 3D Periscope',
    desc: 'This shape twists across X, Y, and Z! Rotate the 3D camera to cross-check Front, Side, and Floor views.',
    par: 6,
    voxels: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 2, 1],
      [2, 2, 1],
    ],
  },
  {
    name: '4. Illusion Diagonal',
    desc: 'Brain Teaser! Every blueprint shows a 3-tile diagonal + center spire. How few cubes do you actually need?',
    par: 5,
    voxels: [
      [0, 0, 0],
      [1, 0, 1],
      [2, 0, 2],
      [1, 1, 1],
      [1, 2, 1],
    ],
  },
];

export const holoCubeGame = {
  id: 'holo-cube',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x070b18,
      cameraPos: [8.5, 8.2, 9.2],
      fov: 44,
      fog: false,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let toolMode = 'add'; // 'add' or 'remove'
    let solved = false;
    const occupied = new Set(); // "x,y,z"

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const N = 3;
    const CELL = 1.35;
    const toWorld = (x, y, z) =>
      new THREE.Vector3((x - 1) * CELL, y * CELL + CELL * 0.5, (z - 1) * CELL);

    const voxelGroup = new THREE.Group();
    scene.add(voxelGroup);

    const wallGroup = new THREE.Group();
    scene.add(wallGroup);

    const floorClickTargets = [];
    const voxelMeshes = new Map();

    // Target Blueprint Projections (boolean 3x3)
    let targetXY = []; // Front wall (x, y)
    let targetZY = []; // Side wall (z, y)
    let targetXZ = []; // Floor (x, z)

    let wallTilesXY = [];
    let wallTilesZY = [];
    let wallTilesXZ = [];

    function computeProjections(voxelList) {
      const xy = Array.from({ length: N }, () => Array(N).fill(false));
      const zy = Array.from({ length: N }, () => Array(N).fill(false));
      const xz = Array.from({ length: N }, () => Array(N).fill(false));
      for (const [x, y, z] of voxelList) {
        xy[x][y] = true;
        zy[z][y] = true;
        xz[x][z] = true;
      }
      return { xy, zy, xz };
    }

    function buildBlueprintWalls() {
      while (wallGroup.children.length) wallGroup.remove(wallGroup.children[0]);
      floorClickTargets.length = 0;
      wallTilesXY = Array.from({ length: N }, () => Array(N));
      wallTilesZY = Array.from({ length: N }, () => Array(N));
      wallTilesXZ = Array.from({ length: N }, () => Array(N));

      const makeCell = (required) => {
        const g = new THREE.Group();
        const plate = new THREE.Mesh(
          new THREE.PlaneGeometry(CELL * 0.88, CELL * 0.88),
          new THREE.MeshBasicMaterial({
            color: required ? 0x1e3a8a : 0x0f172a,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: required ? 0.72 : 0.45,
          })
        );
        g.add(plate);
        if (required) {
          const border = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.PlaneGeometry(CELL * 0.9, CELL * 0.9)),
            new THREE.LineBasicMaterial({ color: 0x38bdf8 })
          );
          g.add(border);
        }
        g.userData.plate = plate;
        g.userData.required = required;
        return g;
      };

      // 1. Floor (XZ) at y = 0.01 (also clickable to place y=0 cubes!)
      for (let x = 0; x < N; x++) {
        for (let z = 0; z < N; z++) {
          const cell = makeCell(targetXZ[x][z]);
          cell.rotation.x = -Math.PI / 2;
          cell.position.set((x - 1) * CELL, 0.01, (z - 1) * CELL);
          cell.userData.plate.userData.gridFloor = { x, z };
          floorClickTargets.push(cell.userData.plate);
          wallGroup.add(cell);
          wallTilesXZ[x][z] = cell;
        }
      }

      // 2. Back-Left Wall: FRONT (XY) at z = -3.2
      for (let x = 0; x < N; x++) {
        for (let y = 0; y < N; y++) {
          const cell = makeCell(targetXY[x][y]);
          cell.position.set((x - 1) * CELL, y * CELL + CELL * 0.5, -3.2);
          wallGroup.add(cell);
          wallTilesXY[x][y] = cell;
        }
      }

      // 3. Back-Right Wall: SIDE (ZY) at x = -3.2
      for (let z = 0; z < N; z++) {
        for (let y = 0; y < N; y++) {
          const cell = makeCell(targetZY[z][y]);
          cell.rotation.y = Math.PI / 2;
          cell.position.set(-3.2, y * CELL + CELL * 0.5, (z - 1) * CELL);
          wallGroup.add(cell);
          wallTilesZY[z][y] = cell;
        }
      }

      // Subtle wireframe bounding cage for 3x3x3 build zone
      const cage = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(N * CELL, N * CELL, N * CELL)),
        new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45 })
      );
      cage.position.set(0, (N * CELL) / 2, 0);
      wallGroup.add(cage);
    }

    function addVoxel(x, y, z) {
      if (x < 0 || x >= N || y < 0 || y >= N || z < 0 || z >= N) return;
      const key = `${x},${y},${z}`;
      if (occupied.has(key)) return;
      occupied.add(key);

      const group = new THREE.Group();
      group.position.copy(toWorld(x, y, z));

      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(CELL * 0.92, CELL * 0.92, CELL * 0.92),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          roughness: 0.2,
          metalness: 0.35,
          transparent: true,
          opacity: 0.92,
        })
      );
      cube.castShadow = true;
      cube.userData.coords = { x, y, z };

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(CELL * 0.93, CELL * 0.93, CELL * 0.93)),
        new THREE.LineBasicMaterial({ color: 0xe0f2fe })
      );
      group.add(cube, edges);
      voxelGroup.add(group);
      voxelMeshes.set(key, { group, cube });
      sound.pop(480 + y * 90);
      evaluateProjections();
    }

    function removeVoxel(x, y, z) {
      const key = `${x},${y},${z}`;
      const item = voxelMeshes.get(key);
      if (!item) return;
      occupied.delete(key);
      voxelGroup.remove(item.group);
      item.cube.geometry.dispose();
      item.cube.material.dispose();
      voxelMeshes.delete(key);
      sound.click();
      evaluateProjections();
    }

    function evaluateProjections() {
      const currentList = Array.from(occupied).map((s) => s.split(',').map(Number));
      const cur = computeProjections(currentList);

      let matches = 0;
      let totalRequired = 0;
      let errors = 0;

      const updateWall = (tiles, targetArr, curArr) => {
        for (let a = 0; a < N; a++) {
          for (let b = 0; b < N; b++) {
            const req = targetArr[a][b];
            const has = curArr[a][b];
            const plate = tiles[a][b].userData.plate;
            if (req) totalRequired++;
            if (req && has) {
              matches++;
              plate.material.color.setHex(0x10b981); // Bright Emerald Match!
              plate.material.opacity = 0.92;
            } else if (!req && has) {
              errors++;
              plate.material.color.setHex(0xf43f5e); // Red Shadow Error!
              plate.material.opacity = 0.88;
            } else if (req && !has) {
              plate.material.color.setHex(0x1d4ed8); // Blueprint Waiting
              plate.material.opacity = 0.65;
            } else {
              plate.material.color.setHex(0x0f172a);
              plate.material.opacity = 0.4;
            }
          }
        }
      };

      updateWall(wallTilesXY, targetXY, cur.xy);
      updateWall(wallTilesZY, targetZY, cur.zy);
      updateWall(wallTilesXZ, targetXZ, cur.xz);

      const pct = totalRequired ? Math.round((matches / totalRequired) * 100) : 0;
      const pctEl = hud.querySelector('#hc-match');
      const cntEl = hud.querySelector('#hc-count');
      const errEl = hud.querySelector('#hc-err');
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (cntEl) cntEl.textContent = `${occupied.size} (Par: ${LEVELS[currentLevelIdx].par})`;
      if (errEl) {
        errEl.textContent = errors === 0 ? '0 (Clean!)' : `${errors} misplaced`;
        errEl.style.color = errors === 0 ? '#34d399' : '#fb7185';
      }

      if (matches === totalRequired && errors === 0 && totalRequired > 0 && !solved) {
        solved = true;
        sound.win();
        stage.spawnBurst(new THREE.Vector3(0, 2, 0), 0x38bdf8, 34, 10);
        const par = LEVELS[currentLevelIdx].par;
        const used = occupied.size;
        setTimeout(() => {
          api.onWin({
            levelIndex: currentLevelIdx,
            title: '3D Blueprint Matched!',
            message:
              used <= par
                ? `Optimal CAD Engineering! You matched all 3 orthographic walls using just ${used} cubes!`
                : `All 3 orthographic wall shadows matched! Try solving it in ${par} cubes for optimal efficiency.`,
            stats: [`Cubes Used: ${used}`, `Target Par: ${par}`],
          });
        }, 450);
      }
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      hud.innerHTML = `
        <div class="hud-panel">
          <h2>🧊 Holo-Cube CAD Lab</h2>
          <p class="hud-desc">${lvl.desc}</p>

          <div class="chip-grid" role="group" aria-label="Build or carve mode">
            <button type="button" class="chip-btn ${toolMode === 'add' ? 'active' : ''}" id="hc-mode-add">➕ Place Cube</button>
            <button type="button" class="chip-btn ${toolMode === 'remove' ? 'active' : ''}" id="hc-mode-rm">🔨 Carve / Remove</button>
          </div>

          <div class="telemetry-box">
            <div class="telemetry-row"><span>Blueprint Match:</span><span id="hc-match">0%</span></div>
            <div class="telemetry-row"><span>Cubes Placed:</span><span id="hc-count">0 (Par: ${lvl.par})</span></div>
            <div class="telemetry-row"><span>Shadow Errors:</span><span id="hc-err">0</span></div>
          </div>

          <div class="hud-desc" style="font-size:0.78rem;margin-top:0.45rem;">
            💡 <strong>Controls:</strong> Click floor or cube faces to stack! Right-click (or use Carve mode) to delete a cube.
          </div>

          <div class="btn-row">
            <button type="button" class="secondary-btn" id="hc-clear-btn">🗑️ Clear Grid</button>
          </div>
        </div>
        <div class="hud-toast">Match Front, Side &amp; Floor blueprints with green shadows!</div>
      `;

      hud.querySelector('#hc-mode-add').addEventListener('click', () => {
        toolMode = 'add';
        sound.click();
        renderHud();
        evaluateProjections();
      });
      hud.querySelector('#hc-mode-rm').addEventListener('click', () => {
        toolMode = 'remove';
        sound.click();
        renderHud();
        evaluateProjections();
      });
      hud.querySelector('#hc-clear-btn').addEventListener('click', () => {
        Array.from(occupied).forEach((k) => {
          const [x, y, z] = k.split(',').map(Number);
          removeVoxel(x, y, z);
        });
      });
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      solved = false;
      toolMode = 'add';
      Array.from(voxelMeshes.keys()).forEach((k) => {
        const item = voxelMeshes.get(k);
        voxelGroup.remove(item.group);
        item.cube.geometry.dispose();
        item.cube.material.dispose();
      });
      voxelMeshes.clear();
      occupied.clear();

      const lvl = LEVELS[idx];
      const proj = computeProjections(lvl.voxels);
      targetXY = proj.xy;
      targetZY = proj.zy;
      targetXZ = proj.xz;

      buildBlueprintWalls();
      renderHud();
      evaluateProjections();

      camera.position.set(8.2, 7.8, 8.8);
      controls.target.set(-0.4, 1.6, -0.4);
    }

    // Raycast Click for Voxel Placement / Removal
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const onContextMenu = (e) => e.preventDefault();
    const onPointerDown = (e) => {
      downPt = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e) => {
      if (solved) return;
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 7) return;

      const rect = stage.renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointer, camera);

      const isDelete = e.button === 2 || e.shiftKey || toolMode === 'remove';
      const cubes = Array.from(voxelMeshes.values()).map((v) => v.cube);

      if (isDelete) {
        const hits = raycaster.intersectObjects(cubes, false);
        if (hits.length > 0) {
          const { x, y, z } = hits[0].object.userData.coords;
          removeVoxel(x, y, z);
        }
        return;
      }

      // Check existing cubes first so we can stack onto any face!
      const cubeHits = raycaster.intersectObjects(cubes, false);
      if (cubeHits.length > 0) {
        const hit = cubeHits[0];
        const { x, y, z } = hit.object.userData.coords;
        const n = hit.face.normal;
        addVoxel(Math.round(x + n.x), Math.round(y + n.y), Math.round(z + n.z));
        return;
      }

      // Otherwise check floor blueprint tiles
      const floorHits = raycaster.intersectObjects(floorClickTargets, false);
      if (floorHits.length > 0) {
        const { x, z } = floorHits[0].object.userData.gridFloor;
        addVoxel(x, 0, z);
      }
    };

    const dom = stage.renderer.domElement;
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);

    loadLevel(currentLevelIdx);

    return {
      setLevel(idx) {
        loadLevel(idx);
      },
      dispose() {
        dom.removeEventListener('contextmenu', onContextMenu);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointerup', onPointerUp);
        hud.remove();
        stage.dispose();
      },
    };
  },
};
