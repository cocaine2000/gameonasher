import { createStage, wireRangeSliders } from '../utils/threeHelpers.js';
import { createMultiplayerRoom } from '../net/multiplayerClient.js';
import { sound } from '../utils/audio.js';

// 1 Three.js world unit = 50 meters of ocean depth (y = 0 -> 0m, y = -120 -> 6,000m Hadal Floor)
const METERS_PER_UNIT = 50;
const MAX_TRENCH_Y = -120; // 6,000 m
const TRENCH_HALF_W = 36;

const HULL_TIERS = [
  {
    tier: 1,
    name: 'Acrylic Bubble Sub',
    maxDepthM: 1200,
    coresNeeded: 0,
    color: 0x38bdf8,
    speed: 11.5,
  },
  {
    tier: 2,
    name: 'HY-80 Steel Bathyscaphe',
    maxDepthM: 2800,
    coresNeeded: 3,
    color: 0xfbbf24,
    speed: 13.0,
  },
  {
    tier: 3,
    name: 'Titanium Sphere (Alvin)',
    maxDepthM: 4500,
    coresNeeded: 7,
    color: 0xa78bfa,
    speed: 14.5,
  },
  {
    tier: 4,
    name: 'Hadal Syntactic-Carbon',
    maxDepthM: 6500,
    coresNeeded: 11,
    color: 0x34d399,
    speed: 16.5,
  },
];

const MODES = [
  {
    name: '1. 🌐 Multiplayer Trench Dive',
    mode: 'expedition',
    desc: 'Dive to 6,000m with live multiplayer crews! Collect glowing Research Cores to upgrade your hull before hydrostatic pressure crushes you!',
  },
  {
    name: '2. 🔬 Pressure & Implosion Sandbox',
    mode: 'sandbox',
    desc: 'Test any hull material at any depth! Experiment with Archimedes ballast buoyancy (P = P₀ + ρgd) and watch 600-atm implosions.',
  },
  {
    name: '3. ⚡ Hadal 6,000m Rescue Race',
    mode: 'race',
    desc: 'Start with a Titanium Sphere and recover 5 Black-Smoker Hadal Cores from the 5,800m Challenger Trench floor!',
  },
];

function depthMetersFromY(y) {
  return Math.max(0, Math.round(-y * METERS_PER_UNIT));
}

// Hydrostatic Pressure: P = 1 atm + (ρ * g * d) / 101325 ≈ 1 + d / 10.06 atm
function pressureAtmAtDepth(depthM) {
  return 1 + depthM / 10.06;
}

function zoneNameAtDepth(depthM) {
  if (depthM < 200) return '☀️ Sunlight Zone (0–200m)';
  if (depthM < 1000) return '🌗 Twilight Zone (200–1,000m)';
  if (depthM < 4000) return '🌑 Midnight Zone (1,000–4,000m)';
  return '🌋 Hadal Trench (4,000–6,000m)';
}

