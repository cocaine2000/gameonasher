import { createStage } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

// Directions: 0 = North (-Z), 1 = East (+X), 2 = South (+Z), 3 = West (-X)
const DX = [0, 1, 0, -1];
const DZ = [-1, 0, 1, 0];

const LEVELS = [
  {
    name: '1. First Mars Drive',
    desc: 'Program Rover-7 to collect both glowing Core Samples! Pro tip: Put [FWD, FWD, FWD] in Macro M1 to save memory!',
    start: { x: 1, z: 4, dir: 0 },
    crystals: [
      [1, 1],
      [4, 1],
    ],
    rocks: [
      [2, 3],
      [3, 3],
    ],
    pits: [],
    maxMain: 8,
  },
  {
    name: '2. Crater Thruster Jump',
    desc: 'Use 🚀 JUMP to boost 2 tiles right over dark Martian craters! Collect both samples along the ridge.',
    start: { x: 0, z: 3, dir: 1 },
    crystals: [
      [3, 3],
      [5, 3],
    ],
    rocks: [
      [3, 2],
      [3, 4],
    ],
    pits: [
      [2, 3],
      [4, 3],
    ],
    maxMain: 6,
  },
  {
    name: '3. Zig-Zag Canyon Loop',
    desc: 'Build a reusable zig-zag step pattern inside ⚡ Macro M1, then call M1 three times from Main!',
    start: { x: 0, z: 5, dir: 0 },
    crystals: [
      [1, 4],
      [2, 3],
      [3, 2],
    ],
    rocks: [
      [0, 3],
      [1, 2],
      [2, 1],
    ],
    pits: [],
    maxMain: 4,
  },
  {
    name: '4. Laser Gate Override',
    desc: 'Roll over the Cyan Switch Plate at (1, 1) to disable the Red Security Laser blocking the final sample!',
    start: { x: 1, z: 4, dir: 0 },
    switchTile: [1, 1],
    laserGate: [3, 1],
    crystals: [[4, 1]],
    rocks: [
      [2, 2],
      [3, 2],
      [4, 2],
    ],
    pits: [[1, 3]],
    maxMain: 8,
  },
];

const CMD_META = {
  FWD: { label: '⬆️ Move', short: '⬆️' },
  LEFT: { label: '↩️ Left', short: '↩️' },
  RIGHT: { label: '↪️ Right', short: '↪️' },
  JUMP: { label: '🚀 Jump 2', short: '🚀' },
  M1: { label: '⚡ Call M1', short: 'M1' },
};

