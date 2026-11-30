import * as CANNON from 'cannon-es';
import { createStage, wireRangeSliders } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

const PLANETS = {
  earth: { label: '🌍 Earth (9.8 m/s²)', g: 9.81, sky: 0x0b172e, ground: 0x1e3a2f },
  mars: { label: '🔴 Mars (3.7 m/s²)', g: 3.72, sky: 0x24110e, ground: 0x5c2618 },
  moon: { label: '🌕 Moon (1.6 m/s²)', g: 1.62, sky: 0x06080f, ground: 0x334155 },
  jupiter: { label: '🟠 Jupiter (24.8 m/s²)', g: 24.79, sky: 0x261a10, ground: 0x452c1e },
};

const PAYLOADS = {
  boulder: { label: '🪨 Granite', mass: 8, radius: 0.65, color: 0x94a3b8 },
  osmium: { label: '⚙️ Heavy Osmium', mass: 26, radius: 0.58, color: 0x38bdf8 },
  cluster: { label: '✨ Tri-Cluster', mass: 5, radius: 0.45, color: 0xfbbf24 },
  bomb: { label: '💣 Shockwave', mass: 10, radius: 0.65, color: 0xf43f5e },
};

const LEVELS = [
  {
    name: '1. Twin Pillars',
    planet: 'earth',
    desc: 'Knock down the glowing emerald Energy Core perched atop the twin stone pillars!',
    blocks: [
      { pos: [9, 1.5, -1.5], size: [1.1, 3, 1.1], mass: 3, color: 0x64748b },
      { pos: [9, 1.5, 1.5], size: [1.1, 3, 1.1], mass: 3, color: 0x64748b },
      { pos: [9, 3.35, 0], size: [1.3, 0.6, 4.6], mass: 4, color: 0x94a3b8 },
    ],
    cores: [[9, 4.3, 0]],
  },
  {
    name: '2. Martian Bunker',
    planet: 'mars',
    desc: 'Mars has only 38% of Earth’s gravity! Aim carefully or your shot will sail right over the bunker.',
    blocks: [
      { pos: [10, 1.4, 0], size: [1.2, 2.8, 4.2], mass: 8, color: 0xd97706 },
      { pos: [13.5, 1.5, -1.6], size: [1.1, 3.0, 1.1], mass: 4, color: 0x78716c },
      { pos: [13.5, 1.5, 1.6], size: [1.1, 3.0, 1.1], mass: 4, color: 0x78716c },
      { pos: [13.5, 3.4, 0], size: [1.3, 0.7, 4.8], mass: 5, color: 0xa8a29e },
    ],
    cores: [
      [13.5, 1.0, 0],
      [13.5, 4.35, 0],
    ],
  },
  {
    name: '3. Citadel Citadel',
    planet: 'earth',
    desc: 'Two fortified towers! Try Heavy Osmium or Shockwave payloads to topple all 3 Energy Cores.',
    blocks: [
      { pos: [8.5, 1.5, -2.5], size: [1.2, 3, 1.2], mass: 5, color: 0x475569 },
      { pos: [8.5, 1.5, 2.5], size: [1.2, 3, 1.2], mass: 5, color: 0x475569 },
      { pos: [12.5, 2.0, -1.8], size: [1.2, 4, 1.2], mass: 6, color: 0x64748b },
      { pos: [12.5, 2.0, 1.8], size: [1.2, 4, 1.2], mass: 6, color: 0x64748b },
      { pos: [12.5, 4.35, 0], size: [1.5, 0.65, 5.2], mass: 6, color: 0x94a3b8 },
      { pos: [12.5, 5.6, 0], size: [1.2, 1.8, 1.8], mass: 4, color: 0x475569 },
    ],
    cores: [
      [8.5, 3.6, -2.5],
      [8.5, 3.6, 2.5],
      [12.5, 7.1, 0],
    ],
  },
  {
    name: '4. 🏗️ Mega Tower Sandbox',
    planet: 'moon',
    desc: 'Sandbox Mode! Switch between Moon, Mars, Earth & Jupiter gravity and demolish a 24-block skyscraper!',
    isSandbox: true,
  },
];