export const submarineExplorerGame = {
  id: 'submarine-explorer',
  levels: MODES.map((m) => m.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x0b7285,
      cameraPos: [0, 4, 20],
      fov: 52,
      enableOrbit: true,
      fog: true,
    });
    const { THREE, scene, camera, controls } = stage;

    // Gentle ambient light that dims dynamically as you dive into the Midnight & Hadal zones!
    const oceanAmbient = new THREE.AmbientLight(0x7dd3fc, 0.9);
    scene.add(oceanAmbient);
    stage.dirLight.intensity = 1.25;

    let currentModeIdx = api.currentLevel || 0;
    const savedCallsign =
      sessionStorage.getItem('asherfun_sub_captain') ||
      `Capt-${Math.floor(10 + Math.random() * 89)}`;
    let myProfile = {
      captainName: savedCallsign,
      subName: 'Nautilus-X',
      color: '#fbbf24',
    };

    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const banner = document.createElement('div');
    banner.className = 'clash-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.hidden = true;
    container.appendChild(banner);
    let bannerTimer = null;

    function showAlert(msg, border = '#38bdf8') {
      banner.textContent = msg;
      banner.style.borderColor = border;
      banner.hidden = false;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => {
        banner.hidden = true;
      }, 2600);
    }

    // Build 3D Ocean Trench Environment (Surface Barge -> Canyon Walls -> Jellyfish -> Hydrothermal Vents -> 6,000m Floor)
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const sonarWaves = [];
    const ventParticles = [];
    let collectibleCores = [];

    function buildTrenchWorld() {
      // Shimmering Sea Surface at y = 0
      const waterSurface = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 140),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
        })
      );
      waterSurface.rotation.x = -Math.PI / 2;
      worldGroup.add(waterSurface);

      // Research Mother-Barge floating at (0, 0, 0)
      const barge = new THREE.Group();
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(9, 0.8, 5.5),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
      );
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.8, 3.0),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      cabin.position.set(-1.5, 1.3, 0);
      barge.add(deck, cabin);
      barge.position.set(0, 0.1, -6);
      worldGroup.add(barge);

      // Stepped 3D Abyssal Trench Canyon Walls (Left, Right & Back ledges)
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.92,
        flatShading: true,
      });
      let seed = 42;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

      for (let layer = 0; layer < 26; layer++) {
        const y = -layer * 4.7 - 2;
        const squeeze = 1 - (layer / 26) * 0.28; // Trench narrows deeper down!
        [-1, 1].forEach((side) => {
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(5.5 + rnd() * 3.5, 0),
            wallMat
          );
          rock.position.set(
            side * (TRENCH_HALF_W * squeeze + 4 + rnd() * 4),
            y,
            (rnd() - 0.5) * 38
          );
          rock.scale.set(1.4, 0.9, 1.8);
          worldGroup.add(rock);
        });
      }

      // Hadal Trench Seafloor at y = -121.5 (6,075 m)
      const seabed = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 120, 24, 24),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
      );
      seabed.rotation.x = -Math.PI / 2;
      seabed.position.y = MAX_TRENCH_Y - 1.5;
      worldGroup.add(seabed);

      // Bioluminescent Jellyfish & Deep-Sea Angler Orbs in Twilight & Midnight Zones
      const bioColors = [0x22d3ee, 0xe879f9, 0x34d399, 0x818cf8];
      for (let i = 0; i < 36; i++) {
        const jy = -8 - rnd() * 98;
        const col = bioColors[i % bioColors.length];
        const bell = new THREE.Mesh(
          new THREE.SphereGeometry(0.55 + rnd() * 0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.68, side: THREE.DoubleSide })
        );
        bell.position.set((rnd() - 0.5) * 48, jy, (rnd() - 0.5) * 32);
        bell.userData.baseY = jy;
        bell.userData.phase = rnd() * 6.28;
        worldGroup.add(bell);
      }

      // 4 Hydrothermal Black-Smoker Chimneys on the 6,000m Hadal Floor!
      const smokerCoords = [
        [-12, MAX_TRENCH_Y - 1.2, -4],
        [11, MAX_TRENCH_Y - 1.2, 5],
        [-4, MAX_TRENCH_Y - 1.2, 9],
        [5, MAX_TRENCH_Y - 1.2, -9],
      ];
      const chimneyMat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        emissive: 0x9a3412,
        emissiveIntensity: 0.45,
        roughness: 0.9,
      });
      smokerCoords.forEach(([sx, sy, sz]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.8, 9), chimneyMat);
        cone.position.set(sx, sy + 2.2, sz);
        const ventGlow = new THREE.PointLight(0xf97316, 4.5, 16);
        ventGlow.position.set(sx, sy + 4.8, sz);
        worldGroup.add(cone, ventGlow);
        ventParticles.push({ origin: new THREE.Vector3(sx, sy + 4.6, sz) });
      });

      // Depth Marker Buoys every 1,000m
      [1000, 2000, 3000, 4000, 5000, 6000].forEach((dm) => {
        const dy = -dm / METERS_PER_UNIT;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.6, 0.08, 8, 32),
          new THREE.MeshBasicMaterial({ color: dm >= 4000 ? 0xfb7185 : 0x38bdf8, transparent: true, opacity: 0.4 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, dy, 0);
        worldGroup.add(ring);
      });
    }
    buildTrenchWorld();

    // Create 3D Submarine Mesh (Glass Pressure Sphere + Hull + Conning Tower + Spinning Propeller + Volumetric Spotlights!)
    function createNameplate(label, colorCss) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 110;
      const ctx = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(5.2, 1.12, 1);
      sp.renderOrder = 12;

      function update(title, subtext) {
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.fillStyle = 'rgba(6, 12, 28, 0.82)';
        ctx.strokeStyle = colorCss || '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(14, 10, 484, 90, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(title).slice(0, 30), 256, 48);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 21px Consolas, monospace';
        ctx.fillText(String(subtext), 256, 82);
        tex.needsUpdate = true;
      }
      update(label, '0m • 1.0 atm');
      return { sprite: sp, tex, update };
    }

    function buildSubmarineMesh(colorCss, withSpotlights = false) {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const paintMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorCss || '#fbbf24'),
        metalness: 0.45,
        roughness: 0.3,
      });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });

      // Streamlined Pressure Hull Capsule
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 1.85, 12, 20), paintMat);
      hull.rotation.x = Math.PI / 2;
      bodyGroup.add(hull);

      // Front Acrylic / Quartz Viewport Dome
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.72, 20, 16),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.78,
          roughness: 0.1,
        })
      );
      dome.position.z = -1.1;
      bodyGroup.add(dome);

      // Conning Sail Tower
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.75, 0.95), paintMat);
      sail.position.set(0, 0.82, -0.1);
      bodyGroup.add(sail);

      // Side Dive Planes
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.55), darkMat);
      fin.position.set(0, 0, -0.2);
      bodyGroup.add(fin);

      // Rear Spinning Brass Propeller
      const propGroup = new THREE.Group();
      propGroup.position.set(0, 0, 1.72);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.68, 0.05),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
        );
        blade.rotation.z = (i * Math.PI) / 3;
        propGroup.add(blade);
      }
      bodyGroup.add(propGroup);

      // Volumetric Deep-Sea Headlight Cones!
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      [-0.42, 0.42].forEach((lx) => {
        const beamCone = new THREE.Mesh(
          new THREE.ConeGeometry(1.8, 9.5, 16, 1, true),
          coneMat
        );
        beamCone.rotation.x = Math.PI / 2;
        beamCone.position.set(lx, -0.15, -6.1);
        bodyGroup.add(beamCone);
      });

      let spotLight = null;
      if (withSpotlights) {
        spotLight = new THREE.SpotLight(0xe0f2fe, 14, 38, Math.PI / 4, 0.45, 1.1);
        spotLight.position.set(0, 0, -1.3);
        const spotTarget = new THREE.Object3D();
        spotTarget.position.set(0, -0.8, -14);
        bodyGroup.add(spotLight, spotTarget);
        spotLight.target = spotTarget;
      }

      const nameplate = createNameplate(myProfile.captainName, colorCss);
      nameplate.sprite.position.set(0, 2.15, 0);
      root.add(nameplate.sprite);

      return { root, bodyGroup, paintMat, propGroup, spotLight, nameplate };
    }

    // Local Player Submarine State
    const localSub = {
      x: 0,
      y: -1.5,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: 0,
      pitch: 0,
      ballastTrim: 0, // -100 (heavy flood/sink) .. 0 (neutral buoyancy) .. +100 (blow air/rise)
      hullTierIdx: 0,
      hullHp: 100,
      coresCollected: 0,
      maxDepthReached: 0,
      sonarCooldown: 0,
      mesh: buildSubmarineMesh(myProfile.color, true),
    };
    scene.add(localSub.mesh.root);

    // Remote Multiplayer Submarines & Optional AI Research Subs
    const peerSubs = new Map(); // id -> { id, profile, x, y, z, heading, pitch, maxDepth, cores, mesh }
    const aiSubs = [];

    function upsertPeerSub(id, profile, st) {
      let peer = peerSubs.get(id);
      if (!peer) {
        const mesh = buildSubmarineMesh(profile?.color || '#38bdf8', false);
        scene.add(mesh.root);
        peer = {
          id,
          profile: profile || { captainName: 'Diver', subName: 'Sub' },
          x: st?.x || 4,
          y: st?.y || -2,
          z: st?.z || 4,
          tx: st?.x || 4,
          ty: st?.y || -2,
          tz: st?.z || 4,
          heading: st?.heading || 0,
          pitch: st?.pitch || 0,
          depthM: st?.depthM || 0,
          cores: st?.cores || 0,
          mesh,
        };
        peerSubs.set(id, peer);
      }
      if (profile) {
        peer.profile = profile;
        peer.mesh.paintMat.color.set(profile.color || '#38bdf8');
      }
      if (st) {
        peer.tx = st.x;
        peer.ty = st.y;
        peer.tz = st.z;
        peer.heading = st.heading || 0;
        peer.pitch = st.pitch || 0;
        peer.depthM = st.depthM || 0;
        peer.cores = st.cores || 0;
        peer.mesh.nameplate.update(
          `🫧 ${peer.profile.captainName || 'Diver'}`,
          `${peer.depthM}m • ${peer.cores} Cores`
        );
      }
    }

    function removePeerSub(id) {
      const peer = peerSubs.get(id);
      if (!peer) return;
      scene.remove(peer.mesh.root);
      peer.mesh.nameplate.tex.dispose();
      peerSubs.delete(id);
    }

    // Spawn 3D Sonar Wave Ring
    function triggerSonarWave(origin, colorHex = 0x22d3ee, broadcast = false) {
      sound.tone(1280, 0.32, 'sine', 0.14, 880);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1, 20, 16),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          wireframe: true,
          transparent: true,
          opacity: 0.78,
        })
      );
      sphere.position.copy(origin);
      scene.add(sphere);
      sonarWaves.push({ mesh: sphere, age: 0 });

      if (broadcast && mpRoom) {
        mpRoom.sendEvent('sonar', { x: origin.x, y: origin.y, z: origin.z });
        // Highlight nearest uncollected core!
        let nearest = null;
        let bestD = Infinity;
        for (const c of collectibleCores) {
          if (c.collected) continue;
          const d = c.mesh.position.distanceTo(origin);
          if (d < bestD) {
            bestD = d;
            nearest = c;
          }
        }
        if (nearest) {
          const dm = depthMetersFromY(nearest.mesh.position.y);
          showAlert(`📡 Sonar Echo: Research Core detected at ${dm}m depth (${Math.round(bestD * 50)}m range)!`, '#22d3ee');
        }
      }
    }

    // Connect to Universal 100-Game Multiplayer Hub!
    const mpRoom = createMultiplayerRoom({
      gameId: 'submarine-explorer',
      roomId: 'abyss-global',
      maxPlayers: 16,
      initialProfile: myProfile,
      initialState: { x: 0, y: -1.5, z: 0, heading: 0, pitch: 0, depthM: 75, cores: 0 },
      onStatusChange: () => updateRosterDom(),
      onPeersChange: (peerList) => {
        const activeIds = new Set(peerList.map((p) => p.id));
        for (const existingId of Array.from(peerSubs.keys())) {
          if (!activeIds.has(existingId)) removePeerSub(existingId);
        }
        for (const p of peerList) {
          upsertPeerSub(p.id, p.profile, p.state);
        }
        updateRosterDom();
      },
      onPeerState: (id, st, prof) => {
        upsertPeerSub(id, prof, st);
      },
      onEvent: (kind, payload) => {
        if (kind === 'sonar' && payload) {
          triggerSonarWave(new THREE.Vector3(payload.x, payload.y, payload.z), 0x38bdf8, false);
        }
      },
      onError: (err) => {
        showAlert(`⚠️ ${err.message || 'Multiplayer notice'}`, '#fb7185');
      },
    });

    function spawnCollectibleCores(mode) {
      collectibleCores.forEach((c) => {
        worldGroup.remove(c.mesh);
        c.mesh.geometry.dispose();
        c.mesh.material.dispose();
      });
      collectibleCores = [];

      const count = mode === 'race' ? 5 : 14;
      for (let i = 0; i < count; i++) {
        const y =
          mode === 'race'
            ? MAX_TRENCH_Y + 2.5 + (i % 3) * 3.5
            : -4 - (i / (count - 1)) * (Math.abs(MAX_TRENCH_Y) - 6);
        const angle = i * 2.15;
        const rad = 5 + (i % 4) * 5.5;
        const x = Math.cos(angle) * rad;
        const z = Math.sin(angle) * rad * 0.75;

        const col = y < -80 ? 0xfb7185 : y < -25 ? 0xe879f9 : 0x34d399;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.75, 0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.95,
            roughness: 0.15,
          })
        );
        orb.position.set(x, y, z);
        worldGroup.add(orb);
        collectibleCores.push({ mesh: orb, baseY: y, collected: false });
      }
    }

    function spawnAiDiver() {
      if (aiSubs.length >= 3) return;
      const names = ['RV-Trieste', 'DeepSea-9', 'Kraken-Scout'];
      const cols = ['#22d3ee', '#e879f9', '#4ade80'];
      const idx = aiSubs.length;
      const mesh = buildSubmarineMesh(cols[idx % cols.length], false);
      scene.add(mesh.root);
      aiSubs.push({
        name: names[idx % names.length],
        x: (idx - 1) * 9,
        y: -8 - idx * 18,
        z: -6,
        targetY: -35 - idx * 32,
        phase: idx * 2.1,
        mesh,
      });
      sound.pop(580);
      updateRosterDom();
    }

    // Keyboard Input
    const keys = new Set();
    const onKeyDown = (e) => {
      if (e.target.closest?.('input, select, textarea')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (e.code === 'KeyF' && localSub.sonarCooldown <= 0) {
        localSub.sonarCooldown = 1.8;
        triggerSonarWave(new THREE.Vector3(localSub.x, localSub.y, localSub.z), 0x22d3ee, true);
      }
    };
    const onKeyUp = (e) => keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function updateRosterDom() {
      const statusEl = hud.querySelector('#sub-net-status');
      if (statusEl) {
        const st = mpRoom.getStatus();
        const totalSubs = 1 + peerSubs.size + aiSubs.length;
        const roomLabel = mpRoom.getRoomId();
        statusEl.textContent =
          st === 'online'
            ? `🟢 Live Ocean (${roomLabel}) • ${totalSubs} Sub${totalSubs === 1 ? '' : 's'}`
            : st === 'local-tabs'
              ? `🟢 Multi-Tab Sync • ${totalSubs} Sub${totalSubs === 1 ? '' : 's'}`
              : `🟡 Solo Trench Mode • ${totalSubs} Sub${totalSubs === 1 ? '' : 's'}`;
      }

      const boardEl = hud.querySelector('#sub-leaderboard');
      if (!boardEl) return;
      const entries = [
        {
          name: `${myProfile.captainName} (You)`,
          depth: localSub.maxDepthReached,
          cores: localSub.coresCollected,
          color: myProfile.color,
        },
        ...Array.from(peerSubs.values()).map((p) => ({
          name: p.profile?.captainName || 'Diver',
          depth: p.depthM || 0,
          cores: p.cores || 0,
          color: p.profile?.color || '#38bdf8',
        })),
        ...aiSubs.map((a) => ({
          name: `🤖 ${a.name}`,
          depth: depthMetersFromY(a.y),
          cores: 2,
          color: '#22d3ee',
        })),
      ].sort((a, b) => b.depth - a.depth);

      boardEl.innerHTML = '';
      entries.slice(0, 5).forEach((item) => {
        const row = document.createElement('div');
        row.className = 'telemetry-row';
        const left = document.createElement('span');
        left.textContent = item.name;
        left.style.color = item.color;
        left.style.fontWeight = '800';
        const right = document.createElement('span');
        right.textContent = `${item.depth}m • ${item.cores}💎`;
        row.append(left, right);
        boardEl.appendChild(row);
      });
    }

    function renderHud() {
      const m = MODES[currentModeIdx];
      const isSandbox = m.mode === 'sandbox';
      const tier = HULL_TIERS[localSub.hullTierIdx];

      hud.innerHTML = `
        <!-- LEFT PANEL: Hydrostatic Pressure Telemetry & Ballast Buoyancy -->
        <div class="hud-panel" style="width:min(325px, 92dvw)">
          <h2>🌊 Submarine Pressure Lab</h2>
          <p class="hud-desc" style="margin-bottom:0.5rem;">${m.desc}</p>

          <div class="telemetry-box">
            <div class="telemetry-row"><span>Zone:</span><span id="sub-zone">☀️ Sunlight</span></div>
            <div class="telemetry-row"><span>Ocean Depth (d):</span><span id="sub-depth">0 m</span></div>
            <div class="telemetry-row"><span>Water Pressure (P):</span><span id="sub-press">1.0 atm</span></div>
            <div class="telemetry-row"><span>Hull Crush Limit:</span><span id="sub-limit">${tier.maxDepthM} m</span></div>
            <div class="telemetry-row"><span>Research Cores:</span><span id="sub-cores">${localSub.coresCollected} 💎</span></div>
            <div style="margin-top:0.35rem;">
              <div class="telemetry-row"><span>Hull Integrity:</span><span id="sub-hp-txt">100%</span></div>
              <progress class="hull-bar" id="sub-hp-bar" max="100" value="100" aria-label="Submarine hull integrity"></progress>
            </div>
          </div>

          <div class="control-group" style="margin-top:0.5rem;">
            <label class="control-label" for="sub-ballast">
              <span>⚖️ Ballast Buoyancy Trim</span>
              <span class="control-val" id="sub-ballast-val">${localSub.ballastTrim}%</span>
            </label>
            <input type="range" id="sub-ballast" min="-100" max="100" step="5" value="${localSub.ballastTrim}" />
            <div style="display:flex;justify-content:space-between;font-size:0.68rem;color:#94a3b8;">
              <span>Flood (Sink)</span><span>Neutral (0%)</span><span>Blow Air (Rise)</span>
            </div>
          </div>

          ${
            isSandbox
              ? `<div class="chip-grid" role="group" aria-label="Select submarine hull material">
                  ${HULL_TIERS.map(
                    (h, idx) =>
                      `<button type="button" class="chip-btn ${localSub.hullTierIdx === idx ? 'active' : ''}" data-hull="${idx}">T${h.tier}: ${h.maxDepthM}m</button>`
                  ).join('')}
                </div>`
              : `<div style="font-size:0.76rem;color:#34d399;font-weight:700;">
                  Current Hull: <strong>${tier.name}</strong> (Collect cores to auto-upgrade!)
                </div>`
          }
        </div>

        <!-- RIGHT PANEL: Controls, Sonar & Multiplayer Dive Crew -->
        <div class="hud-panel" style="width:min(325px, 92dvw)">
          <h2>🧭 Helm &amp; Dive Crew</h2>

          <div class="controls-list">
            <div class="ctrl-row"><span>🚤 <strong>Thrust / Steer</strong></span><span><kbd class="keycap">W A S D</kbd> or <kbd class="keycap">Arrows</kbd></span></div>
            <div class="ctrl-row"><span>⬇️ <strong>Dive Deeper</strong></span><span><kbd class="keycap">Shift</kbd> or <kbd class="keycap">C</kbd></span></div>
            <div class="ctrl-row"><span>⬆️ <strong>Surface / Blow Air</strong></span><span><kbd class="keycap">Space</kbd></span></div>
            <div class="ctrl-row"><span>📡 <strong>3D Sonar Ping</strong></span><span><kbd class="keycap">F</kbd></span></div>
          </div>

          <div class="btn-row" style="margin-top:0.45rem;">
            <button type="button" class="primary-btn" id="sub-sonar-btn">📡 [F] Ping 3D Sonar</button>
            <button type="button" class="secondary-btn" id="sub-surface-btn">⬆️ Surface</button>
          </div>

          <div class="sparring-box" style="margin-top:0.55rem;">
            <div class="sparring-title">
              <span id="sub-net-status">🟢 Connecting...</span>
            </div>
            <div id="sub-leaderboard" style="font-family:var(--font-mono);font-size:0.75rem;margin-bottom:0.45rem;"></div>

            <div style="display:flex;gap:0.35rem;margin-bottom:0.35rem;">
              <input
                type="text"
                id="sub-captain-in"
                maxlength="16"
                placeholder="Captain Name"
                autocorrect="off"
                autocapitalize="none"
                spellcheck="false"
                aria-label="Captain callsign"
                style="flex:1;padding:0.35rem 0.5rem;border-radius:7px;border:1px solid #475569;background:#0b1020;color:#fff;font-size:0.8rem;"
              />
              <button type="button" class="chip-btn" id="sub-host-code-btn" title="Create private 4-letter dive room">🔒 Room Code</button>
            </div>
            <div style="display:flex;gap:0.35rem;">
              <input
                type="text"
                id="sub-join-code-in"
                maxlength="6"
                placeholder="4-Letter Code"
                autocorrect="off"
                autocapitalize="characters"
                spellcheck="false"
                aria-label="Join 4-letter dive room code"
                style="width:110px;padding:0.35rem 0.5rem;border-radius:7px;border:1px solid #475569;background:#0b1020;color:#fff;font-size:0.8rem;text-transform:uppercase;"
              />
              <button type="button" class="chip-btn" id="sub-join-btn">Join</button>
              <button type="button" class="chip-btn" id="sub-add-ai-btn">+ 🤖 AI Sub</button>
            </div>
          </div>
        </div>

        <div class="hud-toast">Every 10 meters of ocean depth adds +1 Atmosphere (14.7 PSI) of crushing pressure!</div>
      `;

      const capIn = hud.querySelector('#sub-captain-in');
      capIn.value = myProfile.captainName;
      capIn.addEventListener('change', () => {
        const clean = capIn.value.trim().slice(0, 16) || savedCallsign;
        myProfile.captainName = clean;
        sessionStorage.setItem('asherfun_sub_captain', clean);
        mpRoom.updateProfile(myProfile);
        updateRosterDom();
      });

      wireRangeSliders(hud);
      const bSlider = hud.querySelector('#sub-ballast');
      const bVal = hud.querySelector('#sub-ballast-val');
      bSlider.addEventListener('input', () => {
        localSub.ballastTrim = Number(bSlider.value);
        bVal.textContent = `${localSub.ballastTrim > 0 ? '+' : ''}${localSub.ballastTrim}%`;
      });

      hud.querySelectorAll('[data-hull]').forEach((btn) => {
        btn.addEventListener('click', () => {
          localSub.hullTierIdx = Number(btn.dataset.hull);
          localSub.hullHp = 100;
          localSub.mesh.paintMat.color.setHex(HULL_TIERS[localSub.hullTierIdx].color);
          sound.pop(640);
          renderHud();
        });
      });

      hud.querySelector('#sub-sonar-btn').addEventListener('click', () => {
        if (localSub.sonarCooldown <= 0) {
          localSub.sonarCooldown = 1.8;
          triggerSonarWave(new THREE.Vector3(localSub.x, localSub.y, localSub.z), 0x22d3ee, true);
        }
      });

      hud.querySelector('#sub-surface-btn').addEventListener('click', () => {
        localSub.ballastTrim = 80;
        bSlider.value = '80';
        bSlider.style.setProperty('--control-value', '80');
        bVal.textContent = '+80%';
        sound.pop(520);
      });

      hud.querySelector('#sub-host-code-btn').addEventListener('click', () => {
        mpRoom.createPrivateRoom();
        showAlert('🔒 Creating private 4-letter Dive Crew room...', '#fbbf24');
      });

      hud.querySelector('#sub-join-btn').addEventListener('click', () => {
        const code = hud.querySelector('#sub-join-code-in').value.trim();
        if (code) mpRoom.joinPrivateRoom(code);
      });

      hud.querySelector('#sub-add-ai-btn').addEventListener('click', spawnAiDiver);

      updateRosterDom();
    }

    function loadMode(idx) {
      currentModeIdx = idx;
      const mode = MODES[idx].mode;
      localSub.x = 0;
      localSub.y = -1.5;
      localSub.z = 0;
      localSub.vx = 0;
      localSub.vy = 0;
      localSub.vz = 0;
      localSub.ballastTrim = 0;
      localSub.hullHp = 100;
      localSub.coresCollected = 0;
      localSub.maxDepthReached = 0;
      localSub.hullTierIdx = mode === 'race' ? 3 : 0;
      localSub.mesh.paintMat.color.setHex(HULL_TIERS[localSub.hullTierIdx].color);

      spawnCollectibleCores(mode);
      renderHud();
    }

    let netTimer = 0;
    let creakTimer = 0;
    let wonCurrentMode = false;

    stage.onTick((dt, elapsed) => {
      if (localSub.sonarCooldown > 0) localSub.sonarCooldown = Math.max(0, localSub.sonarCooldown - dt);

      const tier = HULL_TIERS[localSub.hullTierIdx];
      let thrust = 0;
      let turn = 0;
      let vertThrust = 0;

      if (keys.has('KeyW') || keys.has('ArrowUp')) thrust += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) thrust -= 0.7;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) turn += 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) turn -= 1;
      if (keys.has('Space')) vertThrust += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC')) vertThrust -= 1;

      localSub.heading += turn * 2.1 * dt;
      const fwdX = -Math.sin(localSub.heading);
      const fwdZ = -Math.cos(localSub.heading);

      localSub.vx += fwdX * thrust * tier.speed * dt;
      localSub.vz += fwdZ * thrust * tier.speed * dt;

      // Archimedes Buoyancy Force (ballastTrim in [-100, +100]) + vertical thrusters!
      const buoyancyAccel = (localSub.ballastTrim / 100) * 6.5 + vertThrust * 9.5;
      localSub.vy += buoyancyAccel * dt;

      // Hydrodynamic Water Drag
      const drag = Math.pow(0.18, dt);
      localSub.vx *= drag;
      localSub.vz *= drag;
      localSub.vy *= Math.pow(0.24, dt);

      localSub.x = THREE.MathUtils.clamp(localSub.x + localSub.vx * dt, -TRENCH_HALF_W + 4, TRENCH_HALF_W - 4);
      localSub.z = THREE.MathUtils.clamp(localSub.z + localSub.vz * dt, -26, 26);
      localSub.y = THREE.MathUtils.clamp(localSub.y + localSub.vy * dt, MAX_TRENCH_Y, -0.4);

      const depthM = depthMetersFromY(localSub.y);
      if (depthM > localSub.maxDepthReached) localSub.maxDepthReached = depthM;
      const pressAtm = pressureAtmAtDepth(depthM);

      // Update Depth-Dependent Ocean Color & Sunlight Attenuation!
      const darkFactor = THREE.MathUtils.clamp(depthM / 2200, 0, 1);
      const waterColor = new THREE.Color(0x0b7285).lerp(new THREE.Color(0x030613), darkFactor);
      scene.background.copy(waterColor);
      if (scene.fog) {
        scene.fog.color.copy(waterColor);
        scene.fog.density = 0.011 + darkFactor * 0.016;
      }
      oceanAmbient.intensity = THREE.MathUtils.lerp(0.95, 0.14, darkFactor);
      stage.dirLight.intensity = THREE.MathUtils.lerp(1.25, 0.08, darkFactor);

      // Hydrostatic Over-Pressure Hull Stress & Implosion Check!
      if (depthM > tier.maxDepthM) {
        const overRatio = (depthM - tier.maxDepthM) / 600;
        localSub.hullHp = Math.max(0, localSub.hullHp - (12 + overRatio * 28) * dt);
        creakTimer -= dt;
        if (creakTimer <= 0) {
          creakTimer = 0.85;
          sound.snap();
          showAlert(
            `🚨 CRUSH DEPTH WARNING! ${pressAtm.toFixed(0)} atm exceeds ${tier.name} rating (${tier.maxDepthM}m)! Ascend!`,
            '#fb7185'
          );
        }

        if (localSub.hullHp <= 0) {
          // IMPLOSION!
          sound.boom(1.5);
          stage.spawnBurst(new THREE.Vector3(localSub.x, localSub.y, localSub.z), 0x38bdf8, 42, 14);
          showAlert(
            `💥 HULL IMPLOSION AT ${depthM}m (${pressAtm.toFixed(0)} atm)! Emergency Rescue Pod lifted you to 0m!`,
            '#fb7185'
          );
          localSub.y = -1.5;
          localSub.vx = localSub.vy = localSub.vz = 0;
          localSub.ballastTrim = 0;
          localSub.hullHp = 100;
          renderHud();
        }
      } else if (localSub.hullHp < 100) {
        localSub.hullHp = Math.min(100, localSub.hullHp + 8 * dt);
      }

      // Spin propeller & tilt sub pitch with vertical speed
      localSub.mesh.propGroup.rotation.z += (2 + Math.abs(thrust) * 14 + Math.abs(vertThrust) * 8) * dt;
      localSub.pitch += (THREE.MathUtils.clamp(localSub.vy * 0.08, -0.45, 0.45) - localSub.pitch) * Math.min(1, dt * 6);
      localSub.mesh.root.position.set(localSub.x, localSub.y, localSub.z);
      localSub.mesh.root.rotation.y = localSub.heading;
      localSub.mesh.bodyGroup.rotation.x = localSub.pitch;
      localSub.mesh.nameplate.update(
        `🫧 ${myProfile.captainName}`,
        `${depthM}m • ${pressAtm.toFixed(0)} atm`
      );

      // Collect Abyssal Research Cores & Auto-Upgrade Submarine Hull!
      for (const core of collectibleCores) {
        if (core.collected) continue;
        core.mesh.rotation.y = elapsed * 1.8;
        core.mesh.position.y = core.baseY + Math.sin(elapsed * 2.4 + core.baseY) * 0.25;

        const d = core.mesh.position.distanceTo(localSub.mesh.root.position);
        if (d < 2.35) {
          core.collected = true;
          core.mesh.visible = false;
          localSub.coresCollected++;
          sound.pop(820);
          stage.spawnBurst(core.mesh.position, 0x34d399, 22, 8);

          // Check Hull Tier Unlock in Expedition Mode!
          if (MODES[currentModeIdx].mode === 'expedition') {
            for (let tIdx = HULL_TIERS.length - 1; tIdx > localSub.hullTierIdx; tIdx--) {
              if (localSub.coresCollected >= HULL_TIERS[tIdx].coresNeeded) {
                localSub.hullTierIdx = tIdx;
                localSub.hullHp = 100;
                localSub.mesh.paintMat.color.setHex(HULL_TIERS[tIdx].color);
                sound.win();
                showAlert(
                  `🔧 HULL UPGRADED: ${HULL_TIERS[tIdx].name}! Rated to ${HULL_TIERS[tIdx].maxDepthM}m!`,
                  '#34d399'
                );
                renderHud();
                break;
              }
            }
          }

          // Check Hadal 6,000m Expedition / Race Victory!
          const remaining = collectibleCores.filter((c) => !c.collected).length;
          if (!wonCurrentMode && (remaining === 0 || (depthM >= 5600 && localSub.coresCollected >= 5))) {
            wonCurrentMode = true;
            sound.win();
            api.onWin({
              levelIndex: currentModeIdx,
              title: '🌋 Challenger Deep Explorer!',
              message: `You conquered ${localSub.maxDepthReached}m depth (${pressureAtmAtDepth(localSub.maxDepthReached).toFixed(0)} atm) and recovered ${localSub.coresCollected} Abyssal Cores!`,
              stats: [
                `Max Depth: ${localSub.maxDepthReached}m`,
                `Peak Pressure: ${pressureAtmAtDepth(localSub.maxDepthReached).toFixed(0)} atm`,
                `Cores: ${localSub.coresCollected}`,
              ],
            });
          }
        }
      }

      // Animate Remote Peer Submarines
      for (const peer of peerSubs.values()) {
        peer.x += (peer.tx - peer.x) * Math.min(1, dt * 10);
        peer.y += (peer.ty - peer.y) * Math.min(1, dt * 10);
        peer.z += (peer.tz - peer.z) * Math.min(1, dt * 10);
        peer.mesh.root.position.set(peer.x, peer.y, peer.z);
        peer.mesh.root.rotation.y = peer.heading;
        peer.mesh.bodyGroup.rotation.x = peer.pitch;
        peer.mesh.propGroup.rotation.z += dt * 9;
      }

      // Animate AI Research Submarines
      aiSubs.forEach((ai) => {
        ai.phase += dt * 0.55;
        ai.x = Math.sin(ai.phase) * 14;
        ai.z = Math.cos(ai.phase * 0.8) * 10;
        ai.y += (ai.targetY + Math.sin(ai.phase * 0.5) * 12 - ai.y) * dt * 0.5;
        ai.mesh.root.position.set(ai.x, ai.y, ai.z);
        ai.mesh.root.rotation.y = -ai.phase - Math.PI / 2;
        ai.mesh.propGroup.rotation.z += dt * 10;
        const dm = depthMetersFromY(ai.y);
        ai.mesh.nameplate.update(`🤖 ${ai.name}`, `${dm}m • ${pressureAtmAtDepth(dm).toFixed(0)} atm`);
      });

      // Animate Expanding 3D Sonar Spheres
      for (let i = sonarWaves.length - 1; i >= 0; i--) {
        const sw = sonarWaves[i];
        sw.age += dt;
        const p = sw.age / 1.35;
        if (p >= 1) {
          scene.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          sw.mesh.material.dispose();
          sonarWaves.splice(i, 1);
        } else {
          sw.mesh.scale.setScalar(1 + p * 26);
          sw.mesh.material.opacity = 0.78 * (1 - p);
        }
      }

      // Hydrothermal Black-Smoker Plume Sparks when near the Trench Floor
      if (localSub.y < -85 && Math.random() < dt * 6) {
        const v = ventParticles[Math.floor(Math.random() * ventParticles.length)];
        stage.spawnBurst(v.origin, 0xf97316, 4, 4.5);
      }

      // Smooth 3D Follow Camera behind Submarine
      const camX = localSub.x + Math.sin(localSub.heading) * 14;
      const camZ = localSub.z + Math.cos(localSub.heading) * 14;
      camera.position.lerp(new THREE.Vector3(camX, localSub.y + 4.2, camZ), Math.min(1, dt * 4.5));
      controls.target.lerp(new THREE.Vector3(localSub.x, localSub.y, localSub.z), Math.min(1, dt * 8));

      // Update Live Telemetry DOM
      const zEl = hud.querySelector('#sub-zone');
      const dEl = hud.querySelector('#sub-depth');
      const pEl = hud.querySelector('#sub-press');
      const lEl = hud.querySelector('#sub-limit');
      const cEl = hud.querySelector('#sub-cores');
      const hpTxt = hud.querySelector('#sub-hp-txt');
      const hpBar = hud.querySelector('#sub-hp-bar');
      if (zEl) zEl.textContent = zoneNameAtDepth(depthM).split(' (')[0];
      if (dEl) dEl.textContent = `${depthM.toLocaleString()} m`;
      if (pEl) {
        pEl.textContent = `${pressAtm.toFixed(1)} atm`;
        pEl.style.color = depthM > tier.maxDepthM ? '#fb7185' : '#34d399';
      }
      if (lEl) lEl.textContent = `${tier.maxDepthM.toLocaleString()} m`;
      if (cEl) cEl.textContent = `${localSub.coresCollected} 💎`;
      if (hpTxt) hpTxt.textContent = `${Math.round(localSub.hullHp)}%`;
      if (hpBar) {
        hpBar.value = Math.round(localSub.hullHp);
        hpBar.style.setProperty(
          '--progress-bar-fill',
          localSub.hullHp > 55 ? '#34d399' : localSub.hullHp > 25 ? '#fbbf24' : '#fb7185'
        );
      }

      // Broadcast 20Hz Multiplayer Submarine State
      netTimer += dt;
      if (netTimer >= 0.05) {
        netTimer = 0;
        mpRoom.sendState({
          x: Number(localSub.x.toFixed(2)),
          y: Number(localSub.y.toFixed(2)),
          z: Number(localSub.z.toFixed(2)),
          heading: Number(localSub.heading.toFixed(2)),
          pitch: Number(localSub.pitch.toFixed(2)),
          depthM,
          cores: localSub.coresCollected,
        });
        updateRosterDom();
      }
    });

    loadMode(currentModeIdx);

    return {
      setLevel(idx) {
        wonCurrentMode = false;
        loadMode(idx);
      },
      dispose() {
        clearTimeout(bannerTimer);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        mpRoom.dispose();
        peerSubs.forEach((_, id) => removePeerSub(id));
        banner.remove();
        hud.remove();
        stage.dispose();
      },
    };
  },
};
