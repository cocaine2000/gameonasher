import { createStage } from '../utils/threeHelpers.js';
import { createMultiplayerRoom } from '../net/multiplayerClient.js';
import { sound } from '../utils/audio.js';

const OCT_APOTHEM = 7.8; // Distance from center (0,0) to each of the 8 flat cage walls
const GRAVITY = 22.0;    // Snappy arcade-realistic fighting gravity
const ROUND_SECONDS = 60;

// 6 Distinct Bipedal Humanoids (Strictly 2 Arms + 2 Legs — wildly different shapes, sizes & styles!)
const HUMANOIDS = {
  striker: {
    id: 'striker',
    name: 'Striker-V9',
    style: 'Muay Thai Android',
    color: '#38bdf8',
    accent: '#fbbf24',
    blurb: 'Balanced athletic frame • Crisp 1-2 punches & whip roundhouse kicks.',
    shape: { torsoW: 0.82, torsoH: 1.05, torsoD: 0.48, armLen: 0.95, legLen: 1.05, limbR: 0.14, headKind: 'visor' },
    stats: { hp: 120, speed: 9.2, jump: 10.6, mass: 1.0, punchDmg: 9, kickDmg: 13, reach: 2.35, stability: 0.7 },
    superName: '⚡ Plasma Hurricane Kick',
  },
  mantis: {
    id: 'mantis',
    name: 'Mantis-K',
    style: 'Tall Taekwondo Frame',
    color: '#a78bfa',
    accent: '#22d3ee',
    blurb: 'Ultra-long legs & 2.5m reach! Sky-high axe kicks, lighter high-CoG frame.',
    shape: { torsoW: 0.66, torsoH: 0.98, torsoD: 0.4, armLen: 0.92, legLen: 1.44, limbR: 0.11, headKind: 'crest' },
    stats: { hp: 105, speed: 9.8, jump: 12.0, mass: 0.82, punchDmg: 7, kickDmg: 16, reach: 2.85, stability: 0.42 },
    superName: '☄️ Sky-Meteor Axe Kick',
  },
  goliath: {
    id: 'goliath',
    name: 'Goliath-Mk4',
    style: 'Wide Heavyweight Brawler',
    color: '#fb7185',
    accent: '#fde047',
    blurb: 'Short, super-wide barrel chest & piston legs! Huge haymakers & cage-slam kicks.',
    shape: { torsoW: 1.28, torsoH: 1.08, torsoD: 0.72, armLen: 1.04, legLen: 0.82, limbR: 0.21, headKind: 'dome' },
    stats: { hp: 155, speed: 6.8, jump: 8.6, mass: 1.55, punchDmg: 14, kickDmg: 13, reach: 2.3, stability: 0.92 },
    superName: '💥 Seismic Stomp & Hook',
  },
  volt: {
    id: 'volt',
    name: 'Volt-Ninja',
    style: 'Compact Speed Acrobat',
    color: '#22d3ee',
    accent: '#f43f5e',
    blurb: 'Compact lightweight frame • Blazing speed, low sweeps & high wall-jumps!',
    shape: { torsoW: 0.68, torsoH: 0.82, torsoD: 0.4, armLen: 0.8, legLen: 0.88, limbR: 0.11, headKind: 'hood' },
    stats: { hp: 100, speed: 11.6, jump: 12.4, mass: 0.74, punchDmg: 8, kickDmg: 12, reach: 2.1, stability: 0.62 },
    superName: '⚡ Flash-Step Triple Blitz',
  },
  spring: {
    id: 'spring',
    name: 'Spring-Jack',
    style: 'Hydraulic Kick Specialist',
    color: '#fbbf24',
    accent: '#38bdf8',
    blurb: 'Coiled hydraulic spring legs • Rocket vertical leaps & kangaroo dropkicks!',
    shape: { torsoW: 0.78, torsoH: 0.92, torsoD: 0.48, armLen: 0.86, legLen: 1.28, limbR: 0.14, headKind: 'cyclops' },
    stats: { hp: 115, speed: 9.4, jump: 13.4, mass: 0.96, punchDmg: 8, kickDmg: 15, reach: 2.65, stability: 0.65 },
    superName: '🚀 Rocket Cannonball Dropkick',
  },
  monk: {
    id: 'monk',
    name: 'Gyro-Monk',
    style: 'Sphere-Torso Master',
    color: '#34d399',
    accent: '#f8fafc',
    blurb: 'Gyroscope sphere torso • Resists boat waves, ice slides & highway brake jolts!',
    shape: { torsoW: 0.92, torsoH: 0.92, torsoD: 0.92, armLen: 0.94, legLen: 1.02, limbR: 0.13, headKind: 'hat', sphereTorso: true },
    stats: { hp: 125, speed: 9.0, jump: 10.8, mass: 1.08, punchDmg: 10, kickDmg: 13, reach: 2.38, stability: 0.98 },
    superName: '🌀 Zero-Tilt Helicopter Vortex',
  },
};

const ARENAS = {
  stadium: {
    id: 'stadium',
    name: '🏟️ Pro MMA Stadium',
    short: '🏟️ Stadium',
    sky: 0x090d1a,
    matColor: 0x1e293b,
    desc: 'Stationary flat championship Octagon under bright arena spotlights — pure high-grip footwork!',
  },
  boat: {
    id: 'boat',
    name: '🚢 Stormy Wave Barge',
    short: '🚢 Wave Boat',
    sky: 0x0c192c,
    matColor: 0x1e3a5f,
    desc: 'Octagon bolted to a ship in heavy swells! Waves pitch & roll the entire cage — fight uphill or kick downhill!',
  },
  snow: {
    id: 'snow',
    name: '❄️ Arctic Snow Peak',
    short: '❄️ Snow & Ice',
    sky: 0x1e293b,
    matColor: 0x475569,
    desc: 'Sub-zero mountain Octagon with 4 glistening Ice Patches on the mat where traction drops to near-zero!',
  },
  truck: {
    id: 'truck',
    name: '🚛 Moving Highway Truck',
    short: '🚛 Semi-Truck',
    sky: 0x172554,
    matColor: 0x27272a,
    desc: 'Octagon mounted on a speeding 18-wheeler flatbed in live traffic! Watch out for hard-braking & lane swerves!',
  },
};

const ICE_PATCHES = [
  { x: -3.1, z: -2.2, r: 2.15 },
  { x: 3.2, z: 2.3, r: 2.2 },
  { x: -2.6, z: 3.1, r: 1.75 },
  { x: 2.8, z: -3.0, r: 1.8 },
];

const MODES = [
  { name: '1. 🏆 1P vs AI (Best of 3)', mode: 'ai' },
  { name: '2. 👥 2P Keyboard Versus', mode: '2p' },
  { name: '3. 🌐 Online Multiplayer', mode: 'online' },
];

// Precompute 8 Octagon wall inward/outward normals
const OCT_NORMALS = Array.from({ length: 8 }, (_, k) => {
  const a = (k * Math.PI) / 4 + Math.PI / 8;
  return { nx: Math.cos(a), nz: Math.sin(a), angle: a };
});