export const siegeLabGame = {
  id: 'siege-lab',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x0b172e,
      cameraPos: [-6, 11, 22],
      fov: 48,
      fog: true,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let planetKey = 'earth';
    let payloadKey = 'boulder';
    let angleDeg = 32;
    let yawDeg = 0;
    let speedVal = 21;
    let shotsFired = 0;
    let levelWon = false;

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    // Cannon-es Physics World
    const world = new CANNON.World();
    world.allowSleep = true;
    world.broadphase = new CANNON.SAPBroadphase(world);
    const defaultMat = new CANNON.Material('default');
    world.defaultContactMaterial = new CANNON.ContactMaterial(defaultMat, defaultMat, {
      friction: 0.45,
      restitution: 0.25,
    });

    // Ground Visual & Body
    const groundGeo = new THREE.BoxGeometry(64, 1, 36);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1e3a2f, roughness: 0.85 });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.5;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(64, 32, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.02;
    scene.add(gridHelper);

    const groundBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(32, 0.5, 18)) });
    groundBody.position.set(0, -0.5, 0);
    world.addBody(groundBody);

    // 3D Siege Cannon Launcher at [-10, 0, 0]
    const launcherPos = new THREE.Vector3(-10, 1.1, 0);
    const launcherGroup = new THREE.Group();
    launcherGroup.position.set(-10, 0, 0);
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.9, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })
    );
    baseMesh.position.y = 0.45;
    baseMesh.castShadow = true;

    const barrelPivot = new THREE.Group();
    barrelPivot.position.y = 1.05;
    const barrelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 2.8, 20),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 })
    );
    barrelMesh.rotation.z = -Math.PI / 2;
    barrelMesh.position.x = 1.1;
    barrelMesh.castShadow = true;
    barrelPivot.add(barrelMesh);
    launcherGroup.add(baseMesh, barrelPivot);
    scene.add(launcherGroup);

    // Parabolic Arc Preview Line
    const arcPointsCount = 65;
    const arcArr = new Float32Array(arcPointsCount * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcArr, 3));
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.5, gapSize: 0.3 })
    );
    scene.add(arcLine);

    let syncedPairs = [];
    let energyCores = [];

    function clearDynamicObjects() {
      for (const item of syncedPairs) {
        scene.remove(item.mesh);
        item.mesh.geometry.dispose();
        item.mesh.material.dispose();
        world.removeBody(item.body);
      }
      syncedPairs = [];
      energyCores = [];
    }

    function addPhysicsBox(pos, size, mass, color) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(...size),
        new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15 })
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(...pos);
      scene.add(mesh);

      const body = new CANNON.Body({
        mass,
        shape: new CANNON.Box(new CANNON.Vec3(size[0] / 2, size[1] / 2, size[2] / 2)),
        position: new CANNON.Vec3(...pos),
      });
      world.addBody(body);
      syncedPairs.push({ mesh, body });
    }

    function addEnergyCore(pos) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.75,
          roughness: 0.2,
        })
      );
      mesh.castShadow = true;
      mesh.position.set(...pos);
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1.5,
        shape: new CANNON.Sphere(0.6),
        position: new CANNON.Vec3(...pos),
      });
      world.addBody(body);
      const entry = { mesh, body, initialY: pos[1], knocked: false };
      syncedPairs.push(entry);
      energyCores.push(entry);
    }

    function updateBarrelAndArc() {
      const pitch = THREE.MathUtils.degToRad(angleDeg);
      const yaw = THREE.MathUtils.degToRad(yawDeg);
      launcherGroup.rotation.y = yaw;
      barrelPivot.rotation.z = pitch;

      const g = PLANETS[planetKey].g;
      const vx = Math.cos(pitch) * Math.cos(yaw) * speedVal;
      const vy = Math.sin(pitch) * speedVal;
      const vz = -Math.cos(pitch) * Math.sin(yaw) * speedVal;

      const startX = -10 + Math.cos(pitch) * Math.cos(yaw) * 2.3;
      const startY = 1.05 + Math.sin(pitch) * 2.3;
      const startZ = -Math.cos(pitch) * Math.sin(yaw) * 2.3;

      let count = 0;
      for (let i = 0; i < arcPointsCount; i++) {
        const t = i * 0.065;
        const px = startX + vx * t;
        const py = startY + vy * t - 0.5 * g * t * t;
        const pz = startZ + vz * t;
        arcArr[i * 3] = px;
        arcArr[i * 3 + 1] = Math.max(0.05, py);
        arcArr[i * 3 + 2] = pz;
        count++;
        if (py < 0) break;
      }
      arcGeo.setDrawRange(0, count);
      arcGeo.attributes.position.needsUpdate = true;
      arcLine.computeLineDistances();

      // Update range readout
      const flightTime = (vy + Math.sqrt(vy * vy + 2 * g * startY)) / g;
      const horizSpeed = Math.cos(pitch) * speedVal;
      const rangeM = horizSpeed * flightTime;
      const rangeEl = hud.querySelector('#sl-range');
      const keEl = hud.querySelector('#sl-ke');
      if (rangeEl) rangeEl.textContent = `${rangeM.toFixed(1)} m`;
      if (keEl) {
        const ke = 0.5 * PAYLOADS[payloadKey].mass * speedVal * speedVal;
        keEl.textContent = `${(ke / 1000).toFixed(2)} kJ`;
      }
    }

    function firePayload() {
      shotsFired++;
      sound.launch();
      const pitch = THREE.MathUtils.degToRad(angleDeg);
      const yaw = THREE.MathUtils.degToRad(yawDeg);
      const pDef = PAYLOADS[payloadKey];

      const spawnShot = (spreadYaw = 0, spreadPitch = 0) => {
        const p = pitch + spreadPitch;
        const y = yaw + spreadYaw;
        const dir = new THREE.Vector3(Math.cos(p) * Math.cos(y), Math.sin(p), -Math.cos(p) * Math.sin(y));
        const origin = new THREE.Vector3(-10, 1.05, 0).addScaledVector(dir, 2.4);

        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(pDef.radius, 20, 20),
          new THREE.MeshStandardMaterial({
            color: pDef.color,
            metalness: 0.45,
            roughness: 0.3,
            emissive: payloadKey === 'bomb' ? 0xbe123c : 0x000000,
            emissiveIntensity: 0.5,
          })
        );
        mesh.castShadow = true;
        mesh.position.copy(origin);
        scene.add(mesh);

        const body = new CANNON.Body({
          mass: pDef.mass,
          shape: new CANNON.Sphere(pDef.radius),
          position: new CANNON.Vec3(origin.x, origin.y, origin.z),
          velocity: new CANNON.Vec3(dir.x * speedVal, dir.y * speedVal, dir.z * speedVal),
        });

        let exploded = false;
        body.addEventListener('collide', (ev) => {
          const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
          if (impact > 3.5) {
            sound.boom(Math.min(1.2, impact / 18));
          }
          if (payloadKey === 'bomb' && !exploded && impact > 4) {
            exploded = true;
            const bPos = new THREE.Vector3(body.position.x, body.position.y, body.position.z);
            stage.spawnBurst(bPos, 0xf43f5e, 32, 14);
            sound.boom(1.4);
            for (const pair of syncedPairs) {
              if (pair.body === body) continue;
              const delta = new CANNON.Vec3(
                pair.body.position.x - body.position.x,
                pair.body.position.y - body.position.y + 1.2,
                pair.body.position.z - body.position.z
              );
              const dist = Math.max(1.2, delta.length());
              if (dist < 7.5) {
                delta.normalize();
                const impulseMag = (85 / dist) * pair.body.mass * 0.25;
                pair.body.wakeUp();
                pair.body.applyImpulse(delta.scale(impulseMag));
              }
            }
          }
        });

        world.addBody(body);
        syncedPairs.push({ mesh, body });
      };

      if (payloadKey === 'cluster') {
        spawnShot(0, 0);
        spawnShot(0.06, 0.04);
        spawnShot(-0.06, -0.03);
      } else {
        spawnShot(0, 0);
      }

      const shotsEl = hud.querySelector('#sl-shots');
      if (shotsEl) shotsEl.textContent = String(shotsFired);
    }

    function applyPlanetTheme(pKey) {
      planetKey = pKey;
      const p = PLANETS[pKey];
      world.gravity.set(0, -p.g, 0);
      scene.background = new THREE.Color(p.sky);
      if (scene.fog) scene.fog.color.setHex(p.sky);
      groundMat.color.setHex(p.ground);
      updateBarrelAndArc();
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      hud.innerHTML = `
        <div class="hud-panel">
          <h2>🏰 Siege Physics Controls</h2>
          <p class="hud-desc">${lvl.desc}</p>

          <div class="chip-grid" role="group" aria-label="Planet gravity">
            ${Object.entries(PLANETS)
              .map(
                ([k, v]) =>
                  `<button type="button" class="chip-btn ${planetKey === k ? 'active' : ''}" data-planet="${k}">${v.label.split(' (')[0]}</button>`
              )
              .join('')}
          </div>

          <div class="chip-grid" role="group" aria-label="Projectile payload">
            ${Object.entries(PAYLOADS)
              .map(
                ([k, v]) =>
                  `<button type="button" class="chip-btn ${payloadKey === k ? 'active' : ''}" data-payload="${k}">${v.label}</button>`
              )
              .join('')}
          </div>

          <div class="control-group">
            <label class="control-label" for="sl-angle">
              <span>Elevation Angle (θ)</span>
              <span class="control-val" id="sl-angle-val">${angleDeg}°</span>
            </label>
            <input type="range" id="sl-angle" min="5" max="75" step="1" value="${angleDeg}" />
          </div>

          <div class="control-group">
            <label class="control-label" for="sl-yaw">
              <span>Turret Aim (Left/Right)</span>
              <span class="control-val" id="sl-yaw-val">${yawDeg}°</span>
            </label>
            <input type="range" id="sl-yaw" min="-25" max="25" step="1" value="${yawDeg}" />
          </div>

          <div class="control-group">
            <label class="control-label" for="sl-speed">
              <span>Launch Speed (v₀)</span>
              <span class="control-val" id="sl-speed-val">${speedVal} m/s</span>
            </label>
            <input type="range" id="sl-speed" min="10" max="36" step="1" value="${speedVal}" />
          </div>

          <div class="telemetry-box">
            <div class="telemetry-row"><span>Gravity (g):</span><span>${PLANETS[planetKey].g} m/s²</span></div>
            <div class="telemetry-row"><span>Predicted Range:</span><span id="sl-range">-- m</span></div>
            <div class="telemetry-row"><span>Kinetic Energy:</span><span id="sl-ke">-- kJ</span></div>
            <div class="telemetry-row"><span>Shots Fired:</span><span id="sl-shots">${shotsFired}</span></div>
          </div>

          <div class="btn-row">
            <button type="button" class="primary-btn" id="sl-fire-btn">🔥 Fire Cannon!</button>
            <button type="button" class="secondary-btn" id="sl-reset-btn">↺ Rebuild</button>
          </div>
        </div>
        <div class="hud-toast">Knock all green Energy Cores to the ground!</div>
      `;

      wireRangeSliders(hud);
      updateBarrelAndArc();

      hud.querySelectorAll('[data-planet]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.click();
          applyPlanetTheme(btn.dataset.planet);
          renderHud();
        });
      });

      hud.querySelectorAll('[data-payload]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.click();
          payloadKey = btn.dataset.payload;
          renderHud();
        });
      });

      const wireSlider = (id, setter, unit) => {
        const el = hud.querySelector(id);
        const valEl = hud.querySelector(`${id}-val`);
        el.addEventListener('input', () => {
          setter(Number(el.value));
          valEl.textContent = `${el.value}${unit}`;
          updateBarrelAndArc();
        });
      };

      wireSlider('#sl-angle', (v) => (angleDeg = v), '°');
      wireSlider('#sl-yaw', (v) => (yawDeg = v), '°');
      wireSlider('#sl-speed', (v) => (speedVal = v), ' m/s');

      hud.querySelector('#sl-fire-btn').addEventListener('click', firePayload);
      hud.querySelector('#sl-reset-btn').addEventListener('click', () => loadLevel(currentLevelIdx));
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      shotsFired = 0;
      levelWon = false;
      clearDynamicObjects();

      const lvl = LEVELS[idx];
      applyPlanetTheme(lvl.planet);

      if (lvl.isSandbox) {
        // Build 6-story physics tower
        const colors = [0x38bdf8, 0xa855f7, 0xf59e0b, 0xec4899];
        for (let floor = 0; floor < 5; floor++) {
          const yBase = floor * 2.4;
          const col = colors[floor % colors.length];
          addPhysicsBox([11, yBase + 0.9, -1.8], [0.9, 1.8, 0.9], 3, col);
          addPhysicsBox([11, yBase + 0.9, 1.8], [0.9, 1.8, 0.9], 3, col);
          addPhysicsBox([11, yBase + 2.1, 0], [1.3, 0.5, 4.8], 4, 0xe2e8f0);
        }
        addEnergyCore([11, 12.8, 0]);
      } else {
        for (const b of lvl.blocks) {
          addPhysicsBox(b.pos, b.size, b.mass, b.color);
        }
        for (const c of lvl.cores) {
          addEnergyCore(c);
        }
      }

      renderHud();
      camera.position.set(-4, 10, 22);
      controls.target.set(4, 2, 0);
    }

    stage.onTick((dt, elapsed) => {
      world.step(1 / 60, dt, 3);
      for (const pair of syncedPairs) {
        pair.mesh.position.copy(pair.body.position);
        pair.mesh.quaternion.copy(pair.body.quaternion);
      }

      let allKnocked = energyCores.length > 0;
      for (const core of energyCores) {
        core.mesh.rotation.y += dt * 1.5;
        if (!core.knocked && (core.body.position.y < 0.85 || Math.abs(core.body.position.y - core.initialY) > 1.6)) {
          core.knocked = true;
          sound.pop(740);
          stage.spawnBurst(core.mesh.position, 0x34d399, 20, 8);
          core.mesh.material.color.setHex(0xfbbf24);
          core.mesh.material.emissive.setHex(0xd97706);
        }
        if (!core.knocked) allKnocked = false;
      }

      if (allKnocked && !levelWon) {
        levelWon = true;
        setTimeout(() => {
          sound.win();
          api.onWin({
            levelIndex: currentLevelIdx,
            title: 'Fortress Demolished!',
            message: `All Energy Cores toppled in ${shotsFired} shot${shotsFired === 1 ? '' : 's'} under ${PLANETS[planetKey].label.split(' ')[1]} gravity!`,
            stats: [`Shots Used: ${shotsFired}`, `Gravity: ${PLANETS[planetKey].g} m/s²`],
          });
        }, 550);
      }
    });

    loadLevel(currentLevelIdx);

    return {
      setLevel(idx) {
        loadLevel(idx);
      },
      dispose() {
        clearDynamicObjects();
        hud.remove();
        stage.dispose();
      },
    };
  },
};
