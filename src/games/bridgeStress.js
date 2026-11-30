import { createStage } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

const LEVELS = [
  {
    name: '1. Creek Crossing (12m)',
    desc: 'Connect the Road Deck across y=0, then reinforce it with triangle Steel Trusses above or below before driving the Cyber-Truck!',
    budget: 950,
    truckMass: 1.0,
    maxSpan: 5.2,
    nodes: [
      { id: 0, x: -6, y: 0, fixed: true, roadLevel: true },
      { id: 1, x: -2, y: 0, fixed: false, roadLevel: true },
      { id: 2, x: 2, y: 0, fixed: false, roadLevel: true },
      { id: 3, x: 6, y: 0, fixed: true, roadLevel: true },
      { id: 4, x: -4, y: 3, fixed: false },
      { id: 5, x: 0, y: 3, fixed: false },
      { id: 6, x: 4, y: 3, fixed: false },
      { id: 7, x: 0, y: -3, fixed: false },
    ],
    sampleEdges: [
      [0, 1, 'deck'],
      [1, 2, 'deck'],
      [2, 3, 'deck'],
      [0, 4, 'strut'],
      [4, 1, 'strut'],
      [4, 5, 'strut'],
      [1, 5, 'strut'],
      [5, 2, 'strut'],
      [5, 6, 'strut'],
      [2, 6, 'strut'],
      [6, 3, 'strut'],
    ],
  },
  {
    name: '2. Canyon Gorge (16m)',
    desc: 'Wider gorge! Use the lower cliff arch anchors at (-6, -3) and (6, -3) OR build a high Warren Truss overhead.',
    budget: 1350,
    truckMass: 1.25,
    maxSpan: 5.5,
    nodes: [
      { id: 0, x: -8, y: 0, fixed: true, roadLevel: true },
      { id: 1, x: -4, y: 0, fixed: false, roadLevel: true },
      { id: 2, x: 0, y: 0, fixed: false, roadLevel: true },
      { id: 3, x: 4, y: 0, fixed: false, roadLevel: true },
      { id: 4, x: 8, y: 0, fixed: true, roadLevel: true },
      { id: 5, x: -6, y: 3.2, fixed: false },
      { id: 6, x: -2, y: 3.2, fixed: false },
      { id: 7, x: 2, y: 3.2, fixed: false },
      { id: 8, x: 6, y: 3.2, fixed: false },
      { id: 9, x: -6, y: -3.2, fixed: true },
      { id: 10, x: 6, y: -3.2, fixed: true },
      { id: 11, x: 0, y: -2.8, fixed: false },
    ],
    sampleEdges: [
      [0, 1, 'deck'],
      [1, 2, 'deck'],
      [2, 3, 'deck'],
      [3, 4, 'deck'],
      [0, 5, 'strut'],
      [5, 1, 'strut'],
      [5, 6, 'strut'],
      [1, 6, 'strut'],
      [6, 2, 'strut'],
      [6, 7, 'strut'],
      [2, 7, 'strut'],
      [7, 3, 'strut'],
      [7, 8, 'strut'],
      [3, 8, 'strut'],
      [8, 4, 'strut'],
    ],
  },
  {
    name: '3. Heavy Tank Load!',
    desc: 'A 2.2x Heavy Mars Hauler needs to cross! Combine BOTH an upper truss AND lower arch struts to survive peak stress!',
    budget: 1850,
    truckMass: 2.15,
    maxSpan: 5.6,
    nodes: [
      { id: 0, x: -8, y: 0, fixed: true, roadLevel: true },
      { id: 1, x: -4, y: 0, fixed: false, roadLevel: true },
      { id: 2, x: 0, y: 0, fixed: false, roadLevel: true },
      { id: 3, x: 4, y: 0, fixed: false, roadLevel: true },
      { id: 4, x: 8, y: 0, fixed: true, roadLevel: true },
      { id: 5, x: -6, y: 3.2, fixed: false },
      { id: 6, x: -2, y: 3.2, fixed: false },
      { id: 7, x: 2, y: 3.2, fixed: false },
      { id: 8, x: 6, y: 3.2, fixed: false },
      { id: 9, x: -6, y: -3.2, fixed: true },
      { id: 10, x: 6, y: -3.2, fixed: true },
      { id: 11, x: -2, y: -2.8, fixed: false },
      { id: 12, x: 2, y: -2.8, fixed: false },
    ],
    sampleEdges: [
      [0, 1, 'deck'],
      [1, 2, 'deck'],
      [2, 3, 'deck'],
      [3, 4, 'deck'],
      [0, 5, 'strut'],
      [5, 1, 'strut'],
      [5, 6, 'strut'],
      [1, 6, 'strut'],
      [6, 2, 'strut'],
      [6, 7, 'strut'],
      [2, 7, 'strut'],
      [7, 3, 'strut'],
      [7, 8, 'strut'],
      [3, 8, 'strut'],
      [8, 4, 'strut'],
      [9, 1, 'strut'],
      [9, 11, 'strut'],
      [11, 1, 'strut'],
      [11, 2, 'strut'],
      [11, 12, 'strut'],
      [12, 2, 'strut'],
      [12, 3, 'strut'],
      [10, 12, 'strut'],
      [10, 3, 'strut'],
    ],
  },
];