export const roboOctagonGame = {
  id: 'robo-octagon',
  levels: MODES.map((m) => m.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x090d1a,
      cameraPos: [0, 9.5, 17.5],
      fov: 48,
      enableOrbit: true,
      fog: true,
    });
    const { THREE, scene, camera, controls } = stage;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 8;
    controls.maxDistance = 34;

    let currentModeIdx = api.currentLevel || 0;
    let currentArenaKey = 'boat'; // Start on the exciting Wave Boat or let user switch instantly!
    let p1BotKey = 'striker';
    let p2BotKey = 'goliath';
    let aiDifficulty = 2; // 1 Easy, 2 Pro, 3 Champion

    const myCallsign =
      sessionStorage.getItem('asherfun_oct_pilot') ||
      `Fighter-${Math.floor(10 + Math.random() * 89)}`;

    // Persistent Top Fighting HUD + Bottom Controls/Arena Dock + Setup Modal Dialog
    const topHud = document.createElement('div');
    topHud.className = 'oct-top-hud';
    container.appendChild(topHud);

    const bottomDock = document.createElement('div');
    bottomDock.className = 'oct-bottom-dock';
    container.appendChild(bottomDock);

    const setupDialog = document.createElement('dialog');
    setupDialog.setAttribute('closedby', 'any');
    setupDialog.setAttribute('aria-labelledby', 'oct-setup-title');
    container.appendChild(setupDialog);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      setupDialog.addEventListener('click', (event) => {
        if (event.target !== setupDialog) return;
        const r = setupDialog.getBoundingClientRect();
        const inside =
          r.top <= event.clientY &&
          event.clientY <= r.bottom &&
          r.left <= event.clientX &&
          event.clientX <= r.right;
        if (!inside) setupDialog.close();
      });
    }

    // Scene Hierarchy:
    // `backdropGroup` = Surrounding Stadium / Animated Ocean / Snow Mountains / Moving Highway + Cars
    // `platformGroup` = Tilting/Moving Flat Octagon Ring + 8 Closed Cage Walls + Humanoid Fighters!
    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);

    const platformGroup = new THREE.Group();
    scene.add(platformGroup);

    const ringGroup = new THREE.Group();
    platformGroup.add(ringGroup);

    const fightersGroup = new THREE.Group();
    platformGroup.add(fightersGroup);

    let cageWallMeshes = [];
    let oceanMesh = null;
    let snowParticles = null;
    let highwayStripes = [];
    let trafficCars = [];
    let truckBrakeLights = [];

    // Build Closed 8-Sided MMA Octagon Ring inside `ringGroup`
    function buildOctagonRing(arenaKey) {
      while (ringGroup.children.length) {
        const c = ringGroup.children[0];
        ringGroup.remove(c);
      }
      cageWallMeshes = [];

      const arena = ARENAS[arenaKey];
      const circumRadius = OCT_APOTHEM / Math.cos(Math.PI / 8);

      // Flat Octagon Mat + Steel Underframe
      const deckGeo = new THREE.CylinderGeometry(circumRadius, circumRadius * 1.03, 0.7, 8);
      deckGeo.rotateY(Math.PI / 8);
      const deckMat = new THREE.MeshStandardMaterial({
        color: arena.matColor,
        roughness: arenaKey === 'snow' ? 0.65 : 0.82,
        metalness: 0.15,
      });
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.y = -0.35;
      deck.receiveShadow = true;
      ringGroup.add(deck);

      // Center Octagon Painted Ring Lines
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 3.38, 8),
        new THREE.MeshBasicMaterial({ color: 0xfb7185, side: THREE.DoubleSide })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.rotation.z = Math.PI / 8;
      innerRing.position.y = 0.015;
      ringGroup.add(innerRing);

      // Ice Patches on the Flat Octagon (Snow Arena!)
      if (arenaKey === 'snow') {
        const iceMat = new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 0.28,
          roughness: 0.05,
          metalness: 0.25,
          transparent: true,
          opacity: 0.82,
        });
        ICE_PATCHES.forEach((p) => {
          const patch = new THREE.Mesh(new THREE.CircleGeometry(p.r, 24), iceMat);
          patch.rotation.x = -Math.PI / 2;
          patch.position.set(p.x, 0.02, p.z);
          ringGroup.add(patch);
        });
      }

      // 8 Steel Corner Padded Posts + 8 Solid Closed MMA Chain-Link/Laser Mesh Panels!
      const sideWidth = 2 * OCT_APOTHEM * Math.tan(Math.PI / 8);
      const cageHeight = 3.6;
      const postMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4, metalness: 0.4 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });

      for (let k = 0; k < 8; k++) {
        const cornerAngle = (k * Math.PI) / 4;
        const px = Math.cos(cornerAngle) * circumRadius;
        const pz = Math.sin(cornerAngle) * circumRadius;

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, cageHeight + 0.3, 12), postMat);
        post.position.set(px, cageHeight / 2, pz);
        post.castShadow = true;
        ringGroup.add(post);

        // Flat Wall Panel k centered along OCT_NORMALS[k]
        const { nx, nz, angle } = OCT_NORMALS[k];
        const wallGroup = new THREE.Group();
        wallGroup.position.set(nx * OCT_APOTHEM, cageHeight / 2, nz * OCT_APOTHEM);
        wallGroup.rotation.y = -angle + Math.PI / 2;

        // Translucent high-visibility chain-link wireframe mesh
        const meshMat = new THREE.MeshBasicMaterial({
          color: 0x64748b,
          wireframe: true,
          transparent: true,
          opacity: 0.42,
        });
        const fence = new THREE.Mesh(
          new THREE.PlaneGeometry(sideWidth, cageHeight, 8, 6),
          meshMat
        );
        wallGroup.add(fence);

        // Top & Bottom Vinyl Cage Rails
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(sideWidth + 0.15, 0.16, 0.16), railMat);
        topRail.position.y = cageHeight / 2;
        wallGroup.add(topRail);

        ringGroup.add(wallGroup);
        cageWallMeshes.push({ meshMat, flash: 0 });
      }
    }

    // Build Surrounding Environment for each of the 4 Octagon Locations!
    function buildEnvironmentBackdrop(arenaKey) {
      while (backdropGroup.children.length) {
        backdropGroup.remove(backdropGroup.children[0]);
      }
      oceanMesh = null;
      snowParticles = null;
      highwayStripes = [];
      trafficCars = [];
      truckBrakeLights = [];

      const arena = ARENAS[arenaKey];
      scene.background = new THREE.Color(arena.sky);
      if (scene.fog) {
        scene.fog.color.setHex(arena.sky);
        scene.fog.density = arenaKey === 'snow' ? 0.014 : 0.008;
      }

      if (arenaKey === 'stadium') {
        // Grand MMA Arena Bowl + Overhead Light Trusses
        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(55, 36),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.75;
        backdropGroup.add(floor);

        for (let tier = 0; tier < 3; tier++) {
          const stand = new THREE.Mesh(
            new THREE.CylinderGeometry(20 + tier * 5, 18 + tier * 5, 2.2, 16, 1, true),
            new THREE.MeshStandardMaterial({
              color: tier % 2 === 0 ? 0x1e293b : 0x312e81,
              side: THREE.DoubleSide,
            })
          );
          stand.position.y = 1.2 + tier * 2.4;
          backdropGroup.add(stand);
        }

        const rig = new THREE.Mesh(
          new THREE.TorusGeometry(7.2, 0.22, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.6 })
        );
        rig.rotation.x = Math.PI / 2;
        rig.position.y = 9.5;
        backdropGroup.add(rig);
      } else if (arenaKey === 'boat') {
        // Steel Barge Hull attached to `platformGroup` + Rolling 3D Ocean Waves in `backdropGroup`!
        const bargeHull = new THREE.Mesh(
          new THREE.BoxGeometry(22, 2.4, 28),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.4 })
        );
        bargeHull.position.y = -1.9;
        ringGroup.add(bargeHull);

        // Shipping Containers at Stern
        const containerBox = new THREE.Mesh(
          new THREE.BoxGeometry(7, 3.2, 3.5),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
        );
        containerBox.position.set(0, 0.9, -11.8);
        ringGroup.add(containerBox);

        const oceanGeo = new THREE.PlaneGeometry(180, 180, 48, 48);
        oceanGeo.rotateX(-Math.PI / 2);
        oceanMesh = new THREE.Mesh(
          oceanGeo,
          new THREE.MeshStandardMaterial({
            color: 0x0284c7,
            roughness: 0.25,
            metalness: 0.35,
            flatShading: true,
          })
        );
        oceanMesh.position.y = -2.6;
        backdropGroup.add(oceanMesh);
      } else if (arenaKey === 'snow') {
        // Snowy Alpine Plateau + Jagged Peaks + Falling 3D Snowflakes
        const snowGround = new THREE.Mesh(
          new THREE.CircleGeometry(85, 32),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95 })
        );
        snowGround.rotation.x = -Math.PI / 2;
        snowGround.position.y = -0.72;
        backdropGroup.add(snowGround);

        const peakMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, flatShading: true });
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const dist = 28 + (i % 3) * 8;
          const peak = new THREE.Mesh(new THREE.ConeGeometry(7 + (i % 4) * 2, 16 + (i % 3) * 6, 6), peakMat);
          peak.position.set(Math.cos(ang) * dist, 7, Math.sin(ang) * dist);
          backdropGroup.add(peak);
        }

        const snowCount = 500;
        const sPos = new Float32Array(snowCount * 3);
        for (let i = 0; i < snowCount; i++) {
          sPos[i * 3] = (Math.random() - 0.5) * 50;
          sPos[i * 3 + 1] = Math.random() * 22;
          sPos[i * 3 + 2] = (Math.random() - 0.5) * 50;
        }
        const sGeo = new THREE.BufferGeometry();
        sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
        snowParticles = new THREE.Points(
          sGeo,
          new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.85 })
        );
        backdropGroup.add(snowParticles);
      } else if (arenaKey === 'truck') {
        // Giant 18-Wheeler Semi-Truck Cab + Flatbed Trailer carrying the Octagon!
        const trailer = new THREE.Mesh(
          new THREE.BoxGeometry(17.2, 1.1, 24),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 })
        );
        trailer.position.set(0, -1.15, -1.5);
        ringGroup.add(trailer);

        // Red Semi-Truck Tractor Cab in front (-Z)
        const cab = new THREE.Mesh(
          new THREE.BoxGeometry(6.2, 4.6, 5.2),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.3 })
        );
        cab.position.set(0, 1.3, -15.5);
        const windshield = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, 1.5, 0.2),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
        );
        windshield.position.set(0, 2.3, -18.12);
        ringGroup.add(cab, windshield);

        // Rear Brake Light Bars (glow bright red during hard braking!)
        [-5.5, 5.5].forEach((bx) => {
          const bl = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 0.45, 0.2),
            new THREE.MeshBasicMaterial({ color: 0x450a0a })
          );
          bl.position.set(bx, -1.1, 10.55);
          ringGroup.add(bl);
          truckBrakeLights.push(bl);
        });

        // 4-Lane Asphalt Highway & Passing Traffic Cars
        const road = new THREE.Mesh(
          new THREE.PlaneGeometry(54, 240),
          new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 })
        );
        road.rotation.x = -Math.PI / 2;
        road.position.y = -2.4;
        backdropGroup.add(road);

        // Moving white dashed lane markers
        const stripeGeo = new THREE.PlaneGeometry(0.35, 5.5);
        stripeGeo.rotateX(-Math.PI / 2);
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        [-13, 0, 13].forEach((lx) => {
          for (let i = 0; i < 14; i++) {
            const st = new THREE.Mesh(stripeGeo, stripeMat);
            st.position.set(lx, -2.36, -105 + i * 16);
            backdropGroup.add(st);
            highwayStripes.push(st);
          }
        });

        // Passing 3D Traffic Cars in left & right lanes!
        const carColors = [0x38bdf8, 0xfbbf24, 0x34d399, 0xa78bfa, 0xf43f5e, 0xf8fafc];
        const lanes = [-19, -11, 12, 20];
        for (let i = 0; i < 8; i++) {
          const cg = new THREE.Group();
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 1.1, 4.8),
            new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.3 })
          );
          body.position.y = 0.75;
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.85, 2.4),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
          );
          roof.position.y = 1.65;
          cg.add(body, roof);
          const laneX = lanes[i % lanes.length];
          cg.position.set(laneX, -2.35, -90 + i * 24);
          backdropGroup.add(cg);
          trafficCars.push({ group: cg, relSpeed: laneX > 0 ? 22 + (i % 3) * 6 : 36 + (i % 3) * 8 });
        }
      }
    }

    /**
     * Builds an Articulated Bipedal Humanoid Robot (Strictly 2 Arms + 2 Legs!)
     * with real Shoulder, Elbow, Hip, Knee, Torso & Head joints!
     */
    function buildHumanoidMesh(botDef, customTint = null) {
      const root = new THREE.Group();
      const s = botDef.shape;
      const mainMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(customTint || botDef.color),
        metalness: 0.5,
        roughness: 0.3,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(botDef.accent),
        emissive: new THREE.Color(botDef.accent),
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.25,
      });
      const jointMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });

      const hipHeight = s.legLen + 0.18;
      const pelvis = new THREE.Group();
      pelvis.position.y = hipHeight;
      root.add(pelvis);

      const pelvisBox = new THREE.Mesh(
        new THREE.BoxGeometry(s.torsoW * 0.78, 0.26, s.torsoD * 0.82),
        jointMat
      );
      pelvis.add(pelvisBox);

      // Torso (either Sphere-Gyro or Armored Chest)
      const torsoPivot = new THREE.Group();
      torsoPivot.position.y = 0.14;
      pelvis.add(torsoPivot);

      let torsoMesh;
      if (s.sphereTorso) {
        torsoMesh = new THREE.Mesh(new THREE.SphereGeometry(s.torsoW * 0.56, 20, 16), mainMat);
        const gyroRing = new THREE.Mesh(
          new THREE.TorusGeometry(s.torsoW * 0.68, 0.05, 8, 24),
          accentMat
        );
        gyroRing.rotation.x = Math.PI / 3;
        torsoMesh.add(gyroRing);
      } else {
        torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(s.torsoW, s.torsoH, s.torsoD), mainMat);
      }
      torsoMesh.position.y = s.torsoH * 0.5;
      torsoMesh.castShadow = true;
      torsoPivot.add(torsoMesh);

      // Glowing Chest Core Reactor
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accentMat);
      chestCore.position.set(0, s.torsoH * 0.56, s.torsoD * 0.52);
      torsoPivot.add(chestCore);

      // Distinct Robot Head
      const headGroup = new THREE.Group();
      headGroup.position.y = s.torsoH + 0.26;
      const skull = new THREE.Mesh(
        s.headKind === 'dome'
          ? new THREE.SphereGeometry(0.32, 16, 12)
          : new THREE.BoxGeometry(0.42, 0.4, 0.42),
        mainMat
      );
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), accentMat);
      visor.position.set(0, 0.03, 0.21);
      headGroup.add(skull, visor);

      if (s.headKind === 'crest') {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 4), accentMat);
        crest.position.y = 0.34;
        headGroup.add(crest);
      } else if (s.headKind === 'hat') {
        const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.24, 16), accentMat);
        hat.position.y = 0.26;
        headGroup.add(hat);
      }
      torsoPivot.add(headGroup);

      // 2 Articulated Arms (Left = -1, Right = +1; Facing +Z!)
      const makeArm = (side) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * (s.torsoW * 0.5 + s.limbR * 0.85), s.torsoH * 0.86, 0);
        const upperLen = s.armLen * 0.48;
        const foreLen = s.armLen * 0.48;

        const upper = new THREE.Mesh(
          new THREE.CapsuleGeometry(s.limbR * 0.85, upperLen, 6, 10),
          mainMat
        );
        upper.position.y = -upperLen * 0.55;
        upper.castShadow = true;
        shoulder.add(upper);

        const elbow = new THREE.Group();
        elbow.position.y = -upperLen;
        shoulder.add(elbow);

        const fore = new THREE.Mesh(
          new THREE.CapsuleGeometry(s.limbR * 0.8, foreLen, 6, 10),
          jointMat
        );
        fore.position.y = -foreLen * 0.5;
        elbow.add(fore);

        // Kickboxing Glove / Piston Fist!
        const fist = new THREE.Mesh(new THREE.SphereGeometry(s.limbR * 1.48, 12, 10), accentMat);
        fist.position.y = -foreLen - s.limbR * 0.6;
        elbow.add(fist);

        torsoPivot.add(shoulder);
        return { shoulder, elbow, fist };
      };

      const leftArm = makeArm(-1);
      const rightArm = makeArm(1);

      // 2 Articulated Legs (Left = -1, Right = +1)
      const makeLeg = (side) => {
        const hip = new THREE.Group();
        hip.position.set(side * (s.torsoW * 0.28), -0.06, 0);
        const thighLen = s.legLen * 0.48;
        const shinLen = s.legLen * 0.48;

        const thigh = new THREE.Mesh(
          new THREE.CapsuleGeometry(s.limbR * 1.05, thighLen, 6, 10),
          mainMat
        );
        thigh.position.y = -thighLen * 0.55;
        thigh.castShadow = true;
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.y = -thighLen;
        hip.add(knee);

        const shin = new THREE.Mesh(
          new THREE.CapsuleGeometry(s.limbR * 0.92, shinLen, 6, 10),
          botDef.id === 'spring' ? accentMat : jointMat
        );
        shin.position.y = -shinLen * 0.55;
        shin.castShadow = true;
        knee.add(shin);

        const boot = new THREE.Mesh(
          new THREE.BoxGeometry(s.limbR * 2.1, 0.2, s.limbR * 3.1),
          accentMat
        );
        boot.position.set(0, -shinLen - 0.06, 0.12);
        knee.add(boot);

        pelvis.add(hip);
        return { hip, knee, boot };
      };

      const leftLeg = makeLeg(-1);
      const rightLeg = makeLeg(1);

      // Energy Guard Shield Aura (visible while Blocking!)
      const guardShield = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 16, 12),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.48,
        })
      );
      guardShield.position.set(0, s.torsoH * 0.5, 0.35);
      guardShield.visible = false;
      torsoPivot.add(guardShield);

      return {
        root,
        pelvis,
        hipHeight,
        torsoPivot,
        headGroup,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        guardShield,
        mainMat,
      };
    }

    // Animate Bipedal Humanoid Pose (Idle Guard, Walk, Punch, Standing/Sweep/Air Kick, Block, Super!)
    function animateHumanoid(f, elapsed) {
      const m = f.mesh;
      const move = f.animMove;
      const p = f.animProgress; // 0..1
      const spd = Math.hypot(f.vx, f.vz);

      // Reset base kickboxing guard pose (+Z is forward!)
      m.pelvis.position.y = m.hipHeight + (f.grounded ? Math.sin(elapsed * 7 + f.seed) * 0.05 : 0);
      m.pelvis.rotation.set(0, 0, 0);
      m.torsoPivot.rotation.set(0.08, 0, 0);

      // Default high kickboxing guard arms
      m.leftArm.shoulder.rotation.set(-0.75, 0.25, 0.18);
      m.leftArm.elbow.rotation.set(-1.35, 0, 0);
      m.rightArm.shoulder.rotation.set(-0.68, -0.25, -0.18);
      m.rightArm.elbow.rotation.set(-1.45, 0, 0);

      // Default footwork / stride legs
      const stride = f.grounded && spd > 0.8 ? Math.sin(elapsed * 13) * Math.min(0.65, spd * 0.08) : 0.15;
      m.leftLeg.hip.rotation.set(-stride, 0, -0.06);
      m.leftLeg.knee.rotation.set(Math.max(0.15, stride * 0.6), 0, 0);
      m.rightLeg.hip.rotation.set(stride, 0, 0.06);
      m.rightLeg.knee.rotation.set(Math.max(0.15, -stride * 0.6), 0, 0);

      m.guardShield.visible = f.blocking;

      if (f.blocking) {
        m.torsoPivot.rotation.x = 0.2;
        m.leftArm.shoulder.rotation.set(-1.25, 0.45, 0.25);
        m.rightArm.shoulder.rotation.set(-1.25, -0.45, -0.25);
        return;
      }

      if (f.stunTimer > 0) {
        m.torsoPivot.rotation.x = -0.38;
        m.leftArm.shoulder.rotation.z = 0.7;
        m.rightArm.shoulder.rotation.z = -0.7;
        return;
      }

      const snap = Math.sin(p * Math.PI); // 0 -> 1 -> 0 smooth strike curve

      if (move === 'punch') {
        const useRight = f.comboStep % 2 === 1;
        const activeArm = useRight ? m.rightArm : m.leftArm;
        m.torsoPivot.rotation.y = (useRight ? 1 : -1) * snap * 0.55;
        activeArm.shoulder.rotation.set(-Math.PI * 0.5 * snap - 0.4 * (1 - snap), 0, 0);
        activeArm.elbow.rotation.set(-1.4 * (1 - snap), 0, 0);
      } else if (move === 'kick') {
        // High Roundhouse / Axe Kick!
        m.torsoPivot.rotation.x = -0.42 * snap;
        m.torsoPivot.rotation.z = 0.28 * snap;
        m.rightLeg.hip.rotation.set(-1.85 * snap, 0, -0.22 * snap);
        m.rightLeg.knee.rotation.set(0.15 * (1 - snap), 0, 0);
      } else if (move === 'sweep') {
        // Low Crouch Leg Sweep!
        m.pelvis.position.y = m.hipHeight - 0.42 * snap;
        m.torsoPivot.rotation.y = snap * 1.1;
        m.rightLeg.hip.rotation.set(-1.25 * snap, 0, -0.65 * snap);
        m.rightLeg.knee.rotation.set(0.1, 0, 0);
      } else if (move === 'airkick') {
        // Flying Jump Dropkick!
        m.torsoPivot.rotation.x = -0.65 * snap;
        m.rightLeg.hip.rotation.set(-1.6 * snap, 0, 0);
        m.rightLeg.knee.rotation.set(0.05, 0, 0);
        m.leftLeg.hip.rotation.set(0.5 * snap, 0, 0);
        m.leftLeg.knee.rotation.set(1.1 * snap, 0, 0);
      } else if (move === 'super') {
        // 360° Spinning Super Cyclone Kick / Slam!
        m.pelvis.rotation.y = p * Math.PI * 4;
        m.rightLeg.hip.rotation.set(-1.55, 0, -0.45);
        m.rightLeg.knee.rotation.set(0, 0, 0);
        m.leftArm.shoulder.rotation.z = 1.2;
        m.rightArm.shoulder.rotation.z = -1.2;
      }
    }

    // Match & Fighter State
    let fighters = []; // [fighter1, fighter2]
    let roundNumber = 1;
    let roundClock = ROUND_SECONDS;
    let roundState = 'fight'; // 'countdown' | 'fight' | 'ko_pause' | 'match_over'
    let stateTimer = 1.6;
    let statusBannerText = 'ROUND 1 — GET READY!';

    // Truck Traffic Dynamic Physics State (Arena 4)
    let truckState = {
      eventTimer: 4.5,
      activeKind: null, // 'brake' | 'boost' | 'swerveL' | 'swerveR'
      activeDur: 0,
      accelX: 0,
      accelZ: 0,
      laneOffsetX: 0,
    };

    function createFighter(slot, botKey, pilotName, customColor = null, controller = 'p1') {
      const def = HUMANOIDS[botKey] || HUMANOIDS.striker;
      const mesh = buildHumanoidMesh(def, customColor);
      fightersGroup.add(mesh.root);

      const startX = slot === 0 ? -3.4 : 3.4;
      return {
        slot,
        controller, // 'p1' | 'p2' | 'ai' | 'remote'
        botKey,
        def,
        pilotName,
        x: startX,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        heading: slot === 0 ? Math.PI / 2 : -Math.PI / 2,
        hp: def.stats.hp,
        maxHp: def.stats.hp,
        superMeter: 25,
        roundsWon: 0,
        grounded: true,
        blocking: false,
        animMove: null,
        animTimer: 0,
        animDuration: 0.35,
        animProgress: 0,
        hitRegistered: false,
        cooldown: 0,
        stunTimer: 0,
        wallSlamCooldown: 0,
        comboStep: 0,
        seed: slot * 3.1,
        aiTimer: 0,
        mesh,
      };
    }

    function clearFighters() {
      fighters.forEach((f) => {
        fightersGroup.remove(f.mesh.root);
      });
      fighters = [];
    }

    function resetPositionsForRound() {
      fighters.forEach((f, idx) => {
        f.x = idx === 0 ? -3.5 : 3.5;
        f.y = 0;
        f.z = 0;
        f.vx = f.vy = f.vz = 0;
        f.heading = idx === 0 ? Math.PI / 2 : -Math.PI / 2;
        f.hp = f.maxHp;
        f.grounded = true;
        f.blocking = false;
        f.animMove = null;
        f.stunTimer = 0;
        f.cooldown = 0;
      });
      roundClock = ROUND_SECONDS;
      roundState = 'countdown';
      stateTimer = 1.4;
      statusBannerText = `🔔 ROUND ${roundNumber} — READY...`;
      updateTopHudDom();
    }

    function startNewMatch() {
      clearFighters();
      buildOctagonRing(currentArenaKey);
      buildEnvironmentBackdrop(currentArenaKey);
      platformGroup.rotation.set(0, 0, 0);
      platformGroup.position.set(0, 0, 0);
      truckState = { eventTimer: 4.5, activeKind: null, activeDur: 0, accelX: 0, accelZ: 0, laneOffsetX: 0 };

      const mode = MODES[currentModeIdx].mode;
      const f1 = createFighter(0, p1BotKey, myCallsign, null, 'p1');
      let f2;
      if (mode === '2p') {
        f2 = createFighter(1, p2BotKey, 'Player 2', '#f43f5e', 'p2');
      } else if (mode === 'online') {
        const remotePeer = mpRoom.getPeers()[0];
        if (remotePeer) {
          f2 = createFighter(
            1,
            remotePeer.profile?.botKey || 'goliath',
            remotePeer.profile?.pilotName || 'Challenger',
            '#fb7185',
            'remote'
          );
        } else {
          f2 = createFighter(1, p2BotKey, '🤖 Sparring-Bot (Waiting)', '#fb7185', 'ai');
        }
      } else {
        const aiName = `🤖 ${HUMANOIDS[p2BotKey].name}`;
        f2 = createFighter(1, p2BotKey, aiName, '#fb7185', 'ai');
      }

      fighters = [f1, f2];
      roundNumber = 1;
      resetPositionsForRound();
      renderBottomDock();
    }

    // Universal `/ws-hub` Online Multiplayer Integration!
    const mpRoom = createMultiplayerRoom({
      gameId: 'robo-octagon',
      roomId: 'octagon-global',
      maxPlayers: 2,
      initialProfile: { pilotName: myCallsign, botKey: p1BotKey, arena: currentArenaKey },
      onPeersChange: (peers) => {
        if (MODES[currentModeIdx].mode !== 'online') return;
        const peer = peers[0];
        if (peer && fighters[1] && fighters[1].controller !== 'remote') {
          statusBannerText = `🌐 ${peer.profile?.pilotName || 'Challenger'} entered the Octagon!`;
          startNewMatch();
        } else if (!peer && fighters[1] && fighters[1].controller === 'remote') {
          statusBannerText = '⚠️ Opponent left — AI Sparring Bot subbed in!';
          startNewMatch();
        }
        renderBottomDock();
      },
      onPeerState: (_, st) => {
        if (MODES[currentModeIdx].mode !== 'online' || !fighters[1] || fighters[1].controller !== 'remote') return;
        const r = fighters[1];
        r.x = st.x ?? r.x;
        r.y = st.y ?? r.y;
        r.z = st.z ?? r.z;
        r.heading = st.heading ?? r.heading;
        r.blocking = Boolean(st.blocking);
        r.animMove = st.animMove || null;
        r.animProgress = st.animProgress || 0;
      },
      onEvent: (kind, payload) => {
        if (kind === 'strikeHit' && fighters[0]) {
          applyStrikeDamage(fighters[1], fighters[0], payload.move, payload.dmg, payload.kx, payload.kz, payload.ky, true);
        } else if (kind === 'arenaChange' && payload?.arena && ARENAS[payload.arena]) {
          currentArenaKey = payload.arena;
          startNewMatch();
        }
      },
    });

    // Execute Kickboxing Move (`punch` | `kick` | `super`)
    function executeStrike(fighter, inputKind) {
      if (!fighter || roundState !== 'fight' || fighter.stunTimer > 0 || fighter.cooldown > 0) return;
      if (fighter.blocking) fighter.blocking = false;

      if (inputKind === 'super') {
        if (fighter.superMeter < 100) return;
        fighter.superMeter = 0;
        fighter.animMove = 'super';
        fighter.animDuration = 0.62;
        fighter.animTimer = 0;
        fighter.cooldown = 0.72;
        fighter.hitRegistered = false;
        // Forward super burst!
        fighter.vx += Math.sin(fighter.heading) * 14;
        fighter.vz += Math.cos(fighter.heading) * 14;
        fighter.vy = Math.max(fighter.vy, 5.5);
        sound.launch();
        return;
      }

      if (inputKind === 'punch') {
        fighter.comboStep++;
        fighter.animMove = 'punch';
        fighter.animDuration = 0.26;
        fighter.animTimer = 0;
        fighter.cooldown = 0.28;
        fighter.hitRegistered = false;
        sound.pop(560 + (fighter.comboStep % 3) * 80);
      } else if (inputKind === 'kick') {
        const isAir = !fighter.grounded;
        const isCrouchSweep = fighter.grounded && fighter.wantCrouch;
        fighter.animMove = isAir ? 'airkick' : isCrouchSweep ? 'sweep' : 'kick';
        fighter.animDuration = isAir ? 0.44 : 0.36;
        fighter.animTimer = 0;
        fighter.cooldown = 0.42;
        fighter.hitRegistered = false;
        if (isAir) {
          fighter.vx += Math.sin(fighter.heading) * 9.5;
          fighter.vz += Math.cos(fighter.heading) * 9.5;
        }
        sound.pop(380);
      }
    }

    function executeJump(fighter) {
      if (!fighter || roundState !== 'fight' || fighter.stunTimer > 0) return;
      // Check Cage Wall-Jump Kick if close to any of the 8 Octagon walls!
      if (!fighter.grounded) {
        for (const { nx, nz } of OCT_NORMALS) {
          const distToWall = OCT_APOTHEM - (fighter.x * nx + fighter.z * nz);
          if (distToWall < 1.35) {
            fighter.vy = fighter.def.stats.jump * 0.95;
            fighter.vx = -nx * 11.5;
            fighter.vz = -nz * 11.5;
            fighter.heading = Math.atan2(-nx, -nz);
            statusBannerText = `👟 ${fighter.pilotName} CAGE WALL-JUMP!`;
            sound.launch();
            stage.spawnBurst(
              platformGroup.localToWorld(new THREE.Vector3(fighter.x, fighter.y + 1.2, fighter.z)),
              0x38bdf8,
              14,
              7
            );
            return;
          }
        }
        return;
      }

      fighter.vy = fighter.def.stats.jump;
      fighter.grounded = false;
      sound.pop(420);
    }

    function applyStrikeDamage(attacker, defender, moveKind, rawDmg, kx, kz, ky, fromNet = false) {
      if (!defender || roundState !== 'fight') return;

      // Sweeps pierce high guard; otherwise Blocking cuts damage by 75%!
      const guardBlocked = defender.blocking && moveKind !== 'sweep' && moveKind !== 'super';
      const finalDmg = guardBlocked ? Math.max(2, Math.round(rawDmg * 0.25)) : Math.round(rawDmg);

      defender.hp = Math.max(0, defender.hp - finalDmg);
      defender.superMeter = Math.min(100, defender.superMeter + (guardBlocked ? 14 : 10));
      if (attacker) {
        attacker.superMeter = Math.min(100, attacker.superMeter + (guardBlocked ? 8 : 18));
      }

      const massFactor = 1 / defender.def.stats.mass;
      const blockScale = guardBlocked ? 0.35 : 1.0;
      defender.vx += kx * massFactor * blockScale;
      defender.vz += kz * massFactor * blockScale;
      if (!guardBlocked && ky > 0) {
        defender.vy = Math.max(defender.vy, ky * massFactor);
        defender.grounded = false;
      }

      const worldHitPos = platformGroup.localToWorld(
        new THREE.Vector3(defender.x, defender.y + 1.3, defender.z)
      );

      if (guardBlocked) {
        sound.click();
        stage.spawnBurst(worldHitPos, 0x38bdf8, 10, 5);
        statusBannerText = `🛡️ ${defender.pilotName} BLOCKED!`;
      } else {
        defender.stunTimer = moveKind === 'sweep' ? 0.48 : moveKind === 'super' ? 0.55 : 0.26;
        sound.boom(moveKind === 'super' ? 1.25 : 0.75);
        stage.spawnBurst(worldHitPos, moveKind === 'super' ? 0xfbbf24 : 0xfb7185, 20, 9);
        if (moveKind === 'sweep') {
          statusBannerText = `🦵 LOW SWEEP TRIP on ${defender.pilotName}!`;
        } else if (moveKind === 'super' && attacker) {
          statusBannerText = `${attacker.def.superName}! (-${finalDmg} HP)`;
        }
      }

      if (!fromNet && defender.controller === 'remote') {
        mpRoom.sendEvent('strikeHit', { move: moveKind, dmg: rawDmg, kx, kz, ky });
      }

      updateTopHudDom();
      checkRoundEnd();
    }

    function checkRoundEnd() {
      if (roundState !== 'fight') return;
      const [f1, f2] = fighters;
      if (!f1 || !f2) return;

      let winner = null;
      if (f1.hp <= 0 || f2.hp <= 0) {
        winner = f1.hp > f2.hp ? f1 : f2;
      } else if (roundClock <= 0) {
        winner = f1.hp / f1.maxHp >= f2.hp / f2.maxHp ? f1 : f2;
      }

      if (!winner) return;
      winner.roundsWon++;
      sound.win();

      if (winner.roundsWon >= 2) {
        roundState = 'match_over';
        statusBannerText = `🏆 ${winner.pilotName} (${winner.def.name}) WINS THE OCTAGON BELT!`;
        updateTopHudDom();
        setTimeout(() => {
          api.onWin({
            levelIndex: currentModeIdx,
            title: `🥊 ${winner.pilotName} Wins Best-of-3!`,
            message: `${winner.def.name} conquered the ${ARENAS[currentArenaKey].name} Octagon (${f1.roundsWon}–${f2.roundsWon})!`,
            stats: [
              `Champion: ${winner.def.name}`,
              `Arena: ${ARENAS[currentArenaKey].short}`,
              `Score: ${f1.roundsWon} - ${f2.roundsWon}`,
            ],
          });
        }, 900);
      } else {
        roundState = 'ko_pause';
        stateTimer = 2.4;
        statusBannerText = `🔔 ${winner.pilotName} takes Round ${roundNumber}! Next round starting...`;
        roundNumber++;
        updateTopHudDom();
      }
    }

    // Keyboard Controls
    const keys = new Set();
    const onKeyDown = (e) => {
      if (setupDialog.open || e.target.closest?.('input, select, textarea')) return;
      const c = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keys.add(c);

      const mode = MODES[currentModeIdx].mode;
      const f1 = fighters[0];
      const f2 = fighters[1];

      if (f1) {
        if (c === 'KeyF' || c === 'Digit1' || (mode !== '2p' && c === 'KeyJ')) executeStrike(f1, 'punch');
        else if (c === 'KeyG' || c === 'Digit2' || (mode !== '2p' && c === 'KeyK')) executeStrike(f1, 'kick');
        else if (c === 'KeyT' || c === 'Digit4' || (mode !== '2p' && c === 'KeyU')) executeStrike(f1, 'super');
        else if (c === 'Space') executeJump(f1);
      }

      if (mode === '2p' && f2) {
        if (c === 'KeyJ' || c === 'Numpad1') executeStrike(f2, 'punch');
        else if (c === 'KeyK' || c === 'Numpad2') executeStrike(f2, 'kick');
        else if (c === 'KeyU' || c === 'Numpad4') executeStrike(f2, 'super');
        else if (c === 'Enter' || c === 'ShiftRight' || c === 'Numpad0') executeJump(f2);
      }
    };

    const onKeyUp = (e) => keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Smart AI Kickboxer Brain
    function driveAiFighter(ai, target, dt) {
      if (!ai || !target || roundState !== 'fight' || ai.stunTimer > 0) return;
      const dx = target.x - ai.x;
      const dz = target.z - ai.z;
      const dist = Math.hypot(dx, dz);

      ai.heading = Math.atan2(dx, dz);
      ai.aiTimer -= dt;

      // Reactively block incoming attacks based on difficulty!
      if (target.animMove && dist < 3.0 && aiDifficulty >= 2 && Math.random() < 0.08 * aiDifficulty) {
        ai.blocking = true;
        return;
      }
      if (Math.random() < 0.06) ai.blocking = false;

      if (dist > ai.def.stats.reach * 0.88) {
        const spd = ai.def.stats.speed * (0.72 + aiDifficulty * 0.1);
        ai.vx += (dx / (dist || 1)) * spd * dt * 5.5;
        ai.vz += (dz / (dist || 1)) * spd * dt * 5.5;
      }

      if (ai.aiTimer <= 0 && dist <= ai.def.stats.reach + 0.35) {
        ai.aiTimer = Math.max(0.28, 0.9 - aiDifficulty * 0.22);
        ai.blocking = false;
        if (ai.superMeter >= 100) {
          executeStrike(ai, 'super');
        } else if (target.blocking) {
          ai.wantCrouch = true;
          executeStrike(ai, 'kick'); // Low sweep breaks high guard!
          ai.wantCrouch = false;
        } else {
          if (Math.random() < 0.22) executeJump(ai);
          executeStrike(ai, Math.random() < 0.48 ? 'punch' : 'kick');
        }
      }
    }

    function updateTopHudDom() {
      const [f1, f2] = fighters;
      if (!f1 || !f2) return;

      const pipsHtml = (won) =>
        `<span class="oct-pips">${[0, 1].map((i) => `<span class="oct-pip ${i < won ? 'won' : ''}"></span>`).join('')}</span>`;

      topHud.innerHTML = `
        <div class="oct-fighter-bar">
          <div class="oct-fighter-head">
            <span style="color:${f1.def.color}">${f1.pilotName} • ${f1.def.name}</span>
            ${pipsHtml(f1.roundsWon)}
          </div>
          <progress class="hull-bar" max="${f1.maxHp}" value="${Math.round(f1.hp)}" aria-label="Player 1 health" style="--progress-bar-fill:${f1.hp / f1.maxHp > 0.35 ? '#34d399' : '#fb7185'}"></progress>
          <progress class="super-bar" max="100" value="${Math.round(f1.superMeter)}" aria-label="Player 1 super meter" style="--progress-bar-fill:${f1.superMeter >= 100 ? '#fbbf24' : '#38bdf8'}"></progress>
        </div>

        <div class="oct-clock-box">
          <div class="oct-round-lbl">ROUND ${roundNumber}</div>
          <div class="oct-timer-val">${Math.ceil(Math.max(0, roundClock))}</div>
        </div>

        <div class="oct-fighter-bar">
          <div class="oct-fighter-head">
            ${pipsHtml(f2.roundsWon)}
            <span style="color:${f2.def.color}">${f2.pilotName} • ${f2.def.name}</span>
          </div>
          <progress class="hull-bar" max="${f2.maxHp}" value="${Math.round(f2.hp)}" aria-label="Player 2 health" style="--progress-bar-fill:${f2.hp / f2.maxHp > 0.35 ? '#fb7185' : '#fbbf24'}"></progress>
          <progress class="super-bar" max="100" value="${Math.round(f2.superMeter)}" aria-label="Player 2 super meter" style="--progress-bar-fill:${f2.superMeter >= 100 ? '#fbbf24' : '#38bdf8'}"></progress>
        </div>

        <div class="oct-status-strip" role="status" aria-live="polite">${statusBannerText}</div>
      `;
    }

    function openRosterModal() {
      const renderModal = () => {
        setupDialog.innerHTML = `
          <div class="modal-card">
            <header class="modal-header">
              <h1 id="oct-setup-title">🤖 Select Humanoid Kickboxers &amp; Arena</h1>
              <form method="dialog">
                <button type="submit" class="icon-btn" aria-label="Close fighter selection">✕</button>
              </form>
            </header>

            <div style="font-size:0.82rem;font-weight:800;color:var(--brand-color);margin-bottom:0.3rem;">PLAYER 1 HUMANOID (2 Arms • 2 Legs):</div>
            <div class="oct-roster-grid">
              ${Object.values(HUMANOIDS)
                .map(
                  (h) => `
                  <button type="button" class="oct-bot-choice ${p1BotKey === h.id ? 'active' : ''}" data-p1="${h.id}">
                    <div style="font-weight:900;color:${h.color}">${h.name}</div>
                    <div style="font-size:0.72rem;color:#94a3b8">${h.style}</div>
                    <div style="font-size:0.7rem;margin-top:0.2rem;color:#cbd5e1">${h.blurb}</div>
                  </button>`
                )
                .join('')}
            </div>

            <div style="font-size:0.82rem;font-weight:800;color:#fb7185;margin:0.65rem 0 0.3rem;">OPPONENT / P2 HUMANOID:</div>
            <div class="oct-roster-grid">
              ${Object.values(HUMANOIDS)
                .map(
                  (h) => `
                  <button type="button" class="oct-bot-choice ${p2BotKey === h.id ? 'active' : ''}" data-p2="${h.id}">
                    <div style="font-weight:900;color:${h.color}">${h.name}</div>
                    <div style="font-size:0.72rem;color:#94a3b8">${h.style}</div>
                  </button>`
                )
                .join('')}
            </div>

            <footer class="modal-footer" style="gap:0.6rem;">
              <form method="dialog">
                <button type="submit" class="primary-btn">🔔 Enter the Octagon!</button>
              </form>
            </footer>
          </div>
        `;

        setupDialog.querySelectorAll('[data-p1]').forEach((b) => {
          b.addEventListener('click', () => {
            p1BotKey = b.dataset.p1;
            mpRoom.updateProfile({ pilotName: myCallsign, botKey: p1BotKey, arena: currentArenaKey });
            sound.click();
            renderModal();
          });
        });

        setupDialog.querySelectorAll('[data-p2]').forEach((b) => {
          b.addEventListener('click', () => {
            p2BotKey = b.dataset.p2;
            sound.click();
            renderModal();
          });
        });
      };

      renderModal();
      setupDialog.showModal();
      setupDialog.addEventListener(
        'close',
        () => {
          startNewMatch();
        },
        { once: true }
      );
    }

    function renderBottomDock() {
      const mode = MODES[currentModeIdx].mode;
      const is2P = mode === '2p';
      const isOnline = mode === 'online';

      bottomDock.innerHTML = `
        <!-- LEFT DOCK: Instant Octagon Location Switcher + Fighter Roster -->
        <div class="oct-dock-card">
          <div style="font-size:0.76rem;font-weight:900;color:var(--accent-amber);margin-bottom:0.35rem;">
            🌍 OCTAGON LOCATION (${ARENAS[currentArenaKey].name}):
          </div>
          <div class="chip-grid" role="group" aria-label="Choose Octagon location">
            ${Object.values(ARENAS)
              .map(
                (a) =>
                  `<button type="button" class="chip-btn ${currentArenaKey === a.id ? 'active' : ''}" data-arena="${a.id}">${a.short}</button>`
              )
              .join('')}
          </div>
          <div class="btn-row" style="margin-top:0.4rem;">
            <button type="button" class="primary-btn" id="oct-pick-bots-btn" style="padding:0.42rem 0.75rem;font-size:0.8rem;">🤖 Switch Fighters (6 Bots)</button>
            <button type="button" class="secondary-btn" id="oct-rematch-btn" style="padding:0.42rem 0.65rem;font-size:0.8rem;">↺ Rematch</button>
          </div>
          ${
            isOnline
              ? `<div style="display:flex;gap:0.35rem;margin-top:0.4rem;align-items:center;">
                  <span style="font-size:0.72rem;color:#34d399;font-weight:800;">Room: ${mpRoom.getRoomId()}</span>
                  <button type="button" class="chip-btn" id="oct-host-btn">🔒 Host Code</button>
                  <input type="text" id="oct-code-in" maxlength="4" placeholder="CODE" autocorrect="off" spellcheck="false" aria-label="4-letter fight room code" style="width:68px;padding:0.28rem 0.4rem;border-radius:6px;border:1px solid #475569;background:#090d1a;color:#fff;font-size:0.75rem;text-transform:uppercase;" />
                  <button type="button" class="chip-btn" id="oct-join-btn">Join</button>
                </div>`
              : ''
          }
        </div>

        <!-- RIGHT DOCK: Kickboxing Controls & Clickable Action Buttons -->
        <div class="oct-dock-card">
          <div style="font-size:0.74rem;color:#cbd5e1;font-weight:700;margin-bottom:0.35rem;">
            ${
              is2P
                ? '<strong>P1:</strong> <kbd class="keycap">WASD</kbd>+<kbd class="keycap">Space</kbd> | <kbd class="keycap">F</kbd> Punch <kbd class="keycap">G</kbd> Kick <kbd class="keycap">H</kbd> Block <kbd class="keycap">T</kbd> Super<br/><strong>P2:</strong> <kbd class="keycap">Arrows</kbd>+<kbd class="keycap">Enter</kbd> | <kbd class="keycap">J</kbd> Punch <kbd class="keycap">K</kbd> Kick <kbd class="keycap">L</kbd> Block <kbd class="keycap">U</kbd> Super'
                : '<strong>Move:</strong> <kbd class="keycap">WASD</kbd> (<kbd class="keycap">S</kbd>+Kick = Sweep) • <strong>Jump/Wall-Kick:</strong> <kbd class="keycap">Space</kbd>'
            }
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.35rem;">
            <button type="button" class="combat-act-btn offence" id="oct-btn-punch">🥊 [F/1] Punch</button>
            <button type="button" class="combat-act-btn grab" id="oct-btn-kick">🦵 [G/2] Kick</button>
            <button type="button" class="combat-act-btn defence" id="oct-btn-jump">👟 [Space] Jump</button>
            <button type="button" class="combat-act-btn" style="border-color:#a78bfa" id="oct-btn-super">⚡ [T/4] Super</button>
          </div>
        </div>
      `;

      bottomDock.querySelectorAll('[data-arena]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentArenaKey = btn.dataset.arena;
          sound.click();
          if (isOnline) mpRoom.sendEvent('arenaChange', { arena: currentArenaKey });
          startNewMatch();
        });
      });

      bottomDock.querySelector('#oct-pick-bots-btn').addEventListener('click', openRosterModal);
      bottomDock.querySelector('#oct-rematch-btn').addEventListener('click', startNewMatch);

      bottomDock.querySelector('#oct-btn-punch').addEventListener('click', () => executeStrike(fighters[0], 'punch'));
      bottomDock.querySelector('#oct-btn-kick').addEventListener('click', () => executeStrike(fighters[0], 'kick'));
      bottomDock.querySelector('#oct-btn-jump').addEventListener('click', () => executeJump(fighters[0]));
      bottomDock.querySelector('#oct-btn-super').addEventListener('click', () => executeStrike(fighters[0], 'super'));

      const hostBtn = bottomDock.querySelector('#oct-host-btn');
      if (hostBtn) {
        hostBtn.addEventListener('click', () => {
          mpRoom.createPrivateRoom();
          setTimeout(renderBottomDock, 400);
        });
      }
      const joinBtn = bottomDock.querySelector('#oct-join-btn');
      if (joinBtn) {
        joinBtn.addEventListener('click', () => {
          const code = bottomDock.querySelector('#oct-code-in').value.trim();
          if (code) mpRoom.joinPrivateRoom(code);
        });
      }
    }

    // Main 60Hz Octagon Physics, Arena Motion & Combat Loop
    let hudClockAccum = 0;
    let netSyncAccum = 0;

    stage.onTick((dt, elapsed) => {
      // 1. Round Phase State Machine
      if (roundState === 'countdown') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          roundState = 'fight';
          statusBannerText = `🥊 ROUND ${roundNumber} — FIGHT! (${ARENAS[currentArenaKey].short})`;
          sound.pop(740);
          updateTopHudDom();
        }
      } else if (roundState === 'fight') {
        roundClock = Math.max(0, roundClock - dt);
        hudClockAccum += dt;
        if (hudClockAccum >= 0.25) {
          hudClockAccum = 0;
          updateTopHudDom();
        }
        if (roundClock <= 0) checkRoundEnd();
      } else if (roundState === 'ko_pause') {
        stateTimer -= dt;
        if (stateTimer <= 0) resetPositionsForRound();
      }

      // 2. Arena-Specific Environmental Physics!
      let envForceX = 0;
      let envForceZ = 0;

      if (currentArenaKey === 'boat') {
        // Wave Pitch & Roll of the entire Flat Octagon + Ocean Vertex Undulation!
        const wavePitch = Math.sin(elapsed * 1.15) * 0.145 + Math.sin(elapsed * 2.1) * 0.035;
        const waveRoll = Math.cos(elapsed * 0.88) * 0.165;
        platformGroup.rotation.x = wavePitch;
        platformGroup.rotation.z = waveRoll;
        platformGroup.position.y = Math.sin(elapsed * 1.4) * 0.45;

        // Downhill gravity component along tilted deck!
        envForceX = -GRAVITY * Math.sin(waveRoll) * 0.85;
        envForceZ = GRAVITY * Math.sin(wavePitch) * 0.85;

        if (oceanMesh) {
          const pos = oceanMesh.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const ox = pos.getX(i);
            const oz = pos.getZ(i);
            pos.setY(
              i,
              Math.sin(ox * 0.12 + elapsed * 1.8) * 0.9 + Math.cos(oz * 0.1 + elapsed * 1.4) * 0.8
            );
          }
          pos.needsUpdate = true;
        }
      } else if (currentArenaKey === 'snow' && snowParticles) {
        const sArr = snowParticles.geometry.attributes.position.array;
        for (let i = 0; i < sArr.length; i += 3) {
          sArr[i + 1] -= dt * 3.8;
          sArr[i] += Math.sin(elapsed + i) * dt * 0.8;
          if (sArr[i + 1] < 0) sArr[i + 1] = 22;
        }
        snowParticles.geometry.attributes.position.needsUpdate = true;
      } else if (currentArenaKey === 'truck') {
        // Scroll highway stripes & traffic cars past the speeding 18-wheeler!
        const truckSpeed = truckState.activeKind === 'brake' ? 14 : truckState.activeKind === 'boost' ? 52 : 34;
        highwayStripes.forEach((st) => {
          st.position.z += truckSpeed * dt;
          if (st.position.z > 115) st.position.z -= 224;
        });
        trafficCars.forEach((car) => {
          car.group.position.z += (truckSpeed - car.relSpeed) * dt;
          if (car.group.position.z > 110) car.group.position.z = -110;
          if (car.group.position.z < -110) car.group.position.z = 110;
        });

        // Trigger Traffic Brake / Swerve / Boost Jolt Events!
        if (roundState === 'fight') {
          if (truckState.activeDur > 0) {
            truckState.activeDur -= dt;
            envForceX = truckState.accelX;
            envForceZ = truckState.accelZ;
            if (truckState.activeDur <= 0) {
              truckState.activeKind = null;
              truckState.accelX = truckState.accelZ = 0;
              truckBrakeLights.forEach((b) => b.material.color.setHex(0x450a0a));
            }
          } else {
            truckState.eventTimer -= dt;
            if (truckState.eventTimer <= 0) {
              truckState.eventTimer = 5.5 + Math.random() * 3.5;
              const events = ['brake', 'swerveL', 'swerveR', 'boost'];
              const pick = events[Math.floor(Math.random() * events.length)];
              truckState.activeKind = pick;
              truckState.activeDur = 1.45;
              if (pick === 'brake') {
                truckState.accelZ = -15.5; // Inertia throws fighters forward toward cab (-Z)!
                statusBannerText = '🚨 TRAFFIC AHEAD — SEMI-TRUCK HARD BRAKING!';
                truckBrakeLights.forEach((b) => b.material.color.setHex(0xff1122));
                sound.snap();
              } else if (pick === 'boost') {
                truckState.accelZ = 13.5;
                statusBannerText = '💨 SEMI-TRUCK TURBO PASSING!';
                sound.launch();
              } else if (pick === 'swerveL') {
                truckState.accelX = 14.0;
                truckState.laneOffsetX = -2.8;
                statusBannerText = '↔️ SWERVING AROUND TRAFFIC!';
                sound.pop(310);
              } else {
                truckState.accelX = -14.0;
                truckState.laneOffsetX = 2.8;
                statusBannerText = '↔️ CHANGING HIGHWAY LANES!';
                sound.pop(310);
              }
              updateTopHudDom();
            }
          }
        }
        platformGroup.position.x += (truckState.laneOffsetX - platformGroup.position.x) * Math.min(1, dt * 3);
        platformGroup.rotation.z = (platformGroup.position.x - truckState.laneOffsetX) * 0.04;
        platformGroup.rotation.x = truckState.activeKind === 'brake' ? -0.05 : truckState.activeKind === 'boost' ? 0.04 : 0;
        platformGroup.position.y = Math.sin(elapsed * 28) * 0.025; // Road vibration!
      }

      // Fade cage wall neon flash
      cageWallMeshes.forEach((cw) => {
        if (cw.flash > 0) {
          cw.flash = Math.max(0, cw.flash - dt * 3);
          cw.meshMat.color.setHex(cw.flash > 0.1 ? 0xfb7185 : 0x64748b);
          cw.meshMat.opacity = 0.42 + cw.flash * 0.45;
        }
      });

      const mode = MODES[currentModeIdx].mode;

      // 3. Update Both Humanoid Fighters
      fighters.forEach((f, idx) => {
        const opp = fighters[1 - idx];

        if (f.controller === 'remote') {
          f.mesh.root.position.set(f.x, f.y, f.z);
          f.mesh.root.rotation.y = f.heading;
          animateHumanoid(f, elapsed);
          return;
        }

        if (f.cooldown > 0) f.cooldown = Math.max(0, f.cooldown - dt);
        if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
        if (f.wallSlamCooldown > 0) f.wallSlamCooldown = Math.max(0, f.wallSlamCooldown - dt);

        // Input Polling
        let moveX = 0;
        let moveZ = 0;
        f.wantCrouch = false;

        if (roundState === 'fight' && f.stunTimer <= 0) {
          if (f.controller === 'p1') {
            if (keys.has('KeyA') || (mode !== '2p' && keys.has('ArrowLeft'))) moveX -= 1;
            if (keys.has('KeyD') || (mode !== '2p' && keys.has('ArrowRight'))) moveX += 1;
            if (keys.has('KeyW') || (mode !== '2p' && keys.has('ArrowUp'))) moveZ -= 1;
            if (keys.has('KeyS') || (mode !== '2p' && keys.has('ArrowDown'))) {
              moveZ += 1;
              f.wantCrouch = true;
            }
            f.blocking =
              !f.animMove &&
              (keys.has('KeyH') || keys.has('Digit3') || keys.has('ShiftLeft') || (mode !== '2p' && keys.has('KeyL')));
          } else if (f.controller === 'p2') {
            if (keys.has('ArrowLeft')) moveX -= 1;
            if (keys.has('ArrowRight')) moveX += 1;
            if (keys.has('ArrowUp')) moveZ -= 1;
            if (keys.has('ArrowDown')) {
              moveZ += 1;
              f.wantCrouch = true;
            }
            f.blocking = !f.animMove && (keys.has('KeyL') || keys.has('Numpad3'));
          } else if (f.controller === 'ai') {
            driveAiFighter(f, opp, dt);
          }
        } else {
          f.blocking = false;
        }

        // Check if standing on a Slippery Ice Patch (Snow Arena!)
        let onIce = false;
        if (currentArenaKey === 'snow' && f.grounded) {
          onIce = ICE_PATCHES.some((p) => Math.hypot(f.x - p.x, f.z - p.z) < p.r);
        }

        const traction = !f.grounded ? 0.35 : onIce ? 0.14 : 1.0;
        const speedMult = f.blocking ? 0.35 : 1.0;
        const len = Math.hypot(moveX, moveZ);
        if (len > 0.01) {
          const ux = moveX / len;
          const uz = moveZ / len;
          const accel = f.def.stats.speed * 6.2 * traction * speedMult;
          f.vx += ux * accel * dt;
          f.vz += uz * accel * dt;
        }

        // Apply Wave-Tilt Gravity OR Truck Traffic Inertia (resisted partially by Stability!)
        const envResist = 1 - f.def.stats.stability * 0.52;
        f.vx += envForceX * envResist * dt;
        f.vz += envForceZ * envResist * dt;

        // Ground Friction (super low on Ice Patches!)
        const dampRate = !f.grounded ? 0.65 : onIce ? 0.52 : 0.0025;
        const damp = Math.pow(dampRate, dt);
        f.vx *= damp;
        f.vz *= damp;

        // Vertical Gravity
        f.vy -= GRAVITY * dt;
        f.x += f.vx * dt;
        f.z += f.vz * dt;
        f.y += f.vy * dt;

        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          f.grounded = true;
        }

        // Auto-face Opponent when fighting (or face travel direction if opp missing)
        if (opp && !f.animMove) {
          f.heading = Math.atan2(opp.x - f.x, opp.z - f.z);
        }

        // 4. CLOSED 8-WALL MMA OCTAGON CAGE COLLISION + WALL-SLAM BOUNCE DAMAGE!
        const botRadius = 0.68;
        const maxDist = OCT_APOTHEM - botRadius;
        OCT_NORMALS.forEach(({ nx, nz }, wallIdx) => {
          const proj = f.x * nx + f.z * nz;
          if (proj > maxDist) {
            const pen = proj - maxDist;
            f.x -= nx * pen;
            f.z -= nz * pen;

            const outwardVel = f.vx * nx + f.vz * nz;
            if (outwardVel > 0) {
              // Solid Cage Rebound!
              f.vx -= 1.65 * outwardVel * nx;
              f.vz -= 1.65 * outwardVel * nz;

              if (outwardVel > 7.2 && f.wallSlamCooldown <= 0 && roundState === 'fight') {
                f.wallSlamCooldown = 0.65;
                const slamDmg = Math.min(16, Math.round(outwardVel * 0.95));
                f.hp = Math.max(0, f.hp - slamDmg);
                cageWallMeshes[wallIdx].flash = 1.0;
                sound.snap();
                const worldSlam = platformGroup.localToWorld(new THREE.Vector3(f.x, f.y + 1.2, f.z));
                stage.spawnBurst(worldSlam, 0xfbbf24, 18, 8);
                statusBannerText = `💥 CAGE WALL SLAM on ${f.pilotName}! (-${slamDmg} HP)`;
                updateTopHudDom();
                checkRoundEnd();
              }
            }
          }
        });

        // 5. Strike Animation & Hitbox Check
        if (f.animMove) {
          f.animTimer += dt;
          f.animProgress = Math.min(1, f.animTimer / f.animDuration);

          if (!f.hitRegistered && f.animProgress >= 0.32 && f.animProgress <= 0.72 && opp) {
            const dx = opp.x - f.x;
            const dz = opp.z - f.z;
            const dist = Math.hypot(dx, dz);
            const dy = Math.abs(opp.y - f.y);
            const reach =
              f.animMove === 'punch'
                ? f.def.stats.reach * 0.85
                : f.animMove === 'super'
                  ? f.def.stats.reach * 1.25
                  : f.def.stats.reach * 1.08;

            if (dist <= reach && dy <= 1.85) {
              f.hitRegistered = true;
              const ux = dx / (dist || 1);
              const uz = dz / (dist || 1);
              let dmg = f.def.stats.punchDmg;
              let knock = 7.5;
              let lift = 0;

              if (f.animMove === 'kick' || f.animMove === 'airkick') {
                dmg = f.def.stats.kickDmg + (f.animMove === 'airkick' ? 3 : 0);
                knock = 12.5;
                lift = 3.5;
              } else if (f.animMove === 'sweep') {
                dmg = Math.round(f.def.stats.kickDmg * 0.85);
                knock = onIce ? 15.0 : 8.5;
                lift = 5.2;
              } else if (f.animMove === 'super') {
                dmg = f.def.stats.kickDmg + 12;
                knock = 17.5;
                lift = 6.8;
              }

              applyStrikeDamage(f, opp, f.animMove, dmg, ux * knock, uz * knock, lift, false);
            }
          }

          if (f.animProgress >= 1) {
            f.animMove = null;
            f.animProgress = 0;
          }
        }

        f.mesh.root.position.set(f.x, f.y, f.z);
        f.mesh.root.rotation.y = f.heading;
        animateHumanoid(f, elapsed);
      });

      // Fighter-to-Fighter Body Separation
      if (fighters.length === 2) {
        const [a, b] = fighters;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minSep = 1.15;
        if (d > 0.001 && d < minSep && Math.abs(a.y - b.y) < 1.8) {
          const push = (minSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          if (a.controller !== 'remote') {
            a.x -= nx * push;
            a.z -= nz * push;
          }
          if (b.controller !== 'remote') {
            b.x += nx * push;
            b.z += nz * push;
          }
        }

        // Dynamic Broadcast Ring Camera framing both fighters inside the Octagon!
        const mid = platformGroup.localToWorld(
          new THREE.Vector3((a.x + b.x) * 0.5, 1.4, (a.z + b.z) * 0.5)
        );
        const spread = Math.max(4.5, d);
        const camGoal = new THREE.Vector3(mid.x * 0.45, 6.2 + spread * 0.42, 12.8 + spread * 0.68);
        camera.position.lerp(camGoal, Math.min(1, dt * 4));
        controls.target.lerp(mid, Math.min(1, dt * 7));
      }

      // Broadcast 25Hz Online State
      if (mode === 'online' && fighters[0]) {
        netSyncAccum += dt;
        if (netSyncAccum >= 0.04) {
          netSyncAccum = 0;
          const me = fighters[0];
          mpRoom.sendState({
            x: Number(me.x.toFixed(2)),
            y: Number(me.y.toFixed(2)),
            z: Number(me.z.toFixed(2)),
            heading: Number(me.heading.toFixed(2)),
            blocking: me.blocking,
            animMove: me.animMove,
            animProgress: Number(me.animProgress.toFixed(2)),
          });
        }
      }
    });

    startNewMatch();

    return {
      setLevel(idx) {
        currentModeIdx = idx;
        startNewMatch();
      },
      dispose() {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        mpRoom.dispose();
        topHud.remove();
        bottomDock.remove();
        setupDialog.remove();
        stage.dispose();
      },
    };
  },
};
