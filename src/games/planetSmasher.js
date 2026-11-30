import { createStage, wireRangeSliders } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

const LEVELS = [
  {
    name: '1. Lunar Slingshot',
    mode: 'slingshot',
    desc: 'Curve your probe around the Blue Giant’s gravity well to hit the golden Warp Beacon!',
    start: [-15, 0, 0],
    target: [15, 0, 0],
    targetRadius: 2.1,
    bodies: [{ pos: [0, 0, 0], mass: 380, radius: 2.6, color: 0x3b82f6, emissive: 0x1d4ed8, ring: false }],
    defaults: { yaw: 28, pitch: 0, speed: 16 },
  },
  {
    name: '2. Binary Star Thread',
    mode: 'slingshot',
    desc: 'Thread the needle between twin stars — use their combined pull to curve into the target.',
    start: [-17, 0, 4],
    target: [16, 0, -4],
    targetRadius: 2.0,
    bodies: [
      { pos: [-2, 0, 5.5], mass: 340, radius: 2.2, color: 0xf59e0b, emissive: 0xd97706, ring: false },
      { pos: [3, 0, -5.5], mass: 360, radius: 2.3, color: 0xf43f5e, emissive: 0xbe123c, ring: false },
    ],
    defaults: { yaw: -16, pitch: 8, speed: 17.5 },
  },
  {
    name: '3. Saturnian Hookshot',
    mode: 'slingshot',
    desc: 'Whip tightly behind the ringed gas giant in 3D space (use Pitch + Yaw!) to reach the high beacon.',
    start: [-16, -3, 6],
    target: [14, 5, -6],
    targetRadius: 2.2,
    bodies: [
      { pos: [0, 0, 0], mass: 560, radius: 2.9, color: 0xa855f7, emissive: 0x6b21a8, ring: true },
      { pos: [-7, 2, -4], mass: 170, radius: 1.4, color: 0x38bdf8, emissive: 0x0369a1, ring: false },
    ],
    defaults: { yaw: -22, pitch: 14, speed: 18.5 },
  },
  {
    name: '4. ☄️ Asteroid Impact Lab',
    mode: 'sandbox',
    desc: 'Sandbox Mode! Design an asteroid (size, speed & material) and hurl it at Terra-X to measure crater size & megatons!',
    bodies: [{ pos: [4, 0, 0], mass: 520, radius: 4.4, color: 0x10b981, emissive: 0x047857, ring: false, isTerra: true }],
    start: [-18, 2, 0],
    defaults: { diameter: 350, speed: 22, density: 7800, yaw: 6 },
  },
];