export const bridgeStressGame = {
  id: 'bridge-stress',
  levels: LEVELS.map((l) => l.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x0b1528,
      cameraPos: [0, 4.5, 21],
      fov: 46,
      fog: true,
    });
    const { THREE, scene, camera, controls } = stage;

    let currentLevelIdx = api.currentLevel || 0;
    let nodes = [];
    let beams = []; // { a, b, type: 'deck'|'strut', restLen, cost, broken, stress, meshes }
    let selectedNodeId = null;
    let deleteMode = false;
    let testing = false;
    let peakStressPct = 0;
    let truckX = -8;
    let truckY = 0;
    let truckFalling = false;
    let truckVelY = 0;

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const envGroup = new THREE.Group();
    scene.add(envGroup);

    const bridgeGroup = new THREE.Group();
    scene.add(bridgeGroup);

    // 3D Cyber-Truck Mesh
    const truckGroup = new THREE.Group();
    const truckBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.72, 1.35),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 })
    );
    truckBody.position.y = 0.62;
    const cabin = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 0.65, 4),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.2 })
    );
    cabin.rotation.y = Math.PI / 4;
    cabin.scale.set(1.3, 0.7, 0.9);
    cabin.position.set(0.1, 1.12, 0);
    truckGroup.add(truckBody, cabin);

    const tWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.25, 16);
    tWheelGeo.rotateX(Math.PI / 2);
    const tWheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    [
      [-0.65, 0.32, 0.68],
      [0.65, 0.32, 0.68],
      [-0.65, 0.32, -0.68],
      [0.65, 0.32, -0.68],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(tWheelGeo, tWheelMat);
      w.position.set(wx, wy, wz);
      truckGroup.add(w);
    });
    scene.add(truckGroup);

    const nodePickMeshes = [];

    function getSpentBudget() {
      return beams.reduce((acc, b) => acc + b.cost, 0);
    }

    function buildEnvironment(cliffX) {
      while (envGroup.children.length) envGroup.remove(envGroup.children[0]);

      const cliffMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
      const roadCapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

      [-1, 1].forEach((side) => {
        const cliff = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 8), cliffMat);
        cliff.position.set(side * (cliffX + 5), -5, 0);
        cliff.receiveShadow = true;
        envGroup.add(cliff);

        const approachRoad = new THREE.Mesh(new THREE.BoxGeometry(10, 0.28, 2.6), roadCapMat);
        approachRoad.position.set(side * (cliffX + 5), -0.1, 0);
        envGroup.add(approachRoad);
      });

      // Glowing Canyon River below
      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(cliffX * 2 + 4, 24),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.35,
          roughness: 0.2,
        })
      );
      river.rotation.x = -Math.PI / 2;
      river.position.y = -6.2;
      envGroup.add(river);
    }

    function rebuildBridgeMeshes() {
      while (bridgeGroup.children.length) {
        const c = bridgeGroup.children[0];
        bridgeGroup.remove(c);
      }
      nodePickMeshes.length = 0;

      // Render 3D Joint Pins (Front z=+1.15 & Rear z=-1.15 + interactive center sphere)
      nodes.forEach((n) => {
        const isSelected = selectedNodeId === n.id;
        const pinColor = isSelected ? 0xfbbf24 : n.fixed ? 0xf43f5e : n.roadLevel ? 0x38bdf8 : 0x94a3b8;
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(isSelected ? 0.52 : 0.38, 18, 18),
          new THREE.MeshStandardMaterial({
            color: pinColor,
            emissive: isSelected ? 0xd97706 : 0x000000,
            emissiveIntensity: 0.7,
          })
        );
        sphere.position.set(n.x, n.y, 0);
        sphere.userData.nodeId = n.id;
        nodePickMeshes.push(sphere);
        bridgeGroup.add(sphere);

        // Cross-pin bar spanning front & rear trusses
        const crossPin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 2.5, 10),
          new THREE.MeshStandardMaterial({ color: pinColor, metalness: 0.6 })
        );
        crossPin.rotation.x = Math.PI / 2;
        crossPin.position.set(n.x, n.y, 0);
        bridgeGroup.add(crossPin);
        n.sphere = sphere;
        n.crossPin = crossPin;
      });

      // Render Twin 3D Beams & Road Decks
      beams.forEach((b) => {
        const g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
          color: b.type === 'deck' ? 0x64748b : 0x94a3b8,
          metalness: 0.55,
          roughness: 0.35,
        });

        if (b.type === 'deck') {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(1, 0.24, 2.5), mat);
          g.add(plank);
        } else {
          // Twin 3D Truss Struts at z = -1.15 and z = +1.15
          const s1 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.18, 0.18), mat);
          s1.position.z = 1.15;
          const s2 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.18, 0.18), mat);
          s2.position.z = -1.15;
          g.add(s1, s2);
        }

        // Invisible clickable beam box for deletion
        const hitBeam = new THREE.Mesh(
          new THREE.BoxGeometry(1, 0.55, 2.5),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBeam.userData.beam = b;
        g.add(hitBeam);
        nodePickMeshes.push(hitBeam);

        b.group = g;
        b.mat = mat;
        bridgeGroup.add(g);
        syncBeamTransform(b);
      });
    }

    function syncBeamTransform(b) {
      if (b.broken) {
        b.group.visible = false;
        return;
      }
      b.group.visible = true;
      const na = nodes[b.a];
      const nb = nodes[b.b];
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const len = Math.max(0.1, Math.hypot(dx, dy));
      b.group.position.set((na.x + nb.x) / 2, (na.y + nb.y) / 2, 0);
      b.group.rotation.z = Math.atan2(dy, dx);
      b.group.scale.x = len;
    }

    function toggleBeam(idA, idB) {
      if (idA === idB) return;
      const existingIdx = beams.findIndex(
        (b) => (b.a === idA && b.b === idB) || (b.a === idB && b.b === idA)
      );
      if (existingIdx !== -1) {
        beams.splice(existingIdx, 1);
        sound.click();
        rebuildBridgeMeshes();
        updateHudNumbers();
        return;
      }

      const na = nodes[idA];
      const nb = nodes[idB];
      const dist = Math.hypot(nb.x - na.x, nb.y - na.y);
      const lvl = LEVELS[currentLevelIdx];
      if (dist > lvl.maxSpan) {
        sound.boom(0.4);
        return;
      }

      const isDeck = na.roadLevel && nb.roadLevel;
      const unitRate = isDeck ? 28 : 18;
      const cost = Math.round(dist * unitRate);
      if (getSpentBudget() + cost > lvl.budget) {
        sound.boom(0.4);
        return;
      }

      beams.push({
        a: idA,
        b: idB,
        type: isDeck ? 'deck' : 'strut',
        restLen: dist,
        cost,
        broken: false,
        stress: 0,
      });
      sound.pop(560);
      rebuildBridgeMeshes();
      updateHudNumbers();
    }

    function resetSimulationPositions() {
      testing = false;
      truckFalling = false;
      truckVelY = 0;
      peakStressPct = 0;
      const lvl = LEVELS[currentLevelIdx];
      const startX = lvl.nodes[0].x - 1.5;
      truckX = startX;
      truckY = 0;
      truckGroup.position.set(truckX, truckY, 0);
      truckGroup.rotation.set(0, 0, 0);

      nodes.forEach((n) => {
        n.x = n.baseX;
        n.y = n.baseY;
        n.vx = 0;
        n.vy = 0;
        if (n.sphere) n.sphere.position.set(n.x, n.y, 0);
        if (n.crossPin) n.crossPin.position.set(n.x, n.y, 0);
      });

      beams.forEach((b) => {
        b.broken = false;
        b.stress = 0;
        if (b.mat) b.mat.color.setHex(b.type === 'deck' ? 0x64748b : 0x94a3b8);
        syncBeamTransform(b);
      });

      updateHudNumbers();
      const testBtn = hud.querySelector('#bs-test-btn');
      if (testBtn) testBtn.textContent = '🚛 Test Cyber-Truck!';
    }

    function startLoadTest() {
      if (testing) {
        resetSimulationPositions();
        return;
      }
      resetSimulationPositions();
      selectedNodeId = null;
      rebuildBridgeMeshes();
      testing = true;
      sound.launch();
      const testBtn = hud.querySelector('#bs-test-btn');
      if (testBtn) testBtn.textContent = '⏹️ Stop & Edit';
    }

    function updateHudNumbers() {
      const lvl = LEVELS[currentLevelIdx];
      const spent = getSpentBudget();
      const bEl = hud.querySelector('#bs-budget');
      const sEl = hud.querySelector('#bs-stress');
      if (bEl) {
        bEl.textContent = `$${spent} / $${lvl.budget}`;
        bEl.style.color = spent > lvl.budget * 0.9 ? '#fbbf24' : '#34d399';
      }
      if (sEl) {
        sEl.textContent = `${Math.round(peakStressPct)}%`;
        sEl.style.color = peakStressPct > 80 ? '#fb7185' : '#38bdf8';
      }
    }

    function renderHud() {
      const lvl = LEVELS[currentLevelIdx];
      hud.innerHTML = `
        <div class="hud-panel">
          <h2>🌉 3D Truss Stress Simulator</h2>
          <p class="hud-desc">${lvl.desc}</p>

          <div class="chip-grid" role="group" aria-label="Edit mode">
            <button type="button" class="chip-btn ${!deleteMode ? 'active' : ''}" id="bs-mode-build">🔧 Connect Nodes</button>
            <button type="button" class="chip-btn ${deleteMode ? 'active' : ''}" id="bs-mode-del">🗑️ Delete Beam</button>
          </div>

          <div class="telemetry-box">
            <div class="telemetry-row"><span>Steel Budget:</span><span id="bs-budget">$0 / $${lvl.budget}</span></div>
            <div class="telemetry-row"><span>Vehicle Load:</span><span>${lvl.truckMass}x Cyber-Hauler</span></div>
            <div class="telemetry-row"><span>Peak Member Stress:</span><span id="bs-stress">0%</span></div>
          </div>

          <div class="hud-desc" style="font-size:0.77rem;margin-top:0.4rem;">
            🔵 <strong>Blue</strong> = Compression • 🔴 <strong>Red</strong> = High Tension!<br/>
            Click <strong>Node A → Node B</strong> to build a Road Deck (along y=0) or Steel Triangle Truss!
          </div>

          <div class="btn-row">
            <button type="button" class="primary-btn" id="bs-test-btn">🚛 Test Cyber-Truck!</button>
          </div>
          <div class="btn-row">
            <button type="button" class="secondary-btn" id="bs-sample-btn">💡 Sample Truss</button>
            <button type="button" class="secondary-btn" id="bs-clear-btn">🗑️ Clear</button>
          </div>
        </div>
        <div class="hud-toast">Triangles distribute tension &amp; compression without bending!</div>
      `;

      updateHudNumbers();

      hud.querySelector('#bs-mode-build').addEventListener('click', () => {
        deleteMode = false;
        sound.click();
        renderHud();
      });
      hud.querySelector('#bs-mode-del').addEventListener('click', () => {
        deleteMode = true;
        selectedNodeId = null;
        rebuildBridgeMeshes();
        sound.click();
        renderHud();
      });

      hud.querySelector('#bs-test-btn').addEventListener('click', startLoadTest);

      hud.querySelector('#bs-sample-btn').addEventListener('click', () => {
        resetSimulationPositions();
        beams = [];
        lvl.sampleEdges.forEach(([a, b]) => toggleBeam(a, b));
      });

      hud.querySelector('#bs-clear-btn').addEventListener('click', () => {
        resetSimulationPositions();
        beams = [];
        selectedNodeId = null;
        rebuildBridgeMeshes();
        updateHudNumbers();
      });
    }

    function loadLevel(idx) {
      currentLevelIdx = idx;
      selectedNodeId = null;
      deleteMode = false;
      beams = [];
      const lvl = LEVELS[idx];

      nodes = lvl.nodes.map((n) => ({
        ...n,
        baseX: n.x,
        baseY: n.y,
        vx: 0,
        vy: 0,
      }));

      const cliffX = Math.abs(lvl.nodes[0].x);
      buildEnvironment(cliffX);
      rebuildBridgeMeshes();
      renderHud();
      resetSimulationPositions();

      camera.position.set(0, 4.2, 22);
      controls.target.set(0, -0.5, 0);
    }

    // Raycast Click for Nodes & Beams
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const onContextMenu = (e) => e.preventDefault();
    const onPointerDown = (e) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      if (testing) return;
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 7) return;

      const rect = stage.renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(nodePickMeshes, false);
      if (!hits.length) {
        selectedNodeId = null;
        rebuildBridgeMeshes();
        return;
      }

      if (deleteMode || e.button === 2) {
        const beamHit = hits.find((h) => h.object.userData.beam);
        if (beamHit) {
          const idx = beams.indexOf(beamHit.object.userData.beam);
          if (idx !== -1) {
            beams.splice(idx, 1);
            sound.click();
            rebuildBridgeMeshes();
            updateHudNumbers();
          }
        }
        return;
      }

      const nodeHit = hits.find((h) => h.object.userData.nodeId !== undefined);
      if (nodeHit) {
        const clickedId = nodeHit.object.userData.nodeId;
        if (selectedNodeId === null) {
          selectedNodeId = clickedId;
          sound.click();
          rebuildBridgeMeshes();
        } else if (selectedNodeId === clickedId) {
          selectedNodeId = null;
          rebuildBridgeMeshes();
        } else {
          toggleBeam(selectedNodeId, clickedId);
          selectedNodeId = clickedId;
          rebuildBridgeMeshes();
        }
      }
    };

    const dom = stage.renderer.domElement;
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);

    // Real-time Spring-Mass Structural Physics Step
    stage.onTick((dt) => {
      if (!testing) return;

      const lvl = LEVELS[currentLevelIdx];
      const cliffX = Math.abs(lvl.nodes[0].baseX);

      // Advance Cyber-Truck
      if (!truckFalling) {
        truckX += dt * 3.6;

        if (truckX >= -cliffX && truckX <= cliffX) {
          // Find supporting unbroken deck segment under truckX
          const deck = beams.find((b) => {
            if (b.broken || b.type !== 'deck') return false;
            const x1 = Math.min(nodes[b.a].x, nodes[b.b].x);
            const x2 = Math.max(nodes[b.a].x, nodes[b.b].x);
            return truckX >= x1 - 0.15 && truckX <= x2 + 0.15;
          });

          if (!deck) {
            truckFalling = true;
            sound.boom(1.0);
          } else {
            const na = nodes[deck.a];
            const nb = nodes[deck.b];
            const span = Math.max(0.05, nb.x - na.x);
            const t = THREE.MathUtils.clamp((truckX - na.x) / span, 0, 1);
            truckY = na.y * (1 - t) + nb.y * t;
            truckGroup.rotation.z = Math.atan2(nb.y - na.y, nb.x - na.x);
            deck.activeLoad = { t, weight: 26 * lvl.truckMass };
          }
        } else {
          truckY = 0;
          truckGroup.rotation.z = 0;
        }

        // Check Crossing Win!
        if (truckX > cliffX + 1.4) {
          testing = false;
          sound.win();
          const spent = getSpentBudget();
          stage.spawnBurst(new THREE.Vector3(cliffX, 1.5, 0), 0x34d399, 32, 10);
          api.onWin({
            levelIndex: currentLevelIdx,
            title: 'Bridge Certified Safe!',
            message: `Your 3D truss carried the ${lvl.truckMass}x Cyber-Hauler across the gorge with ${Math.round(peakStressPct)}% peak stress!`,
            stats: [`Cost: $${spent} / $${lvl.budget}`, `Peak Stress: ${Math.round(peakStressPct)}%`],
          });
          return;
        }
      } else {
        truckVelY -= 16 * dt;
        truckY += truckVelY * dt;
        truckGroup.rotation.z -= dt * 2.2;
        if (truckY < -6.5) {
          stage.spawnBurst(new THREE.Vector3(truckX, -6, 0), 0x38bdf8, 28, 9);
          resetSimulationPositions();
          return;
        }
      }

      truckGroup.position.set(truckX, truckY, 0);

      // Sub-stepped Structural Solver
      const subSteps = 12;
      const subDt = dt / subSteps;
      const stiffness = 1350;
      const maxStrain = 0.048;

      for (let s = 0; s < subSteps; s++) {
        const fx = new Float32Array(nodes.length);
        const fy = new Float32Array(nodes.length);

        // Self-weight gravity on non-fixed nodes
        for (let i = 0; i < nodes.length; i++) {
          if (!nodes[i].fixed) fy[i] -= 4.2;
        }

        // Apply truck live load
        for (const b of beams) {
          if (b.activeLoad && !b.broken) {
            fy[b.a] -= b.activeLoad.weight * (1 - b.activeLoad.t);
            fy[b.b] -= b.activeLoad.weight * b.activeLoad.t;
          }
        }

        // Spring Axial Forces
        for (const b of beams) {
          if (b.broken) continue;
          const na = nodes[b.a];
          const nb = nodes[b.b];
          const dx = nb.x - na.x;
          const dy = nb.y - na.y;
          const len = Math.max(0.05, Math.hypot(dx, dy));
          const strain = (len - b.restLen) / b.restLen;
          b.stress = strain / maxStrain; // -1..+1

          const absPct = Math.min(100, Math.abs(b.stress) * 100);
          if (absPct > peakStressPct) peakStressPct = absPct;

          if (Math.abs(strain) > maxStrain) {
            b.broken = true;
            sound.snap();
            stage.spawnBurst(new THREE.Vector3((na.x + nb.x) / 2, (na.y + nb.y) / 2, 0), 0xfbbf24, 18, 7);
            continue;
          }

          const force = stiffness * strain;
          const ux = dx / len;
          const uy = dy / len;
          fx[b.a] += force * ux;
          fy[b.a] += force * uy;
          fx[b.b] -= force * ux;
          fy[b.b] -= force * uy;
        }

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.fixed) continue;
          n.vx = (n.vx + fx[i] * subDt) * 0.94;
          n.vy = (n.vy + fy[i] * subDt) * 0.94;
          n.x += n.vx * subDt;
          n.y += n.vy * subDt;
        }
      }

      // Clear per-frame activeLoad & update 3D heatmap colors!
      for (const b of beams) {
        b.activeLoad = null;
        syncBeamTransform(b);
        if (!b.broken && b.mat) {
          const ratio = THREE.MathUtils.clamp(Math.abs(b.stress), 0, 1);
          if (b.stress < -0.05) {
            // Compression -> Vivid Cyan/Blue
            b.mat.color.lerpColors(new THREE.Color(0x64748b), new THREE.Color(0x0ea5e9), Math.min(1, ratio * 1.4));
          } else if (b.stress > 0.05) {
            // Tension -> Amber -> Crimson Red
            b.mat.color.lerpColors(new THREE.Color(0x34d399), new THREE.Color(0xff2244), ratio);
          } else {
            b.mat.color.setHex(b.type === 'deck' ? 0x64748b : 0x94a3b8);
          }
        }
      }

      nodes.forEach((n) => {
        if (n.sphere) n.sphere.position.set(n.x, n.y, 0);
        if (n.crossPin) n.crossPin.position.set(n.x, n.y, 0);
      });

      updateHudNumbers();
    });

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