export const roverBotGame = {
  id: 'rover-bot',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x1c0d0a,
      cameraPos: [0, 13.5, 13.5],
      fov: 45,
      fog: true,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let mainQueue = [];
    let macroQueue = [];
    let activeTargetQueue = 'main'; // 'main' or 'm1'
    let running = false;
    let runTimer = null;

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const GRID = 6;
    const STEP = 2.1;
    const toWorld = (gx, gz) => new THREE.Vector3((gx - 2.5) * STEP, 0, (gz - 2.5) * STEP);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Build Articulated 3D 6-Wheel Mars Rover
    const roverGroup = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.5, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.35 })
    );
    chassis.position.y = 0.55;
    chassis.castShadow = true;

    const solarPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.08, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.7, roughness: 0.2 })
    );
    solarPanel.position.set(0, 0.84, 0.1);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
    );
    mast.position.set(0, 1.05, -0.42);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.28, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3 })
    );
    head.position.set(0, 1.38, -0.45);

    const eye = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, 1.38, -0.63);

    roverGroup.add(chassis, solarPanel, mast, head, eye);

    const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.22, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    [-0.65, 0.65].forEach((wx) => {
      [-0.52, 0, 0.52].forEach((wz) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.26, wz);
        roverGroup.add(w);
      });
    });
    scene.add(roverGroup);

    let roverAnim = {
      pos: new THREE.Vector3(),
      targetPos: new THREE.Vector3(),
      rotY: 0,
      targetRotY: 0,
      jumpArc: 0,
    };

    let crystalMeshes = [];
    let gateMesh = null;
    let gateOpen = false;

    function dirToRotY(dir) {
      // dir 0 = North (-Z), rover front is -Z => rotY = 0
      // dir 1 = East (+X) => rotY = -Math.PI / 2
      // dir 2 = South (+Z) => rotY = -Math.PI
      // dir 3 = West (-X) => rotY = -Math.PI * 1.5
      return -dir * (Math.PI / 2);
    }

    function resetRoverToStart() {
      clearTimeout(runTimer);
      running = false;
      const lvl = LEVELS[currentLevelIdx];
      gateOpen = false;
      if (gateMesh) gateMesh.visible = true;

      crystalMeshes.forEach((c) => {
        c.collected = false;
        c.mesh.visible = true;
      });

      const p = toWorld(lvl.start.x, lvl.start.z);
      roverAnim.pos.copy(p);
      roverAnim.targetPos.copy(p);
      roverAnim.rotY = dirToRotY(lvl.start.dir);
      roverAnim.targetRotY = roverAnim.rotY;
      roverAnim.jumpArc = 0;
      roverGroup.position.copy(p);
      roverGroup.rotation.y = roverAnim.rotY;
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      hud.innerHTML = `
        <div class="hud-panel" style="width:min(355px, 92dvw)">
          <h2>🤖 Rover OS Algorithm Builder</h2>
          <p class="hud-desc">${lvl.desc}</p>

          <div class="chip-grid" role="group" aria-label="Select program slot">
            <button type="button" class="chip-btn ${activeTargetQueue === 'main' ? 'active' : ''}" id="rb-sel-main">
              📋 Main (${mainQueue.length}/${lvl.maxMain})
            </button>
            <button type="button" class="chip-btn ${activeTargetQueue === 'm1' ? 'active' : ''}" id="rb-sel-m1">
              ⚡ Macro M1 (${macroQueue.length}/4)
            </button>
          </div>

          <div class="chip-grid" role="group" aria-label="Add rover commands">
            ${Object.entries(CMD_META)
              .map(([cmd, m]) => `<button type="button" class="chip-btn" data-addcmd="${cmd}">${m.label}</button>`)
              .join('')}
          </div>

          <div class="telemetry-box">
            <div style="margin-bottom:0.35rem;color:#94a3b8;font-weight:700;">MAIN QUEUE (click step to remove):</div>
            <div id="rb-main-slots" style="display:flex;flex-wrap:wrap;gap:0.3rem;min-height:1.8rem;">
              ${
                mainQueue.length
                  ? mainQueue
                      .map(
                        (c, i) =>
                          `<button type="button" class="lvl-btn active" data-rm-main="${i}" title="Remove step">${CMD_META[c].short}</button>`
                      )
                      .join('')
                  : '<span style="color:#64748b">Empty — click commands above!</span>'
              }
            </div>
            <div style="margin:0.55rem 0 0.3rem;color:#fbbf24;font-weight:700;">⚡ MACRO M1 SUBROUTINE:</div>
            <div id="rb-m1-slots" style="display:flex;flex-wrap:wrap;gap:0.3rem;min-height:1.8rem;">
              ${
                macroQueue.length
                  ? macroQueue
                      .map(
                        (c, i) =>
                          `<button type="button" class="lvl-btn" style="border-color:#fbbf24;color:#fbbf24" data-rm-m1="${i}">${CMD_META[c].short}</button>`
                      )
                      .join('')
                  : '<span style="color:#64748b">Optional reusable function</span>'
              }
            </div>
          </div>

          <div class="btn-row">
            <button type="button" class="primary-btn" id="rb-run-btn">${running ? '⏳ Running...' : '▶️ Run Program'}</button>
            <button type="button" class="secondary-btn" id="rb-reset-btn">↺ Reset</button>
            <button type="button" class="secondary-btn" id="rb-clear-btn">🗑️ Clear</button>
          </div>
        </div>
        <div class="hud-toast">Tip: Use Macro M1 to compress repeating steps!</div>
      `;

      hud.querySelector('#rb-sel-main').addEventListener('click', () => {
        activeTargetQueue = 'main';
        sound.click();
        renderHud();
      });
      hud.querySelector('#rb-sel-m1').addEventListener('click', () => {
        activeTargetQueue = 'm1';
        sound.click();
        renderHud();
      });

      hud.querySelectorAll('[data-addcmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (running) return;
          const cmd = btn.dataset.addcmd;
          if (activeTargetQueue === 'main') {
            if (mainQueue.length < lvl.maxMain) {
              mainQueue.push(cmd);
              sound.pop(540);
            }
          } else {
            if (cmd === 'M1') return; // Prevent infinite self-recursion
            if (macroQueue.length < 4) {
              macroQueue.push(cmd);
              sound.pop(620);
            }
          }
          renderHud();
        });
      });

      hud.querySelectorAll('[data-rm-main]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (running) return;
          mainQueue.splice(Number(btn.dataset.rmMain), 1);
          sound.click();
          renderHud();
        });
      });

      hud.querySelectorAll('[data-rm-m1]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (running) return;
          macroQueue.splice(Number(btn.dataset.rmM1), 1);
          sound.click();
          renderHud();
        });
      });

      hud.querySelector('#rb-run-btn').addEventListener('click', executeProgram);
      hud.querySelector('#rb-reset-btn').addEventListener('click', () => {
        resetRoverToStart();
        renderHud();
      });
      hud.querySelector('#rb-clear-btn').addEventListener('click', () => {
        mainQueue = [];
        macroQueue = [];
        resetRoverToStart();
        renderHud();
      });
    }

    function executeProgram() {
      if (running || mainQueue.length === 0) return;
      resetRoverToStart();
      running = true;
      renderHud();

      // Expand M1 macro calls
      const flat = [];
      for (const c of mainQueue) {
        if (c === 'M1') {
          flat.push(...macroQueue);
        } else {
          flat.push(c);
        }
      }

      const lvl = LEVELS[currentLevelIdx];
      let rx = lvl.start.x;
      let rz = lvl.start.z;
      let rdir = lvl.start.dir;
      let stepIdx = 0;

      const isBlocked = (tx, tz) => {
        if (tx < 0 || tx >= GRID || tz < 0 || tz >= GRID) return 'edge';
        if (lvl.rocks.some(([x, z]) => x === tx && z === tz)) return 'rock';
        if (!gateOpen && lvl.laserGate && lvl.laserGate[0] === tx && lvl.laserGate[1] === tz) return 'laser';
        return null;
      };

      const isPit = (tx, tz) => lvl.pits.some(([x, z]) => x === tx && z === tz);

      const stepNext = () => {
        if (!running) return;
        if (stepIdx >= flat.length) {
          running = false;
          renderHud();
          return;
        }

        const cmd = flat[stepIdx++];
        if (cmd === 'LEFT') {
          rdir = (rdir + 3) % 4;
          roverAnim.targetRotY += Math.PI / 2;
          sound.click();
        } else if (cmd === 'RIGHT') {
          rdir = (rdir + 1) % 4;
          roverAnim.targetRotY -= Math.PI / 2;
          sound.click();
        } else if (cmd === 'FWD' || cmd === 'JUMP') {
          const dist = cmd === 'JUMP' ? 2 : 1;
          const nx = rx + DX[rdir] * dist;
          const nz = rz + DZ[rdir] * dist;
          const blockReason = isBlocked(nx, nz);

          if (blockReason) {
            sound.boom(0.7);
            stage.spawnBurst(roverGroup.position.clone().setY(0.8), 0xf43f5e, 18, 6);
            running = false;
            setTimeout(() => {
              resetRoverToStart();
              renderHud();
            }, 650);
            return;
          }

          rx = nx;
          rz = nz;
          roverAnim.targetPos.copy(toWorld(rx, rz));
          if (cmd === 'JUMP') {
            roverAnim.jumpArc = 1.0;
            sound.launch();
          } else {
            sound.pop(360);
          }

          if (isPit(rx, rz)) {
            setTimeout(() => {
              sound.boom(0.8);
              roverAnim.targetPos.y = -2.5;
              setTimeout(() => {
                resetRoverToStart();
                renderHud();
              }, 600);
            }, 280);
            running = false;
            return;
          }

          // Switch check
          if (lvl.switchTile && lvl.switchTile[0] === rx && lvl.switchTile[1] === rz && !gateOpen) {
            gateOpen = true;
            if (gateMesh) gateMesh.visible = false;
            sound.laser();
            stage.spawnBurst(toWorld(rx, rz).setY(0.6), 0x22d3ee, 20, 7);
          }

          // Crystal check
          crystalMeshes.forEach((c) => {
            if (!c.collected && c.x === rx && c.z === rz) {
              c.collected = true;
              c.mesh.visible = false;
              sound.pop(880);
              stage.spawnBurst(toWorld(rx, rz).setY(0.8), 0x34d399, 22, 8);
            }
          });
        }

        if (crystalMeshes.every((c) => c.collected)) {
          running = false;
          setTimeout(() => {
            sound.win();
            const totalBlocks = mainQueue.length + macroQueue.length;
            api.onWin({
              levelIndex: currentLevelIdx,
              title: 'Mars Mission Complete!',
              message: `Rover-7 collected every Martian Core Sample using ${totalBlocks} code blocks!`,
              stats: [`Code Blocks: ${totalBlocks}`, `Steps Executed: ${stepIdx}`],
            });
          }, 480);
          return;
        }

        runTimer = setTimeout(stepNext, 520);
      };

      stepNext();
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      mainQueue = [];
      macroQueue = [];
      activeTargetQueue = 'main';
      crystalMeshes = [];
      gateMesh = null;
      while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);

      const lvl = LEVELS[idx];

      // Build Martian Terrain Grid
      for (let gx = 0; gx < GRID; gx++) {
        for (let gz = 0; gz < GRID; gz++) {
          const pit = lvl.pits.some(([px, pz]) => px === gx && pz === gz);
          const pos = toWorld(gx, gz);
          if (pit) {
            const rim = new THREE.Mesh(
              new THREE.RingGeometry(0.55, 0.95, 16),
              new THREE.MeshStandardMaterial({ color: 0x451a03, side: THREE.DoubleSide })
            );
            rim.rotation.x = -Math.PI / 2;
            rim.position.copy(pos).setY(-0.25);
            worldGroup.add(rim);
          } else {
            const tile = new THREE.Mesh(
              new THREE.BoxGeometry(1.96, 0.55, 1.96),
              new THREE.MeshStandardMaterial({
                color: (gx + gz) % 2 === 0 ? 0x9a3412 : 0x7c2d12,
                roughness: 0.85,
              })
            );
            tile.position.copy(pos).setY(-0.28);
            tile.receiveShadow = true;
            worldGroup.add(tile);
          }
        }
      }

      // Rocks
      lvl.rocks.forEach(([x, z]) => {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.75, 0),
          new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9, flatShading: true })
        );
        rock.position.copy(toWorld(x, z)).setY(0.55);
        rock.castShadow = true;
        worldGroup.add(rock);
      });

      // Switch & Laser Gate
      if (lvl.switchTile) {
        const sw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.75, 0.14, 24),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.7 })
        );
        sw.position.copy(toWorld(lvl.switchTile[0], lvl.switchTile[1])).setY(0.08);
        worldGroup.add(sw);
      }

      if (lvl.laserGate) {
        const gGroup = new THREE.Group();
        gGroup.position.copy(toWorld(lvl.laserGate[0], lvl.laserGate[1]));
        const bar1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 1.8, 10),
          new THREE.MeshBasicMaterial({ color: 0xff2255 })
        );
        bar1.rotation.z = Math.PI / 2;
        bar1.position.y = 0.55;
        const bar2 = bar1.clone();
        bar2.position.y = 1.05;
        gGroup.add(bar1, bar2);
        worldGroup.add(gGroup);
        gateMesh = gGroup;
      }

      // Sample Crystals
      lvl.crystals.forEach(([x, z]) => {
        const mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshStandardMaterial({
            color: 0x34d399,
            emissive: 0x10b981,
            emissiveIntensity: 0.85,
            roughness: 0.2,
          })
        );
        mesh.position.copy(toWorld(x, z)).setY(0.8);
        worldGroup.add(mesh);
        crystalMeshes.push({ x, z, mesh, collected: false });
      });

      resetRoverToStart();
      renderHud();
      camera.position.set(0, 14, 13.5);
      controls.target.set(0, 0, 0);
    }

    stage.onTick((dt, elapsed) => {
      roverAnim.pos.lerp(roverAnim.targetPos, Math.min(1, dt * 9));
      roverAnim.rotY += (roverAnim.targetRotY - roverAnim.rotY) * Math.min(1, dt * 10);
      if (roverAnim.jumpArc > 0.01) {
        roverAnim.jumpArc = Math.max(0, roverAnim.jumpArc - dt * 2.4);
      }
      const arcHeight = Math.sin(roverAnim.jumpArc * Math.PI) * 1.65;
      roverGroup.position.set(roverAnim.pos.x, roverAnim.pos.y + arcHeight, roverAnim.pos.z);
      roverGroup.rotation.y = roverAnim.rotY;

      crystalMeshes.forEach((c) => {
        if (!c.collected) {
          c.mesh.rotation.y = elapsed * 2;
          c.mesh.position.y = 0.8 + Math.sin(elapsed * 3) * 0.1;
        }
      });
    });

    loadLevel(currentLevelIdx);

    return {
      setLevel(idx) {
        loadLevel(idx);
      },
      dispose() {
        clearTimeout(runTimer);
        hud.remove();
        stage.dispose();
      },
    };
  },
};