export const planetSmasherGame = {
  id: 'planet-smasher',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x050814,
      cameraPos: [0, 22, 28],
      fov: 48,
      stars: true,
      fog: false,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let probeState = null;
    let craters = [];
    let shockwaves = [];

    // HUD Overlay
    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    // 3D Spacetime Gravity Grid
    const gridSegs = 44;
    const gridGeo = new THREE.PlaneGeometry(48, 36, gridSegs, gridSegs);
    gridGeo.rotateX(-Math.PI / 2);
    const baseGridPos = gridGeo.attributes.position.array.slice();
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x1e3a8a,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const spacetimeGrid = new THREE.Mesh(gridGeo, gridMat);
    spacetimeGrid.position.y = -4.8;
    scene.add(spacetimeGrid);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Predicted 3D Trajectory Line
    const maxPreviewSteps = 220;
    const previewPositions = new Float32Array(maxPreviewSteps * 3);
    const previewGeo = new THREE.BufferGeometry();
    previewGeo.setAttribute('position', new THREE.BufferAttribute(previewPositions, 3));
    const previewLine = new THREE.Line(
      previewGeo,
      new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.6, gapSize: 0.35 })
    );
    scene.add(previewLine);

    // Active Probe / Asteroid Mesh
    const probeGroup = new THREE.Group();
    const probeMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.5, roughness: 0.4 })
    );
    probeGroup.add(probeMesh);
    scene.add(probeGroup);

    // Trail behind flying probe
    const maxTrail = 180;
    const trailArr = new Float32Array(maxTrail * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailArr, 3));
    trailGeo.setDrawRange(0, 0);
    const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xfbbf24 }));
    scene.add(trailLine);
    let trailCount = 0;

    let activeBodies = [];
    let targetBeacon = null;
    let params = {};

    function warpSpacetimeGrid(bodies) {
      const pos = gridGeo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const gx = baseGridPos[i];
        const gz = baseGridPos[i + 2];
        let dip = 0;
        for (const b of bodies) {
          const dx = gx - b.pos[0];
          const dz = gz - b.pos[2];
          const dist = Math.sqrt(dx * dx + dz * dz + 3.5);
          dip -= (b.mass * 0.022) / dist;
        }
        pos[i + 1] = Math.max(-9.5, dip);
      }
      gridGeo.attributes.position.needsUpdate = true;
    }

    function computeGravityAccel(p, bodies) {
      const acc = new THREE.Vector3();
      for (const b of bodies) {
        const diff = new THREE.Vector3(b.pos[0] - p.x, b.pos[1] - p.y, b.pos[2] - p.z);
        const distSq = Math.max(1.2, diff.lengthSq());
        const forceMag = b.mass / distSq;
        acc.add(diff.normalize().multiplyScalar(forceMag));
      }
      return acc;
    }

    function getLaunchVelocity(lvl) {
      const yawRad = THREE.MathUtils.degToRad(Number(params.yaw) || 0);
      const pitchRad = THREE.MathUtils.degToRad(Number(params.pitch) || 0);
      const spd = Number(params.speed) || 16;
      return new THREE.Vector3(
        Math.cos(pitchRad) * Math.cos(yawRad) * spd,
        Math.sin(pitchRad) * spd,
        -Math.cos(pitchRad) * Math.sin(yawRad) * spd
      );
    }

    function updateTrajectoryPreview() {
      const lvl = LEVELS[currentLevelIdx];
      const simPos = new THREE.Vector3(...lvl.start);
      const simVel = getLaunchVelocity(lvl);
      const dt = 0.032;
      let count = 0;

      for (let i = 0; i < maxPreviewSteps; i++) {
        previewPositions[i * 3] = simPos.x;
        previewPositions[i * 3 + 1] = simPos.y;
        previewPositions[i * 3 + 2] = simPos.z;
        count++;

        const acc = computeGravityAccel(simPos, lvl.bodies);
        simVel.addScaledVector(acc, dt);
        simPos.addScaledVector(simVel, dt);

        // Stop preview on planet collision
        let hit = false;
        for (const b of lvl.bodies) {
          const d = simPos.distanceTo(new THREE.Vector3(...b.pos));
          if (d < b.radius) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }

      previewGeo.setDrawRange(0, count);
      previewGeo.attributes.position.needsUpdate = true;
      previewLine.computeLineDistances();
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      if (lvl.mode === 'slingshot') {
        hud.innerHTML = `
          <div class="hud-panel">
            <h2>🛰️ Orbital Launch Computer</h2>
            <p class="hud-desc">${lvl.desc}</p>

            <div class="control-group">
              <label class="control-label" for="ps-yaw">
                <span>Launch Angle (Yaw)</span>
                <span class="control-val" id="ps-yaw-val">${params.yaw}°</span>
              </label>
              <input type="range" id="ps-yaw" min="-75" max="75" step="1" value="${params.yaw}" />
            </div>

            <div class="control-group">
              <label class="control-label" for="ps-pitch">
                <span>3D Elevation (Pitch)</span>
                <span class="control-val" id="ps-pitch-val">${params.pitch}°</span>
              </label>
              <input type="range" id="ps-pitch" min="-45" max="45" step="1" value="${params.pitch}" />
            </div>

            <div class="control-group">
              <label class="control-label" for="ps-speed">
                <span>Thruster Velocity (v₀)</span>
                <span class="control-val" id="ps-speed-val">${params.speed} km/s</span>
              </label>
              <input type="range" id="ps-speed" min="8" max="28" step="0.5" value="${params.speed}" />
            </div>

            <div class="telemetry-box">
              <div class="telemetry-row"><span>Live Probe Speed:</span><span id="ps-tel-vel">${params.speed} km/s</span></div>
              <div class="telemetry-row"><span>Peak Slingshot Boost:</span><span id="ps-tel-peak">${params.speed} km/s</span></div>
              <div class="telemetry-row"><span>Law:</span><span>F = G·m₁m₂ / r²</span></div>
            </div>

            <div class="btn-row">
              <button type="button" class="primary-btn" id="ps-fire-btn">🚀 Launch Probe</button>
              <button type="button" class="secondary-btn" id="ps-reset-btn">↺ Reset</button>
            </div>
          </div>
          <div class="hud-toast">Drag to orbit 3D camera • Scroll to zoom</div>
        `;

        wireRangeSliders(hud);
        ['yaw', 'pitch', 'speed'].forEach((key) => {
          const el = hud.querySelector(`#ps-${key}`);
          const label = hud.querySelector(`#ps-${key}-val`);
          el.addEventListener('input', () => {
            params[key] = Number(el.value);
            label.textContent = key === 'speed' ? `${params[key]} km/s` : `${params[key]}°`;
            if (!probeState) updateTrajectoryPreview();
          });
        });

        hud.querySelector('#ps-fire-btn').addEventListener('click', launchProbe);
        hud.querySelector('#ps-reset-btn').addEventListener('click', resetProbe);
      } else {
        // Asteroid Impact Sandbox Mode (neal.fun Asteroid Launcher homage in 3D!)
        hud.innerHTML = `
          <div class="hud-panel">
            <h2>☄️ 3D Asteroid Launcher</h2>
            <p class="hud-desc">${lvl.desc}</p>

            <div class="chip-grid" role="group" aria-label="Asteroid composition">
              <button type="button" class="chip-btn ${params.density === 910 ? 'active' : ''}" data-density="910">🧊 Ice Comet</button>
              <button type="button" class="chip-btn ${params.density === 3300 ? 'active' : ''}" data-density="3300">🪨 Silicate Rock</button>
              <button type="button" class="chip-btn ${params.density === 7800 ? 'active' : ''}" data-density="7800">⚙️ Pure Iron</button>
            </div>

            <div class="control-group">
              <label class="control-label" for="ps-diam">
                <span>Asteroid Diameter</span>
                <span class="control-val" id="ps-diam-val">${params.diameter} m</span>
              </label>
              <input type="range" id="ps-diam" min="50" max="1200" step="25" value="${params.diameter}" />
            </div>

            <div class="control-group">
              <label class="control-label" for="ps-speed">
                <span>Impact Entry Speed</span>
                <span class="control-val" id="ps-speed-val">${params.speed} km/s</span>
              </label>
              <input type="range" id="ps-speed" min="11" max="42" step="1" value="${params.speed}" />
            </div>

            <div class="control-group">
              <label class="control-label" for="ps-yaw">
                <span>Approach Angle</span>
                <span class="control-val" id="ps-yaw-val">${params.yaw}°</span>
              </label>
              <input type="range" id="ps-yaw" min="-28" max="28" step="1" value="${params.yaw}" />
            </div>

            <div class="telemetry-box" id="impact-readout">
              <div class="telemetry-row"><span>Est. Energy:</span><span id="ps-megatons">-- MT TNT</span></div>
              <div class="telemetry-row"><span>Crater Width:</span><span id="ps-crater">-- km</span></div>
              <div class="telemetry-row"><span>Impacts Landed:</span><span id="ps-hits">${craters.length}</span></div>
            </div>

            <div class="btn-row">
              <button type="button" class="primary-btn" id="ps-fire-btn">💥 Hurl Asteroid!</button>
              <button type="button" class="secondary-btn" id="ps-clear-btn">Clean Planet</button>
            </div>
          </div>
          <div class="hud-toast">Hurl asteroids &amp; inspect 3D craters on Terra-X!</div>
        `;

        wireRangeSliders(hud);
        const refreshImpactMath = () => {
          const r = params.diameter / 2;
          const volume = (4 / 3) * Math.PI * Math.pow(r, 3);
          const massKg = volume * params.density;
          const vMs = params.speed * 1000;
          const joules = 0.5 * massKg * vMs * vMs;
          const megatons = joules / 4.184e15;
          const craterKm = 0.018 * Math.pow(joules, 0.29) / 1000;
          const mtText = megatons >= 1000 ? `${(megatons / 1000).toFixed(1)}k MT` : `${megatons.toFixed(1)} MT`;
          const mtEl = hud.querySelector('#ps-megatons');
          const crEl = hud.querySelector('#ps-crater');
          if (mtEl) mtEl.textContent = mtText;
          if (crEl) crEl.textContent = `${craterKm.toFixed(1)} km`;
          const scale = 0.35 + (params.diameter / 1200) * 1.15;
          probeMesh.scale.setScalar(scale);
        };
        refreshImpactMath();

        hud.querySelectorAll('.chip-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            params.density = Number(btn.dataset.density);
            sound.click();
            renderHud();
            updateTrajectoryPreview();
          });
        });

        ['diam', 'speed', 'yaw'].forEach((k) => {
          const el = hud.querySelector(`#ps-${k}`);
          const lbl = hud.querySelector(`#ps-${k}-val`);
          el.addEventListener('input', () => {
            const val = Number(el.value);
            if (k === 'diam') {
              params.diameter = val;
              lbl.textContent = `${val} m`;
            } else if (k === 'speed') {
              params.speed = val;
              lbl.textContent = `${val} km/s`;
            } else {
              params.yaw = val;
              lbl.textContent = `${val}°`;
            }
            refreshImpactMath();
            if (!probeState) updateTrajectoryPreview();
          });
        });

        hud.querySelector('#ps-fire-btn').addEventListener('click', launchProbe);
        hud.querySelector('#ps-clear-btn').addEventListener('click', () => {
          craters.forEach((c) => worldGroup.remove(c));
          craters = [];
          resetProbe();
          renderHud();
        });
      }
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      probeState = null;
      craters = [];
      shockwaves = [];
      while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);

      const lvl = LEVELS[idx];
      params = { pitch: 0, ...lvl.defaults };

      // Launch Pad Marker
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.1, 0.35, 20),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.3 })
      );
      pad.position.set(...lvl.start);
      pad.position.y -= 0.6;
      worldGroup.add(pad);

      // Build Planets / Stars
      activeBodies = lvl.bodies.map((b) => {
        const g = new THREE.Group();
        g.position.set(...b.pos);

        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(b.radius, 36, 36),
          new THREE.MeshStandardMaterial({
            color: b.color,
            emissive: b.emissive,
            emissiveIntensity: b.isTerra ? 0.18 : 0.42,
            roughness: 0.55,
            metalness: 0.1,
          })
        );
        g.add(sphere);

        if (b.isTerra) {
          // Add atmosphere halo & continents hint
          const atmo = new THREE.Mesh(
            new THREE.SphereGeometry(b.radius * 1.07, 32, 32),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, side: THREE.BackSide })
          );
          g.add(atmo);
        }

        if (b.ring) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(b.radius * 1.35, b.radius * 2.1, 48),
            new THREE.MeshBasicMaterial({ color: 0xe9d5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
          );
          ring.rotation.x = Math.PI * 0.42;
          g.add(ring);
        }
        worldGroup.add(g);
        return { ...b, group: g };
      });

      // Target Warp Beacon (if slingshot puzzle)
      if (lvl.mode === 'slingshot') {
        targetBeacon = new THREE.Group();
        targetBeacon.position.set(...lvl.target);
        const outerRing = new THREE.Mesh(
          new THREE.TorusGeometry(lvl.targetRadius, 0.16, 16, 40),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.8 })
        );
        const innerCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.85, 0),
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.8 })
        );
        targetBeacon.add(outerRing, innerCore);
        worldGroup.add(targetBeacon);
        probeMesh.scale.setScalar(1);
      } else {
        targetBeacon = null;
      }

      warpSpacetimeGrid(lvl.bodies);
      resetProbe();
      renderHud();
      camera.position.set(0, 22, 29);
      controls.target.set(0, 0, 0);
    }

    function resetProbe() {
      const lvl = LEVELS[currentLevelIdx];
      probeState = null;
      probeGroup.position.set(...lvl.start);
      probeGroup.visible = true;
      trailCount = 0;
      trailGeo.setDrawRange(0, 0);
      previewLine.visible = true;
      updateTrajectoryPreview();
    }

    function launchProbe() {
      const lvl = LEVELS[currentLevelIdx];
      sound.launch();
      probeGroup.position.set(...lvl.start);
      probeGroup.visible = true;
      trailCount = 0;
      previewLine.visible = false;
      const vel = getLaunchVelocity(lvl);
      probeState = {
        pos: new THREE.Vector3(...lvl.start),
        vel,
        peakSpeed: vel.length(),
        age: 0,
      };
    }

    function createCraterImpact(hitPoint, bodyObj) {
      sound.boom(1.3);
      stage.spawnBurst(hitPoint, 0xf97316, 34, 12);

      // Glowing Crater Ring oriented to surface normal
      const normal = hitPoint.clone().sub(new THREE.Vector3(...bodyObj.pos)).normalize();
      const craterScale = 0.4 + ((params.diameter || 300) / 1200) * 1.3;
      const crater = new THREE.Mesh(
        new THREE.TorusGeometry(craterScale, craterScale * 0.22, 12, 28),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xea580c, emissiveIntensity: 1.1 })
      );
      crater.position.copy(normal.clone().multiplyScalar(bodyObj.radius * 0.99));
      crater.lookAt(normal.clone().multiplyScalar(bodyObj.radius * 3));
      bodyObj.group.add(crater);
      craters.push(crater);

      // Expanding 3D Shockwave Sphere
      const shock = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.75, wireframe: true })
      );
      shock.position.copy(hitPoint);
      worldGroup.add(shock);
      shockwaves.push({ mesh: shock, age: 0 });

      const hitsEl = hud.querySelector('#ps-hits');
      if (hitsEl) hitsEl.textContent = String(craters.length);

      if (craters.length === 3) {
        api.onWin({
          levelIndex: currentLevelIdx,
          title: 'Planetary Impact Scientist!',
          message: 'You tested 3 asteroid impacts on Terra-X and measured kinetic energy scaling!',
          stats: [`Impacts: ${craters.length}`, `Formula: KE = ½mv²`],
        });
      }
    }

    stage.onTick((dt, elapsed) => {
      const lvl = LEVELS[currentLevelIdx];

      activeBodies.forEach((b, idx) => {
        if (!b.isTerra) {
          b.group.rotation.y = elapsed * (0.35 + idx * 0.12);
        }
      });

      if (targetBeacon) {
        targetBeacon.children[0].rotation.y = elapsed * 1.8;
        targetBeacon.children[0].rotation.x = Math.sin(elapsed * 1.4) * 0.5;
        targetBeacon.children[1].rotation.y = -elapsed * 2.5;
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.age += dt;
        const p = sw.age / 0.9;
        if (p >= 1) {
          worldGroup.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          sw.mesh.material.dispose();
          shockwaves.splice(i, 1);
        } else {
          sw.mesh.scale.setScalar(1 + p * 7.5);
          sw.mesh.material.opacity = 0.75 * (1 - p);
        }
      }

      if (probeState) {
        probeState.age += dt;
        const subSteps = 3;
        const subDt = (dt * 1.35) / subSteps;

        for (let s = 0; s < subSteps; s++) {
          const acc = computeGravityAccel(probeState.pos, lvl.bodies);
          probeState.vel.addScaledVector(acc, subDt);
          probeState.pos.addScaledVector(probeState.vel, subDt);
        }

        const spd = probeState.vel.length();
        if (spd > probeState.peakSpeed) probeState.peakSpeed = spd;

        probeGroup.position.copy(probeState.pos);
        probeMesh.rotation.x += dt * 4;
        probeMesh.rotation.y += dt * 5;

        const velEl = hud.querySelector('#ps-tel-vel');
        const peakEl = hud.querySelector('#ps-tel-peak');
        if (velEl) velEl.textContent = `${spd.toFixed(1)} km/s`;
        if (peakEl) peakEl.textContent = `${probeState.peakSpeed.toFixed(1)} km/s`;

        if (trailCount < maxTrail) {
          trailArr[trailCount * 3] = probeState.pos.x;
          trailArr[trailCount * 3 + 1] = probeState.pos.y;
          trailArr[trailCount * 3 + 2] = probeState.pos.z;
          trailCount++;
          trailGeo.setDrawRange(0, trailCount);
          trailGeo.attributes.position.needsUpdate = true;
        }

        // Check Target Hit
        if (lvl.mode === 'slingshot' && targetBeacon) {
          if (probeState.pos.distanceTo(targetBeacon.position) <= lvl.targetRadius) {
            sound.win();
            stage.spawnBurst(targetBeacon.position, 0x34d399, 36, 11);
            const peak = probeState.peakSpeed.toFixed(1);
            probeState = null;
            probeGroup.visible = false;
            api.onWin({
              levelIndex: currentLevelIdx,
              title: 'Gravity Assist Mastered!',
              message: `Your probe curved around the gravity well and hit a peak slingshot velocity of ${peak} km/s!`,
              stats: [`Peak Speed: ${peak} km/s`, `Launch v₀: ${params.speed} km/s`],
            });
            return;
          }
        }

        // Check Planet Collision
        for (const b of activeBodies) {
          const center = new THREE.Vector3(...b.pos);
          if (probeState.pos.distanceTo(center) <= b.radius) {
            if (lvl.mode === 'sandbox') {
              createCraterImpact(probeState.pos.clone(), b);
            } else {
              sound.boom(0.9);
              stage.spawnBurst(probeState.pos, 0xf43f5e, 26, 9);
            }
            probeState = null;
            probeGroup.visible = false;
            setTimeout(() => {
              if (!probeState) resetProbe();
            }, 900);
            return;
          }
        }

        // Out of bounds reset
        if (probeState.pos.length() > 55 || probeState.age > 12) {
          resetProbe();
        }
      }
    });

    loadLevel(currentLevelIdx);

    return {
      setLevel(idx) {
        loadLevel(idx);
      },
      dispose() {
        hud.remove();
        stage.dispose();
      },
    };
  },
};
