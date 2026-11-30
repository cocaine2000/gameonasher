import { createStage, wireRangeSliders } from '../utils/threeHelpers.js';
import { sound } from '../utils/audio.js';

// Exact 1/6 of Earth's 9.81 m/s² gravity!
const MOON_GRAVITY = 1.625;
const ARENA_HALF = 68;
const STAT_BUDGET = 26;

const BOT_PRESETS = {
  viper: {
    botName: 'Viper-Lance',
    combatType: 'offence',
    color: '#fb7185',
    stats: { range: 7, weight: 4, height: 4, balance: 6 },
    desc: 'Low-CoG Plasma Striker • Fast & deadly against Grab bots!',
  },
  titan: {
    botName: 'Bastion-Titan',
    combatType: 'defence',
    color: '#38bdf8',
    stats: { range: 5, weight: 9, height: 6, balance: 6 },
    desc: 'Heavy 1,250kg Dome Tank • Reflects Offence attacks!',
  },
  mantis: {
    botName: 'Claw-Mantis',
    combatType: 'grab',
    color: '#fbbf24',
    stats: { range: 9, weight: 6, height: 8, balance: 3 },
    desc: 'Tall Long-Reach Grappler • Rips Defence shields & throws in 1/6g!',
  },
  equinox: {
    botName: 'Equinox-Tri',
    combatType: 'balance',
    color: '#34d399',
    stats: { range: 6, weight: 6, height: 6, balance: 8 },
    desc: 'Equal 33% Offence / 33% Defence / 33% Grab • Gyro Master!',
  },
};

const TYPE_META = {
  offence: { label: '🔥 Offence', icon: '🔥', hex: 0xfb7185, css: '#fb7185', vec: [1, 0, 0] },
  defence: { label: '🛡️ Defence', icon: '🛡️', hex: 0x38bdf8, css: '#38bdf8', vec: [0, 1, 0] },
  grab: { label: '🧲 Grab', icon: '🧲', hex: 0xfbbf24, css: '#fbbf24', vec: [0, 0, 1] },
  balance: {
    label: '⚖️ Balance (1/3 Each)',
    icon: '⚖️',
    hex: 0x34d399,
    css: '#34d399',
    vec: [1 / 3, 1 / 3, 1 / 3],
  },
};

const MODES = [
  {
    name: '1. 🌐 Live Moon Arena (LAN / Multi-Tab)',
    mode: 'online',
    desc: 'Open this URL in multiple browser tabs or Wi-Fi laptops! Each user commands their own named Moon Rover in 1/6g!',
  },
  {
    name: '2. 🎮 2-Player Keyboard Duel',
    mode: 'duel2p',
    desc: 'Same-screen 2-Player Battle! P1 (WASD + 1/2/3 + Space) vs P2 (Arrows + J/K/L + Enter). First to 3 KOs wins!',
  },
  {
    name: '3. 🏆 4-Bot Lunar Championship',
    mode: 'rumble',
    desc: 'Your personal Rover vs 3 Specialist Rival Pilots across the Moon craters! First to 4 KOs takes the trophy.',
  },
];

// Sculpted Open Lunar Terrain Craters
const CRATERS = [
  { x: 0, z: 0, r: 17, depth: 3.2, rim: 1.35 },
  { x: -28, z: -22, r: 13, depth: 2.8, rim: 1.2 },
  { x: 30, z: -20, r: 14, depth: 3.0, rim: 1.3 },
  { x: -26, z: 26, r: 12, depth: 2.5, rim: 1.1 },
  { x: 27, z: 25, r: 15, depth: 3.1, rim: 1.35 },
];

function getLunarHeight(x, z) {
  // Multi-octave rolling Mare regolith hills
  let h =
    Math.sin(x * 0.055) * Math.cos(z * 0.055) * 1.45 +
    Math.sin(x * 0.13 + 1.2) * Math.sin(z * 0.11) * 0.55;

  // Sculpted impact craters with raised ejecta rims (great 1/6g launch ramps!)
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.38) {
      const u = d / c.r;
      if (u < 1.0) {
        // Parabolic crater bowl + rim rise at u=1
        h -= c.depth * (1 - u * u);
        h += c.rim * Math.pow(u, 3);
      } else {
        // Outer ejecta slope tapering down
        const t = (u - 1.0) / 0.38;
        h += c.rim * (1 - t * t);
      }
    }
  }

  // Outer perimeter highland ridge so rovers stay inside the open basin
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > ARENA_HALF - 10) {
    const e = (edgeDist - (ARENA_HALF - 10)) / 10;
    h += e * e * 5.5;
  }
  return h;
}

/**
 * Exact Combat Triangle Vector Multiplier:
 * Grab > Defence, Offence > Grab, Defence > Offence, Balance = (1/3, 1/3, 1/3)
 */
function getBotTypeAdvantage(attType, defType) {
  const a = TYPE_META[attType]?.vec || TYPE_META.balance.vec;
  const b = TYPE_META[defType]?.vec || TYPE_META.balance.vec;
  // adv in [-1, +1]; 0 for Balance vs anything!
  const adv =
    a[0] * b[2] - a[2] * b[0] + // Offence beats Grab
    (a[2] * b[1] - a[1] * b[2]) + // Grab beats Defence
    (a[1] * b[0] - a[0] * b[1]); // Defence beats Offence
  return { adv, mult: 1 + adv * 0.28 };
}

function loadSavedProfile(slotKey, fallbackName, presetKey) {
  try {
    // Use sessionStorage per tab so two tabs on the same PC get independent Pilots!
    const raw = sessionStorage.getItem(slotKey) || localStorage.getItem(slotKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.stats) return parsed;
    }
  } catch {
    // ignore
  }
  const preset = BOT_PRESETS[presetKey];
  return {
    pilotName: fallbackName,
    botName: preset.botName,
    combatType: preset.combatType,
    color: preset.color,
    stats: { ...preset.stats },
  };
}

function saveProfile(slotKey, profile) {
  try {
    const str = JSON.stringify(profile);
    sessionStorage.setItem(slotKey, str);
    localStorage.setItem(slotKey, str);
  } catch {
    // ignore
  }
}

export const lunarBotWarsGame = {
  id: 'lunar-bot-wars',
  levels: MODES.map((m) => m.name),

  mount(container, api) {
    const stage = createStage(container, {
      background: 0x03050a,
      cameraPos: [0, 18, 30],
      fov: 52,
      enableOrbit: true,
      stars: true,
      fog: false,
    });
    const { THREE, scene, camera, controls } = stage;

    // Sharper sunlight for dramatic crisp lunar shadows
    stage.dirLight.intensity = 2.1;
    stage.dirLight.position.set(42, 55, -35);
    stage.dirLight.shadow.camera.left = -65;
    stage.dirLight.shadow.camera.right = 65;
    stage.dirLight.shadow.camera.top = 65;
    stage.dirLight.shadow.camera.bottom = -65;
    stage.dirLight.shadow.camera.far = 160;

    let currentModeIdx = api.currentLevel || 0;
    const myClientId =
      sessionStorage.getItem('asherfun_lunar_cid') ||
      `pilot-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem('asherfun_lunar_cid', myClientId);

    const randomCallsign = `Astro-${Math.floor(10 + Math.random() * 89)}`;
    let p1Profile = loadSavedProfile('asherfun_lunar_p1', randomCallsign, 'equinox');
    let p2Profile = loadSavedProfile('asherfun_lunar_p2', 'Player 2', 'viper');

    // UI Overlays + Customizer Native <dialog>
    const hud = document.createElement('div');
    hud.className = 'hud-overlay';
    container.appendChild(hud);

    const clashBanner = document.createElement('div');
    clashBanner.className = 'clash-banner';
    clashBanner.setAttribute('role', 'status');
    clashBanner.setAttribute('aria-live', 'polite');
    clashBanner.hidden = true;
    container.appendChild(clashBanner);
    let clashBannerTimer = null;

    function showClashCallout(text, borderColor = '#fbbf24') {
      clashBanner.textContent = text;
      clashBanner.style.borderColor = borderColor;
      clashBanner.hidden = false;
      clearTimeout(clashBannerTimer);
      clashBannerTimer = setTimeout(() => {
        clashBanner.hidden = true;
      }, 2300);
    }

    // Bot Hangar Native Modal Dialog (compliant with `dialog`, `light-dismiss-a-dialog`, `forms`)
    const hangarDialog = document.createElement('dialog');
    hangarDialog.id = 'lunar-hangar-dialog';
    hangarDialog.setAttribute('closedby', 'any');
    hangarDialog.setAttribute('aria-labelledby', 'lunar-hangar-title');
    container.appendChild(hangarDialog);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      hangarDialog.addEventListener('click', (event) => {
        if (event.target !== hangarDialog) return;
        const rect = hangarDialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) hangarDialog.close();
      });
    }

    // Build 3D Open Lunar Environment (Moon Terrain + Earth in Sky + Jump Pads + Boulders)
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    function buildMoonWorld() {
      const segs = 96;
      const size = ARENA_HALF * 2;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const vy = getLunarHeight(vx, vz);
        pos.setY(i, vy);

        // Regolith shading: darker mare basins, lighter highland crater rims
        const shade = THREE.MathUtils.clamp(0.32 + (vy + 2.5) * 0.065, 0.18, 0.62);
        colors[i * 3] = shade;
        colors[i * 3 + 1] = shade * 1.02;
        colors[i * 3 + 2] = shade * 1.08;
      }
      geo.computeVertexNormals();
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const moonMesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.05,
        })
      );
      moonMesh.receiveShadow = true;
      envGroup.add(moonMesh);

      // Sunlit Blue Earth + Atmosphere hanging over the lunar horizon!
      const earthGroup = new THREE.Group();
      earthGroup.position.set(-75, 46, -120);
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(14, 36, 36),
        new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.35,
          roughness: 0.5,
        })
      );
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(14.35, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0x93c5fd, wireframe: true, transparent: true, opacity: 0.22 })
      );
      earthGroup.add(earth, clouds);
      envGroup.add(earthGroup);

      // Lunar Basalt Boulders
      const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
      const rockCoords = [
        [-15, -8],
        [16, 11],
        [-36, 6],
        [38, -5],
        [6, -34],
        [-8, 35],
        [-42, -38],
        [42, 38],
      ];
      rockCoords.forEach(([rx, rz], idx) => {
        const rock = new THREE.Mesh(rockGeo, rockMat);
        const s = 0.8 + (idx % 3) * 0.45;
        rock.scale.set(s * 1.2, s * 0.85, s);
        rock.position.set(rx, getLunarHeight(rx, rz) + s * 0.4, rz);
        rock.castShadow = true;
        rock.receiveShadow = true;
        envGroup.add(rock);
      });

      // 4 Low-Gravity Boost & Hull Repair Pads
      const padPositions = [
        [-20, 0],
        [20, 0],
        [0, -22],
        [0, 22],
      ];
      padPositions.forEach(([px, pz]) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.1, 0.16, 12, 32),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(px, getLunarHeight(px, pz) + 0.18, pz);
        envGroup.add(ring);
      });
    }
    buildMoonWorld();

    const botsGroup = new THREE.Group();
    scene.add(botsGroup);

    const bots = new Map(); // botId -> BotEntity

    function getLunarNormal(x, z) {
      const eps = 0.6;
      const hL = getLunarHeight(x - eps, z);
      const hR = getLunarHeight(x + eps, z);
      const hD = getLunarHeight(x, z - eps);
      const hU = getLunarHeight(x, z + eps);
      return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
    }

    // Create crisp 3D Canvas Sprite Nameplate for Bot Ownership
    function createNameplateSprite() {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(5.4, 1.35, 1);
      sprite.renderOrder = 10;
      return { sprite, canvas, ctx, tex };
    }

    function redrawNameplate(bot) {
      const { ctx, canvas, tex } = bot.nameplate;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Rounded dark pill background
      ctx.fillStyle = 'rgba(8, 13, 28, 0.84)';
      ctx.strokeStyle = bot.profile.color || '#38bdf8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(12, 10, 488, 104, 24);
      ctx.fill();
      ctx.stroke();

      // Owner Pilot Name + Bot Name + Type Icon
      const tMeta = TYPE_META[bot.profile.combatType] || TYPE_META.balance;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      const title = `${tMeta.icon} ${bot.profile.pilotName} • ${bot.profile.botName}`;
      ctx.fillText(title.slice(0, 32), 256, 48);

      // Health bar inside 3D nameplate
      const hpRatio = THREE.MathUtils.clamp(bot.hp / bot.maxHp, 0, 1);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(46, 66, 420, 22);
      ctx.fillStyle = hpRatio > 0.5 ? '#34d399' : hpRatio > 0.25 ? '#fbbf24' : '#fb7185';
      ctx.fillRect(46, 66, Math.round(420 * hpRatio), 22);

      // Active stance tag
      if (bot.activeStance) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px Consolas, monospace';
        ctx.fillText(bot.activeStance.toUpperCase(), 256, 84);
      }

      tex.needsUpdate = true;
    }

    /**
     * Builds a distinct 3D Rover Mesh reflecting Range, Weight, Height, Balance & Combat Type!
     */
    function buildRover3DMesh(profile) {
      const root = new THREE.Group();
      const bodyTiltGroup = new THREE.Group();
      root.add(bodyTiltGroup);

      const { range, weight, height, balance } = profile.stats;
      const bodyColor = new THREE.Color(profile.color || '#38bdf8');
      const tMeta = TYPE_META[profile.combatType] || TYPE_META.balance;

      const chassisWidth = 1.25 + weight * 0.085;
      const chassisLen = 1.75 + weight * 0.06;
      const chassisThick = 0.42 + weight * 0.025;
      const clearanceY = 0.42 + height * 0.11;
      const wheelRadius = 0.3 + weight * 0.016;

      // 6 Rugged Lunar Tires + Suspension Struts
      const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.26 + weight * 0.012, 16);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.2 });
      const strutMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.35 });

      const wheels = [];
      [-chassisWidth * 0.54, chassisWidth * 0.54].forEach((wx) => {
        [-chassisLen * 0.36, 0, chassisLen * 0.36].forEach((wz) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(wx, wheelRadius, wz);
          w.castShadow = true;
          bodyTiltGroup.add(w);
          wheels.push(w);

          // Visible suspension leg showing Height stat!
          const strutH = Math.max(0.2, clearanceY - wheelRadius + 0.15);
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, strutH, 8), strutMat);
          strut.position.set(wx * 0.82, wheelRadius + strutH * 0.5, wz);
          bodyTiltGroup.add(strut);
        });
      });

      // Main Armored Hull
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(chassisWidth, chassisThick, chassisLen),
        new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.32 })
      );
      hull.position.y = clearanceY + chassisThick * 0.5;
      hull.castShadow = true;
      bodyTiltGroup.add(hull);

      // Cockpit / Turret Tower (scales with Height)
      const towerH = 0.28 + height * 0.055;
      const cockpit = new THREE.Mesh(
        new THREE.BoxGeometry(chassisWidth * 0.62, towerH, chassisLen * 0.5),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.2 })
      );
      cockpit.position.set(0, hull.position.y + chassisThick * 0.5 + towerH * 0.5, 0.08);
      bodyTiltGroup.add(cockpit);

      // Spinning 3D Gyroscope Stabilizer Rings (visualizes Balance stat!)
      const gyroGroup = new THREE.Group();
      gyroGroup.position.set(0, cockpit.position.y + towerH * 0.5 + 0.28, 0.15);
      const gyroRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.22 + balance * 0.022, 0.04, 10, 24),
        new THREE.MeshBasicMaterial({ color: tMeta.hex })
      );
      const gyroRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.16 + balance * 0.018, 0.035, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      gyroRing2.rotation.x = Math.PI / 2;
      gyroGroup.add(gyroRing1, gyroRing2);
      bodyTiltGroup.add(gyroGroup);

      // Weapon Assembly (scales with Range & Combat Type!)
      const weaponGroup = new THREE.Group();
      weaponGroup.position.set(0, hull.position.y, -chassisLen * 0.5);
      const reachScale = 0.65 + range * 0.12;

      if (profile.combatType === 'offence') {
        // Twin Crimson Plasma Blades
        [-0.38, 0.38].forEach((bx) => {
          const blade = new THREE.Mesh(
            new THREE.ConeGeometry(0.16, 1.35 * reachScale, 4),
            new THREE.MeshStandardMaterial({
              color: 0xfb7185,
              emissive: 0xe11d48,
              emissiveIntensity: 0.85,
            })
          );
          blade.rotation.x = -Math.PI / 2;
          blade.position.set(bx, 0, -0.55 * reachScale);
          weaponGroup.add(blade);
        });
      } else if (profile.combatType === 'defence') {
        // Heavy Wide Aegis Shield Bumper
        const bumper = new THREE.Mesh(
          new THREE.BoxGeometry(chassisWidth * 1.18, chassisThick * 1.35, 0.28),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.55,
            metalness: 0.8,
          })
        );
        bumper.position.set(0, 0, -0.2);
        weaponGroup.add(bumper);
      } else if (profile.combatType === 'grab') {
        // Articulated Dual Magnetic Pincer Claws
        [-0.48, 0.48].forEach((cx) => {
          const arm = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.14, 1.4 * reachScale),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.65, roughness: 0.25 })
          );
          arm.position.set(cx, 0.08, -0.6 * reachScale);
          weaponGroup.add(arm);
        });
      } else {
        // BALANCE Type: Tri-Core Emitter (Offence + Defence + Grab triad!)
        const triadColors = [0xfb7185, 0x38bdf8, 0xfbbf24];
        triadColors.forEach((col, i) => {
          const ang = (i * Math.PI * 2) / 3;
          const orb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.2, 0),
            new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 })
          );
          orb.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.25 + 0.15, -0.45 * reachScale);
          weaponGroup.add(orb);
        });
      }
      bodyTiltGroup.add(weaponGroup);

      // Active 3D Defence Forcefield Dome (visible during Defence stance!)
      const shieldDome = new THREE.Mesh(
        new THREE.IcosahedronGeometry(Math.max(chassisWidth, chassisLen) * 0.92, 1),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.72,
        })
      );
      shieldDome.position.y = hull.position.y + 0.2;
      shieldDome.visible = false;
      bodyTiltGroup.add(shieldDome);

      // Active 3D Offence Slash Ring (visible during Offence lunge!)
      const offenceArc = new THREE.Mesh(
        new THREE.TorusGeometry(3.2 + range * 0.48, 0.12, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.8 })
      );
      offenceArc.rotation.x = Math.PI / 2;
      offenceArc.position.y = 0.55;
      offenceArc.visible = false;
      root.add(offenceArc);

      // Active 3D Magnetic Grapple Beam (visible during Grab!)
      const grabBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.16, 1, 10),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      grabBeam.visible = false;
      scene.add(grabBeam);

      // Faint Tactical Range Indicator Ring on Ground
      const rangeRadius = 3.2 + range * 0.48;
      const rangeRing = new THREE.Mesh(
        new THREE.RingGeometry(rangeRadius - 0.09, rangeRadius, 40),
        new THREE.MeshBasicMaterial({
          color: bodyColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.24,
        })
      );
      rangeRing.rotation.x = -Math.PI / 2;
      rangeRing.position.y = 0.12;
      root.add(rangeRing);

      const nameplate = createNameplateSprite();
      nameplate.sprite.position.set(0, cockpit.position.y + towerH + 1.45, 0);
      root.add(nameplate.sprite);

      return {
        root,
        bodyTiltGroup,
        wheels,
        gyroGroup,
        weaponGroup,
        shieldDome,
        offenceArc,
        grabBeam,
        nameplate,
        rangeRadius,
      };
    }

    function calcMaxHp(stats) {
      return Math.round(100 + stats.weight * 14);
    }

    function spawnBot(id, profile, spawnPos, controllerType = 'local1') {
      removeBot(id);
      const maxHp = calcMaxHp(profile.stats);
      const visuals = buildRover3DMesh(profile);
      const y = getLunarHeight(spawnPos[0], spawnPos[1]);
      visuals.root.position.set(spawnPos[0], y, spawnPos[1]);
      botsGroup.add(visuals.root);

      const bot = {
        id,
        controllerType, // 'local1' | 'local2' | 'ai' | 'remote'
        profile: JSON.parse(JSON.stringify(profile)),
        x: spawnPos[0],
        y,
        z: spawnPos[1],
        vx: 0,
        vy: 0,
        vz: 0,
        heading: Math.atan2(-spawnPos[0], -spawnPos[1]),
        roll: 0,
        pitch: 0,
        rollVel: 0,
        hp: maxHp,
        maxHp,
        kos: 0,
        grounded: true,
        activeStance: null, // 'offence' | 'defence' | 'grab' | null
        stanceTimer: 0,
        cooldowns: { offence: 0, defence: 0, grab: 0, jump: 0 },
        stunTimer: 0,
        aiDecisionTimer: 0,
        aiStrafeDir: 1,
        grabTargetPos: null,
        grabVisualTimer: 0,
        visuals,
      };
      redrawNameplate(bot);
      bots.set(id, bot);
      return bot;
    }

    function removeBot(id) {
      const b = bots.get(id);
      if (!b) return;
      botsGroup.remove(b.visuals.root);
      scene.remove(b.visuals.grabBeam);
      b.visuals.nameplate.tex.dispose();
      b.visuals.root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      bots.delete(id);
    }

    function respawnBot(bot) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 16 + Math.random() * 14;
      bot.x = Math.cos(ang) * rad;
      bot.z = Math.sin(ang) * rad;
      bot.y = getLunarHeight(bot.x, bot.z) + 3.5; // Drop in from 1/6g lunar sky!
      bot.vx = 0;
      bot.vy = 0;
      bot.vz = 0;
      bot.roll = 0;
      bot.rollVel = 0;
      bot.maxHp = calcMaxHp(bot.profile.stats);
      bot.hp = bot.maxHp;
      bot.activeStance = null;
      bot.stanceTimer = 0;
      bot.stunTimer = 0;
      redrawNameplate(bot);
    }

    // WebSocket Multiplayer Client (Active in Mode 0: Live Moon Arena)
    let ws = null;
    let netSyncAccum = 0;
    let wsConnected = false;

    function connectWebSocket() {
      disconnectWebSocket();
      if (MODES[currentModeIdx].mode !== 'online') return;
      try {
        const configuredWs = import.meta.env.VITE_WS_URL;
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const endpoint = configuredWs
          ? configuredWs.endsWith('/ws-lunar')
            ? configuredWs
            : `${configuredWs.replace(/\/$/, '')}/ws-lunar`
          : `${proto}//${window.location.host}/ws-lunar`;
        ws = new WebSocket(endpoint);
      } catch {
        return;
      }

      ws.addEventListener('open', () => {
        wsConnected = true;
        const me = bots.get(myClientId);
        ws.send(
          JSON.stringify({
            type: 'join',
            id: myClientId,
            profile: p1Profile,
            state: me ? serializeBotState(me) : null,
          })
        );
        updateScoreboardDom();
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }

        if (msg.type === 'roster') {
          msg.players.forEach((p) => {
            if (p.id !== myClientId) {
              const b = spawnBot(p.id, p.profile, [14, 14], 'remote');
              if (p.state) applyRemoteState(b, p.state);
            }
          });
          updateScoreboardDom();
        } else if (msg.type === 'playerJoined') {
          if (msg.id !== myClientId) {
            const b = spawnBot(msg.id, msg.profile, [14, -14], 'remote');
            if (msg.state) applyRemoteState(b, msg.state);
            showClashCallout(`🛰️ ${msg.profile.pilotName} landed on the Moon!`, '#38bdf8');
            sound.pop(660);
            updateScoreboardDom();
          }
        } else if (msg.type === 'profileUpdated') {
          const existing = bots.get(msg.id);
          if (existing && existing.controllerType === 'remote') {
            const pos = [existing.x, existing.z];
            const kos = existing.kos;
            const rebuilt = spawnBot(msg.id, msg.profile, pos, 'remote');
            rebuilt.kos = kos;
            updateScoreboardDom();
          }
        } else if (msg.type === 'playerState') {
          const b = bots.get(msg.id);
          if (b && b.controllerType === 'remote' && msg.state) {
            applyRemoteState(b, msg.state);
          }
        } else if (msg.type === 'combatHit') {
          const target = bots.get(msg.targetId);
          const attacker = bots.get(msg.attackerId);
          if (target && target.controllerType !== 'remote') {
            resolveIncomingHit(
              attacker || {
                id: msg.attackerId,
                profile: {
                  pilotName: 'Remote Pilot',
                  combatType: msg.attackerType || 'balance',
                  stats: msg.attackerStats || { range: 6, weight: 6, height: 6, balance: 6 },
                },
                x: target.x - msg.dirX * 3,
                z: target.z - msg.dirZ * 3,
              },
              target,
              msg.move,
              new THREE.Vector3(msg.dirX, 0, msg.dirZ),
              true
            );
          }
        } else if (msg.type === 'koEvent') {
          showClashCallout(`🏆 ${msg.scorerName} KO'd ${msg.victimName}! (${msg.reason})`, '#34d399');
        } else if (msg.type === 'playerLeft') {
          removeBot(msg.id);
          updateScoreboardDom();
        }
      });

      ws.addEventListener('close', () => {
        wsConnected = false;
        updateScoreboardDom();
      });
    }

    function disconnectWebSocket() {
      wsConnected = false;
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    }

    function serializeBotState(b) {
      return {
        x: Number(b.x.toFixed(2)),
        y: Number(b.y.toFixed(2)),
        z: Number(b.z.toFixed(2)),
        heading: Number(b.heading.toFixed(2)),
        roll: Number(b.roll.toFixed(2)),
        hp: Math.round(b.hp),
        maxHp: b.maxHp,
        kos: b.kos,
        activeStance: b.activeStance,
      };
    }

    function applyRemoteState(b, st) {
      b.targetNetX = st.x;
      b.targetNetY = st.y;
      b.targetNetZ = st.z;
      b.heading = st.heading;
      b.roll = st.roll || 0;
      const prevStance = b.activeStance;
      b.hp = st.hp;
      b.maxHp = st.maxHp || b.maxHp;
      b.kos = st.kos || 0;
      b.activeStance = st.activeStance || null;
      b.visuals.shieldDome.visible = b.activeStance === 'defence';
      b.visuals.offenceArc.visible = b.activeStance === 'offence';
      if (prevStance !== b.activeStance || Math.abs(b.lastDrawnHp - b.hp) > 1) {
        b.lastDrawnHp = b.hp;
        redrawNameplate(b);
      }
    }

    /**
     * Core Combat Resolution:
     * Grab > Defence | Offence > Grab | Defence > Offence | Balance = Equal 1/3 + 1/3 + 1/3
     */
    function triggerCombatMove(attacker, moveType) {
      if (!attacker || attacker.stunTimer > 0) return;
      if (attacker.cooldowns[moveType] > 0) return;

      if (moveType === 'defence') {
        attacker.activeStance = 'defence';
        // Defence specialist & Balance bots get extended dome duration
        const durBonus =
          attacker.profile.combatType === 'defence'
            ? 1.75
            : attacker.profile.combatType === 'balance'
              ? 1.45
              : 1.25;
        attacker.stanceTimer = durBonus;
        attacker.cooldowns.defence = 2.6;
        attacker.visuals.shieldDome.visible = true;
        sound.pop(420);
        redrawNameplate(attacker);
        return;
      }

      attacker.activeStance = moveType;
      attacker.stanceTimer = 0.42;
      attacker.cooldowns[moveType] = moveType === 'offence' ? 1.05 : 1.45;
      redrawNameplate(attacker);

      if (moveType === 'offence') {
        sound.laser();
        attacker.visuals.offenceArc.visible = true;
        // Forward plasma lunge impulse!
        const fwdX = -Math.sin(attacker.heading);
        const fwdZ = -Math.cos(attacker.heading);
        attacker.vx += fwdX * 7.5;
        attacker.vz += fwdZ * 7.5;
      } else if (moveType === 'grab') {
        sound.launch();
      }

      // Find enemy bots within attacker's Range!
      const reach = attacker.visuals.rangeRadius;
      for (const target of bots.values()) {
        if (target.id === attacker.id) continue;
        const dx = target.x - attacker.x;
        const dz = target.z - attacker.z;
        const dist = Math.hypot(dx, dz);
        const dy = Math.abs(target.y - attacker.y);
        if (dist <= reach + 1.15 && dy <= 4.2) {
          const dir = new THREE.Vector3(dx || 0.01, 0, dz || 0.01).normalize();
          if (moveType === 'grab') {
            attacker.grabTargetPos = new THREE.Vector3(target.x, target.y + 0.9, target.z);
            attacker.grabVisualTimer = 0.35;
          }

          if (target.controllerType === 'remote' && ws && ws.readyState === 1) {
            ws.send(
              JSON.stringify({
                type: 'combatHit',
                targetId: target.id,
                move: moveType,
                attackerType: attacker.profile.combatType,
                attackerStats: attacker.profile.stats,
                dirX: dir.x,
                dirZ: dir.z,
              })
            );
          } else {
            resolveIncomingHit(attacker, target, moveType, dir, false);
          }
        }
      }
    }

    function resolveIncomingHit(attacker, target, moveType, dir, fromNetwork = false) {
      const attStats = attacker.profile.stats;
      const defStats = target.profile.stats;
      const attType = attacker.profile.combatType;
      const defType = target.profile.combatType;

      // Specialist Mastery: Specialist gets 1.28x on signature move; Balance gets 1.14x on ALL THREE moves!
      const moveMastery =
        attType === moveType ? 1.28 : attType === 'balance' ? 1.14 : 0.95;

      // Bot Type vs Bot Type Triangle Vector Multiplier
      const { mult: typeMult } = getBotTypeAdvantage(attType, defType);

      // Height Leverage vs Target Balance/Weight Physics
      const weightRatio = (4 + attStats.weight) / (4 + defStats.weight);
      const heightLeverage = 1 + (attStats.height - 5) * 0.035;

      // 1. CHECK DEFENCE COUNTERING OFFENCE! (Defence beats Attack!)
      if (moveType === 'offence' && target.activeStance === 'defence') {
        sound.boom(1.1);
        stage.spawnBurst(new THREE.Vector3(target.x, target.y + 1.2, target.z), 0x38bdf8, 28, 12);
        showClashCallout(
          `🛡️ DEFENCE BEATS ATTACK! ${target.profile.pilotName} reflected ${attacker.profile.pilotName}!`,
          '#38bdf8'
        );
        if (attacker.vx !== undefined) {
          const reflectDmg = Math.round(24 * typeMult);
          attacker.hp = Math.max(0, attacker.hp - reflectDmg);
          attacker.vx -= dir.x * 13;
          attacker.vz -= dir.z * 13;
          attacker.vy += 4.8; // 1/6g lunar bounce!
          attacker.stunTimer = Math.max(0.25, 0.85 - attStats.balance * 0.05);
          attacker.rollVel += 5.5 / Math.max(1, attStats.balance * 0.35);
          redrawNameplate(attacker);
          checkKo(target, attacker, 'Shield Counter');
        }
        return;
      }

      // 2. CHECK GRAB BEATING DEFENCE! (Grab beats Defence!)
      let clashMult = 1.0;
      let clashLabel = '';
      if (moveType === 'grab' && (target.activeStance === 'defence' || defType === 'defence')) {
        const wasShielding = target.activeStance === 'defence';
        clashMult = wasShielding ? 1.85 : 1.35;
        target.activeStance = null;
        target.visuals.shieldDome.visible = false;
        clashLabel = wasShielding
          ? `🧲 GRAB SHATTERS DEFENCE! ${attacker.profile.pilotName} hurled ${target.profile.pilotName} into 1/6g!`
          : `🧲 GRAB ADVANTAGE! ${attacker.profile.pilotName} suplexed ${target.profile.pilotName}!`;
        showClashCallout(clashLabel, '#fbbf24');
      }

      // 3. CHECK OFFENCE BEATING GRAB! (Offence beats Grab!)
      if (moveType === 'offence' && (target.activeStance === 'grab' || defType === 'grab')) {
        const wasGrabbing = target.activeStance === 'grab';
        clashMult = wasGrabbing ? 1.85 : 1.35;
        target.activeStance = null;
        clashLabel = wasGrabbing
          ? `🔥 OFFENCE SLICES GRAB! ${attacker.profile.pilotName} interrupted ${target.profile.pilotName}!`
          : `🔥 OFFENCE ADVANTAGE! Critical plasma strike on ${target.profile.pilotName}!`;
        showClashCallout(clashLabel, '#fb7185');
      }

      const baseDmg = moveType === 'offence' ? 24 : 21;
      const totalDmg = Math.round(baseDmg * moveMastery * typeMult * clashMult * heightLeverage);
      target.hp = Math.max(0, target.hp - totalDmg);

      // 1/6 Moon Gravity Knockback & Lunar Suplex Physics!
      if (moveType === 'grab') {
        // High-arcing 1/6g Lunar Throw! (Height adds crane leverage, target Weight resists)
        const throwUp = (9.5 + attStats.height * 0.55) * Math.sqrt(weightRatio) * (clashMult > 1.5 ? 1.28 : 1);
        target.vy = Math.max(target.vy, throwUp);
        target.vx += dir.x * 8.5 * weightRatio;
        target.vz += dir.z * 8.5 * weightRatio;
        sound.boom(1.15);
        stage.spawnBurst(new THREE.Vector3(target.x, target.y + 1, target.z), 0xfbbf24, 26, 11);
      } else {
        // High-momentum Horizontal Plasma Smash! (Attacker Weight adds ramming force)
        const smashPush = (11.5 + attStats.weight * 0.65) * weightRatio * (clashMult > 1.5 ? 1.25 : 1);
        target.vx += dir.x * smashPush;
        target.vz += dir.z * smashPush;
        target.vy = Math.max(target.vy, 3.8);
        sound.boom(0.95);
        stage.spawnBurst(new THREE.Vector3(target.x, target.y + 1, target.z), 0xfb7185, 24, 10);
      }

      // Tipping torque: Tall bots tip more; High-Balance bots resist tipping & stun!
      const tipImpulse = (4.5 + defStats.height * 0.55) / (1.2 + defStats.balance * 0.35);
      target.rollVel += (Math.random() > 0.5 ? 1 : -1) * tipImpulse;
      target.stunTimer = Math.max(0.15, 0.52 - defStats.balance * 0.04);

      redrawNameplate(target);
      updateScoreboardDom();
      checkKo(attacker, target, moveType === 'grab' ? '1/6g Lunar Throw' : 'Plasma Strike', fromNetwork);
    }

    function checkKo(scorer, victim, reason, fromNetwork = false) {
      if (victim.hp > 0) return;
      sound.boom(1.45);
      stage.spawnBurst(new THREE.Vector3(victim.x, victim.y + 1.2, victim.z), 0xfbbf24, 38, 15);

      if (scorer && bots.has(scorer.id)) {
        scorer.kos = (scorer.kos || 0) + 1;
      }
      showClashCallout(
        `💥 ${scorer?.profile?.pilotName || 'Pilot'} KO'd ${victim.profile.pilotName}! (${reason})`,
        '#34d399'
      );

      if (fromNetwork && ws && ws.readyState === 1) {
        ws.send(
          JSON.stringify({
            type: 'koEvent',
            scorerName: scorer?.profile?.pilotName || 'Pilot',
            victimName: victim.profile.pilotName,
            reason,
          })
        );
      }

      respawnBot(victim);
      updateScoreboardDom();

      // Check Match Win Condition in Duel (3 KOs) or Championship (4 KOs)
      const mode = MODES[currentModeIdx].mode;
      const winTarget = mode === 'duel2p' ? 3 : mode === 'rumble' ? 4 : 999;
      if (scorer && scorer.kos >= winTarget) {
        sound.win();
        api.onWin({
          levelIndex: currentModeIdx,
          title: `🌕 ${scorer.profile.pilotName}'s ${scorer.profile.botName} Wins!`,
          message: `${scorer.profile.pilotName} conquered the 1/6g Lunar Arena with ${scorer.kos} KOs using ${TYPE_META[scorer.profile.combatType].label}!`,
          stats: [`Winner: ${scorer.profile.pilotName}`, `KOs: ${scorer.kos}`, `Gravity: 1.62 m/s² (1/6g)`],
        });
      }
    }

    // Keyboard Input Tracking
    const keysDown = new Set();
    const isTypingInForm = () => {
      const el = document.activeElement;
      return (
        hangarDialog.open ||
        (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'))
      );
    };

    const onKeyDown = (e) => {
      if (isTypingInForm()) return;
      const code = e.code;
      keysDown.add(code);

      const mode = MODES[currentModeIdx].mode;
      const p1 = bots.get(myClientId);
      const p2 = bots.get('local-p2');

      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
      ) {
        e.preventDefault();
      }

      // Player 1 Combat Triggers
      if (p1) {
        if (code === 'Digit1' || (mode !== 'duel2p' && code === 'KeyJ') || code === 'KeyQ') {
          triggerCombatMove(p1, 'offence');
        } else if (code === 'Digit2' || (mode !== 'duel2p' && code === 'KeyK') || code === 'KeyE') {
          triggerCombatMove(p1, 'defence');
        } else if (code === 'Digit3' || (mode !== 'duel2p' && code === 'KeyL') || code === 'KeyF') {
          triggerCombatMove(p1, 'grab');
        } else if (code === 'Space') {
          triggerLunarJump(p1);
        }
      }

      // Player 2 Combat Triggers (in 2P Keyboard Duel!)
      if (mode === 'duel2p' && p2) {
        if (code === 'KeyJ' || code === 'Numpad1' || code === 'Comma') {
          triggerCombatMove(p2, 'offence');
        } else if (code === 'KeyK' || code === 'Numpad2' || code === 'Period') {
          triggerCombatMove(p2, 'defence');
        } else if (code === 'KeyL' || code === 'Numpad3' || code === 'Slash') {
          triggerCombatMove(p2, 'grab');
        } else if (code === 'Enter' || code === 'ShiftRight' || code === 'Numpad0') {
          triggerLunarJump(p2);
        }
      }
    };

    const onKeyUp = (e) => {
      keysDown.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function triggerLunarJump(bot) {
      if (!bot || !bot.grounded || bot.cooldowns.jump > 0 || bot.stunTimer > 0) return;
      // Lighter bots leap higher in 1/6 Moon gravity!
      const jumpVel = 6.8 - bot.profile.stats.weight * 0.22;
      bot.vy = jumpVel;
      bot.grounded = false;
      bot.cooldowns.jump = 0.9;
      sound.pop(320);
      stage.spawnBurst(new THREE.Vector3(bot.x, bot.y + 0.2, bot.z), 0x94a3b8, 10, 4);
    }

    // Smart AI Rival Controller (understands the Offence > Grab > Defence > Offence triangle!)
    function updateAiBot(bot, dt) {
      let nearest = null;
      let bestDist = Infinity;
      for (const other of bots.values()) {
        if (other.id === bot.id) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = other;
        }
      }
      if (!nearest) return { throttle: 0, turn: 0 };

      const desiredHeading = Math.atan2(-(nearest.x - bot.x), -(nearest.z - bot.z));
      let angleDiff = desiredHeading - bot.heading;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const turn = THREE.MathUtils.clamp(angleDiff * 2.2, -1, 1);
      const throttle = bestDist > bot.visuals.rangeRadius * 0.72 ? 0.88 : 0.25;

      bot.aiDecisionTimer -= dt;
      if (bot.aiDecisionTimer <= 0 && bestDist <= bot.visuals.rangeRadius + 1.2) {
        bot.aiDecisionTimer = 0.55 + Math.random() * 0.55;
        // Tactical AI reads opponent's active stance or bot type!
        if (nearest.activeStance === 'defence') {
          triggerCombatMove(bot, 'grab'); // Grab beats Defence!
        } else if (nearest.activeStance === 'offence') {
          triggerCombatMove(bot, 'defence'); // Defence beats Attack!
        } else if (nearest.activeStance === 'grab') {
          triggerCombatMove(bot, 'offence'); // Offence beats Grab!
        } else {
          // Bias toward own specialist type, or equal 1/3 for Balance!
          const roll = Math.random();
          if (bot.profile.combatType === 'offence') {
            triggerCombatMove(bot, roll < 0.65 ? 'offence' : roll < 0.85 ? 'defence' : 'grab');
          } else if (bot.profile.combatType === 'defence') {
            triggerCombatMove(bot, roll < 0.55 ? 'defence' : roll < 0.8 ? 'offence' : 'grab');
          } else if (bot.profile.combatType === 'grab') {
            triggerCombatMove(bot, roll < 0.65 ? 'grab' : roll < 0.85 ? 'offence' : 'defence');
          } else {
            // Balance: Equal 1/3 Offence, 1/3 Defence, 1/3 Grab!
            triggerCombatMove(bot, roll < 0.333 ? 'offence' : roll < 0.666 ? 'defence' : 'grab');
          }
        }
      }

      return { throttle, turn };
    }

    /**
     * Accessible Bot Hangar Modal Dialog (Customize Owner Name, Bot Name, Paint, Type & 4 Stats)
     */
    function openBotHangarModal(playerSlot = 1) {
      const editingProfile =
        playerSlot === 2
          ? JSON.parse(JSON.stringify(p2Profile))
          : JSON.parse(JSON.stringify(p1Profile));

      const renderForm = () => {
        const usedPts =
          editingProfile.stats.range +
          editingProfile.stats.weight +
          editingProfile.stats.height +
          editingProfile.stats.balance;

        hangarDialog.innerHTML = `
          <div class="modal-card">
            <header class="modal-header">
              <h1 id="lunar-hangar-title">🔧 Player ${playerSlot} Lunar Rover Garage</h1>
              <form method="dialog">
                <button type="submit" class="icon-btn" aria-label="Close rover garage">✕</button>
              </form>
            </header>

            <form id="hangar-config-form" class="hangar-form" action="#save-bot" method="POST">
              <div class="chip-grid" role="group" aria-label="Quick bot archetypes">
                ${Object.entries(BOT_PRESETS)
                  .map(
                    ([key, p]) =>
                      `<button type="button" class="chip-btn" data-preset="${key}">${TYPE_META[p.combatType].icon} ${p.botName}</button>`
                  )
                  .join('')}
              </div>

              <div class="hangar-grid-2">
                <div class="form-field">
                  <label for="hg-pilot-name">Owner / Pilot Name (2–18 chars): *</label>
                  <input
                    type="text"
                    id="hg-pilot-name"
                    name="pilotName"
                    required
                    minlength="2"
                    maxlength="18"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    enterkeyhint="next"
                  />
                </div>
                <div class="form-field">
                  <label for="hg-bot-name">Rover Bot Name (2–20 chars): *</label>
                  <input
                    type="text"
                    id="hg-bot-name"
                    name="botName"
                    required
                    minlength="2"
                    maxlength="20"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    enterkeyhint="done"
                  />
                </div>
              </div>

              <fieldset class="hangar-fieldset">
                <legend>Combat Core Type (Grab &gt; Defence • Offence &gt; Grab • Defence &gt; Offence)</legend>
                <div class="radio-type-grid">
                  ${Object.entries(TYPE_META)
                    .map(
                      ([tKey, tVal]) => `
                        <div class="radio-choice-item">
                          <input
                            type="radio"
                            id="hg-type-${tKey}"
                            name="combatType"
                            value="${tKey}"
                            ${editingProfile.combatType === tKey ? 'checked' : ''}
                          />
                          <label for="hg-type-${tKey}">${tVal.label}</label>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              </fieldset>

              <fieldset class="hangar-fieldset">
                <legend id="hg-pts-legend">Engineering Tuning (${usedPts} / ${STAT_BUDGET} Points Used)</legend>

                <div class="control-group">
                  <label class="control-label" for="hg-stat-range">
                    <span>📏 Weapon &amp; Grapple Range</span>
                    <span class="control-val" id="hg-val-range">${editingProfile.stats.range} / 10</span>
                  </label>
                  <input type="range" id="hg-stat-range" name="range" min="2" max="10" step="1" value="${editingProfile.stats.range}" />
                </div>

                <div class="control-group">
                  <label class="control-label" for="hg-stat-weight">
                    <span>🏋️ Chassis Weight (Hull Armor &amp; Momentum)</span>
                    <span class="control-val" id="hg-val-weight">${editingProfile.stats.weight} / 10</span>
                  </label>
                  <input type="range" id="hg-stat-weight" name="weight" min="2" max="10" step="1" value="${editingProfile.stats.weight}" />
                </div>

                <div class="control-group">
                  <label class="control-label" for="hg-stat-height">
                    <span>📐 Suspension Height (Throw Leverage vs Tipping CoG)</span>
                    <span class="control-val" id="hg-val-height">${editingProfile.stats.height} / 10</span>
                  </label>
                  <input type="range" id="hg-stat-height" name="height" min="2" max="10" step="1" value="${editingProfile.stats.height}" />
                </div>

                <div class="control-group">
                  <label class="control-label" for="hg-stat-balance">
                    <span>🧭 Gyro Balance (Anti-Flip &amp; Crater Traction)</span>
                    <span class="control-val" id="hg-val-balance">${editingProfile.stats.balance} / 10</span>
                  </label>
                  <input type="range" id="hg-stat-balance" name="balance" min="2" max="10" step="1" value="${editingProfile.stats.balance}" />
                </div>

                <div class="form-field">
                  <label for="hg-color">🎨 Custom Rover Hull Paint:</label>
                  <input type="color" id="hg-color" name="color" value="${editingProfile.color}" />
                </div>
              </fieldset>

              <footer class="modal-footer" style="gap:0.6rem;margin-top:0.2rem;">
                <button type="button" class="secondary-btn" id="hg-cancel-btn">Cancel</button>
                <button type="submit" class="primary-btn">🚀 Deploy Rover to Moon!</button>
              </footer>
            </form>
          </div>
        `;

        // Safely assign user strings via .value (prevents XSS!)
        const pilotInput = hangarDialog.querySelector('#hg-pilot-name');
        const botInput = hangarDialog.querySelector('#hg-bot-name');
        pilotInput.value = editingProfile.pilotName;
        botInput.value = editingProfile.botName;

        wireRangeSliders(hangarDialog);

        // Preset buttons
        hangarDialog.querySelectorAll('[data-preset]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = BOT_PRESETS[btn.dataset.preset];
            editingProfile.pilotName = pilotInput.value.trim() || editingProfile.pilotName;
            editingProfile.botName = p.botName;
            editingProfile.combatType = p.combatType;
            editingProfile.color = p.color;
            editingProfile.stats = { ...p.stats };
            sound.click();
            renderForm();
          });
        });

        // Stat Sliders enforcing 26-point fair budget
        ['range', 'weight', 'height', 'balance'].forEach((statKey) => {
          const slider = hangarDialog.querySelector(`#hg-stat-${statKey}`);
          const valSpan = hangarDialog.querySelector(`#hg-val-${statKey}`);
          slider.addEventListener('input', () => {
            let nextVal = Number(slider.value);
            const otherSum = Object.entries(editingProfile.stats)
              .filter(([k]) => k !== statKey)
              .reduce((acc, [, v]) => acc + v, 0);
            if (otherSum + nextVal > STAT_BUDGET) {
              nextVal = STAT_BUDGET - otherSum;
              slider.value = String(nextVal);
              slider.style.setProperty('--control-value', slider.value);
            }
            editingProfile.stats[statKey] = nextVal;
            valSpan.textContent = `${nextVal} / 10`;
            const totalNow = otherSum + nextVal;
            hangarDialog.querySelector('#hg-pts-legend').textContent =
              `Engineering Tuning (${totalNow} / ${STAT_BUDGET} Points Used)`;
          });
        });

        hangarDialog.querySelectorAll('input[name="combatType"]').forEach((r) => {
          r.addEventListener('change', () => {
            if (r.checked) editingProfile.combatType = r.value;
          });
        });

        hangarDialog.querySelector('#hg-color').addEventListener('input', (e) => {
          editingProfile.color = e.target.value;
        });

        hangarDialog.querySelector('#hg-cancel-btn').addEventListener('click', () => {
          hangarDialog.close();
        });

        const form = hangarDialog.querySelector('#hangar-config-form');
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!form.checkValidity()) {
            const firstInvalid = form.querySelector(':invalid');
            if (firstInvalid) firstInvalid.focus();
            return;
          }

          editingProfile.pilotName = pilotInput.value.trim().slice(0, 18);
          editingProfile.botName = botInput.value.trim().slice(0, 20);

          if (playerSlot === 2) {
            p2Profile = editingProfile;
            saveProfile('asherfun_lunar_p2', p2Profile);
            const oldP2 = bots.get('local-p2');
            const kos = oldP2?.kos || 0;
            const rebuilt = spawnBot('local-p2', p2Profile, [16, 0], 'local2');
            rebuilt.kos = kos;
          } else {
            p1Profile = editingProfile;
            saveProfile('asherfun_lunar_p1', p1Profile);
            const oldP1 = bots.get(myClientId);
            const kos = oldP1?.kos || 0;
            const rebuilt = spawnBot(myClientId, p1Profile, [-16, 0], 'local1');
            rebuilt.kos = kos;
            if (ws && ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'updateProfile', profile: p1Profile }));
            }
          }

          sound.pop(640);
          hangarDialog.close();
          renderHud();
        });
      };

      renderForm();
      hangarDialog.showModal();
    }

    function updateScoreboardDom() {
      const listEl = hud.querySelector('#lbw-roster');
      if (!listEl) return;
      listEl.innerHTML = '';

      const sorted = Array.from(bots.values()).sort((a, b) => (b.kos || 0) - (a.kos || 0));
      sorted.forEach((b) => {
        const row = document.createElement('div');
        row.style.marginBottom = '0.45rem';

        const topLine = document.createElement('div');
        topLine.className = 'telemetry-row';

        const nameSpan = document.createElement('span');
        const tIcon = TYPE_META[b.profile.combatType]?.icon || '⚖️';
        nameSpan.textContent = `${tIcon} ${b.profile.pilotName} (${b.profile.botName})`;
        nameSpan.style.color = b.profile.color;
        nameSpan.style.fontWeight = '800';

        const koSpan = document.createElement('span');
        koSpan.textContent = `${b.kos || 0} KO`;
        topLine.append(nameSpan, koSpan);

        const prog = document.createElement('progress');
        prog.className = 'hull-bar';
        prog.max = b.maxHp;
        prog.value = Math.max(0, Math.round(b.hp));
        prog.setAttribute('aria-label', `${b.profile.pilotName} hull integrity`);
        const ratio = b.hp / b.maxHp;
        prog.style.setProperty(
          '--progress-bar-fill',
          ratio > 0.5 ? '#34d399' : ratio > 0.25 ? '#fbbf24' : '#fb7185'
        );

        row.append(topLine, prog);
        listEl.appendChild(row);
      });

      const netBadge = hud.querySelector('#lbw-net-status');
      if (netBadge) {
        const remoteCount = Array.from(bots.values()).filter((b) => b.controllerType === 'remote').length;
        netBadge.textContent = wsConnected
          ? `🟢 Live Moon Server • ${remoteCount + 1} Human Pilot${remoteCount === 0 ? '' : 's'}`
          : '🟡 Local Simulation';
      }

      const aiCountEl = hud.querySelector('#lbw-ai-count');
      if (aiCountEl) {
        const aiCount = Array.from(bots.values()).filter((b) => b.controllerType === 'ai').length;
        aiCountEl.textContent = `${aiCount} / 4 Active`;
      }
    }

    let aiSerial = 10;
    function spawnSparringBotByPreset(presetKey) {
      const aiBots = Array.from(bots.values()).filter((b) => b.controllerType === 'ai');
      if (aiBots.length >= 4) {
        showClashCallout('⚠️ Max 4 AI Sparring Bots active! Click "Clear AI Bots" to reset.', '#fbbf24');
        sound.click();
        return;
      }
      const pr = BOT_PRESETS[presetKey] || BOT_PRESETS.equinox;
      const p1 = bots.get(myClientId);
      // Drop the sparring bot 11m directly in front of Player 1 so it is immediately visible!
      const spawnX = p1
        ? THREE.MathUtils.clamp(p1.x - Math.sin(p1.heading) * 11 + (Math.random() - 0.5) * 3, -ARENA_HALF + 8, ARENA_HALF - 8)
        : 12;
      const spawnZ = p1
        ? THREE.MathUtils.clamp(p1.z - Math.cos(p1.heading) * 11 + (Math.random() - 0.5) * 3, -ARENA_HALF + 8, ARENA_HALF - 8)
        : -8;

      aiSerial++;
      const id = `ai-spar-${aiSerial}`;
      const callsign = `Spar-${pr.botName.split('-')[0]}-${aiSerial}`;
      const spawned = spawnBot(
        id,
        {
          pilotName: callsign,
          botName: pr.botName,
          combatType: pr.combatType,
          color: pr.color,
          stats: { ...pr.stats },
        },
        [spawnX, spawnZ],
        'ai'
      );
      spawned.y += 4.5; // Dramatic 1/6g orbital drop-in right in front of your camera!
      stage.spawnBurst(new THREE.Vector3(spawnX, spawned.y, spawnZ), TYPE_META[pr.combatType].hex, 24, 9);
      sound.launch();
      showClashCallout(`🤖 Dropped ${pr.botName} (${TYPE_META[pr.combatType].label}) right ahead of you!`, pr.color);
      updateScoreboardDom();
    }

    function renderHud() {
      const m = MODES[currentModeIdx];
      const isDuel = m.mode === 'duel2p';
      const isOnline = m.mode === 'online';

      hud.innerHTML = `
        <!-- LEFT PANEL: Arena Scoreboard & Custom Rover Garage -->
        <div class="hud-panel" style="width:min(315px, 92dvw)">
          <h2>🌕 ${isOnline ? 'Lv 1: Live Moon Arena' : isDuel ? 'Lv 2: 2P Keyboard Duel' : 'Lv 3: 4-Bot Championship'}</h2>
          <p class="hud-desc" style="margin-bottom:0.5rem;">${m.desc}</p>

          <div class="triangle-legend" title="Combat Triangle Rules">
            <span>🧲 Grab &gt; 🛡️ Def</span>
            <span>🔥 Off &gt; 🧲 Grab</span>
            <span>🛡️ Def &gt; 🔥 Off</span>
          </div>

          ${
            isOnline
              ? `<div class="telemetry-box" style="margin-block:0.35rem;">
                  <div id="lbw-net-status" style="color:#34d399;font-weight:800;margin-bottom:0.15rem;">🟢 Connecting...</div>
                  <div style="font-size:0.71rem;color:#94a3b8;">Multiplayer: Open <code>${window.location.origin}/#/game/lunar-bot-wars</code> in another tab or Wi-Fi device!</div>
                </div>`
              : ''
          }

          <div class="telemetry-box" id="lbw-roster"></div>

          <div class="btn-row">
            <button type="button" class="primary-btn" id="lbw-edit-p1">🔧 Customize ${isDuel ? 'P1' : 'My'} Rover</button>
            ${
              isDuel
                ? `<button type="button" class="secondary-btn" id="lbw-edit-p2">🔧 P2 Rover</button>`
                : ''
            }
          </div>
        </div>

        <!-- RIGHT PANEL: Clear Controls Cheat-Sheet + Prominent Sparring Bot Spawner -->
        <div class="hud-panel" style="width:min(330px, 92dvw)">
          <h2>🎮 ${isDuel ? '2-Player Controls' : 'Pilot Controls (Level 1)'}</h2>

          ${
            isDuel
              ? `<div class="controls-list">
                  <div class="ctrl-row"><span><strong>P1 Drive / Hop:</strong></span><span><kbd class="keycap">W A S D</kbd> + <kbd class="keycap">Space</kbd></span></div>
                  <div class="ctrl-row"><span><strong>P1 Moves:</strong></span><span><kbd class="keycap">1</kbd> Off • <kbd class="keycap">2</kbd> Def • <kbd class="keycap">3</kbd> Grab</span></div>
                  <div class="ctrl-row"><span><strong>P2 Drive / Hop:</strong></span><span><kbd class="keycap">Arrows</kbd> + <kbd class="keycap">Enter</kbd></span></div>
                  <div class="ctrl-row"><span><strong>P2 Moves:</strong></span><span><kbd class="keycap">J</kbd> Off • <kbd class="keycap">K</kbd> Def • <kbd class="keycap">L</kbd> Grab</span></div>
                </div>`
              : `<div class="controls-list">
                  <div class="ctrl-row"><span>🚗 <strong>Drive &amp; Steer</strong></span><span><kbd class="keycap">W</kbd><kbd class="keycap">A</kbd><kbd class="keycap">S</kbd><kbd class="keycap">D</kbd> or <kbd class="keycap">Arrows</kbd></span></div>
                  <div class="ctrl-row"><span>🚀 <strong>1/6g Moon Jump</strong></span><span><kbd class="keycap">Space</kbd></span></div>
                  <div class="ctrl-row"><span>🔥 <strong>Offence</strong> <em>(&gt; Grab)</em></span><span><kbd class="keycap">1</kbd> or <kbd class="keycap">Q</kbd> / <kbd class="keycap">J</kbd></span></div>
                  <div class="ctrl-row"><span>🛡️ <strong>Defence</strong> <em>(&gt; Offence)</em></span><span><kbd class="keycap">2</kbd> or <kbd class="keycap">E</kbd> / <kbd class="keycap">K</kbd></span></div>
                  <div class="ctrl-row"><span>🧲 <strong>Grab Throw</strong> <em>(&gt; Def)</em></span><span><kbd class="keycap">3</kbd> or <kbd class="keycap">F</kbd> / <kbd class="keycap">L</kbd></span></div>
                </div>`
          }

          <div class="action-btn-row" role="group" aria-label="Clickable combat actions">
            <button type="button" class="combat-act-btn offence" id="lbw-act-off">🔥 [1] Offence</button>
            <button type="button" class="combat-act-btn defence" id="lbw-act-def">🛡️ [2] Defence</button>
            <button type="button" class="combat-act-btn grab" id="lbw-act-grab">🧲 [3] Grab</button>
          </div>

          ${
            !isDuel
              ? `<div class="sparring-box">
                  <div class="sparring-title">
                    <span>🤖 Spawn Sparring Bot</span>
                    <span id="lbw-ai-count" style="color:#f8fafc;font-family:var(--font-mono);font-size:0.74rem;">1 / 4 Active</span>
                  </div>
                  <div class="sparring-grid" role="group" aria-label="Spawn AI sparring bots by type">
                    <button type="button" class="chip-btn" data-spawn-ai="viper">➕ 🔥 Offence Bot</button>
                    <button type="button" class="chip-btn" data-spawn-ai="titan">➕ 🛡️ Defence Bot</button>
                    <button type="button" class="chip-btn" data-spawn-ai="mantis">➕ 🧲 Grab Bot</button>
                    <button type="button" class="chip-btn" data-spawn-ai="equinox">➕ ⚖️ Balance Bot</button>
                  </div>
                  <div class="btn-row" style="margin-top:0.4rem;">
                    <button type="button" class="secondary-btn" id="lbw-rm-ai" style="width:100%;padding:0.38rem;">🗑️ Clear All AI Sparring Bots</button>
                  </div>
                </div>`
              : ''
          }
        </div>

        <div class="hud-toast">Moon Gravity = 1.62 m/s² (1/6 Earth) • Drag mouse to orbit camera!</div>
      `;

      updateScoreboardDom();

      hud.querySelector('#lbw-act-off').addEventListener('click', () =>
        triggerCombatMove(bots.get(myClientId), 'offence')
      );
      hud.querySelector('#lbw-act-def').addEventListener('click', () =>
        triggerCombatMove(bots.get(myClientId), 'defence')
      );
      hud.querySelector('#lbw-act-grab').addEventListener('click', () =>
        triggerCombatMove(bots.get(myClientId), 'grab')
      );

      hud.querySelector('#lbw-edit-p1').addEventListener('click', () => openBotHangarModal(1));
      const p2Btn = hud.querySelector('#lbw-edit-p2');
      if (p2Btn) p2Btn.addEventListener('click', () => openBotHangarModal(2));

      hud.querySelectorAll('[data-spawn-ai]').forEach((btn) => {
        btn.addEventListener('click', () => {
          spawnSparringBotByPreset(btn.dataset.spawnAi);
        });
      });

      const rmAiBtn = hud.querySelector('#lbw-rm-ai');
      if (rmAiBtn) {
        rmAiBtn.addEventListener('click', () => {
          Array.from(bots.keys()).forEach((k) => {
            if (bots.get(k)?.controllerType === 'ai') removeBot(k);
          });
          sound.click();
          showClashCallout('🧹 Cleared AI Sparring Bots — Arena ready for human duel!', '#94a3b8');
          updateScoreboardDom();
        });
      }
    }

    function loadMode(idx) {
      currentModeIdx = idx;
      disconnectWebSocket();
      Array.from(bots.keys()).forEach((id) => removeBot(id));

      const mode = MODES[idx].mode;
      spawnBot(myClientId, p1Profile, [-16, 6], 'local1');

      if (mode === 'online') {
        // Spawn 1 friendly AI sparring bot initially so solo players have instant action while waiting for LAN/tab friends!
        spawnBot(
          'ai-spar-1',
          {
            pilotName: 'Moon-Bot Alpha',
            botName: BOT_PRESETS.mantis.botName,
            combatType: 'grab',
            color: '#fbbf24',
            stats: { ...BOT_PRESETS.mantis.stats },
          },
          [16, -8],
          'ai'
        );
        connectWebSocket();
      } else if (mode === 'duel2p') {
        spawnBot('local-p2', p2Profile, [16, -6], 'local2');
      } else if (mode === 'rumble') {
        const rivals = [
          { id: 'rival-1', pilotName: 'Cmdr. Rex', preset: 'viper', pos: [18, 14] },
          { id: 'rival-2', pilotName: 'Iron Nova', preset: 'titan', pos: [-16, -18] },
          { id: 'rival-3', pilotName: 'Zero-G Kai', preset: 'mantis', pos: [18, -16] },
        ];
        rivals.forEach((r) => {
          const p = BOT_PRESETS[r.preset];
          spawnBot(
            r.id,
            {
              pilotName: r.pilotName,
              botName: p.botName,
              combatType: p.combatType,
              color: p.color,
              stats: { ...p.stats },
            },
            r.pos,
            'ai'
          );
        });
      }

      renderHud();
    }

    // Main 60Hz 1/6g Lunar Physics & Combat Loop
    stage.onTick((dt, elapsed) => {
      const mode = MODES[currentModeIdx].mode;

      for (const bot of bots.values()) {
        // Spin Gyroscope Stabilizer Rings proportional to Balance stat!
        const gyroSpeed = 1.5 + bot.profile.stats.balance * 0.65;
        bot.visuals.gyroGroup.rotation.y = elapsed * gyroSpeed;
        bot.visuals.gyroGroup.rotation.z = Math.sin(elapsed * 2) * 0.35;

        // Remote player smooth interpolation
        if (bot.controllerType === 'remote') {
          if (bot.targetNetX !== undefined) {
            bot.x += (bot.targetNetX - bot.x) * Math.min(1, dt * 12);
            bot.y += (bot.targetNetY - bot.y) * Math.min(1, dt * 12);
            bot.z += (bot.targetNetZ - bot.z) * Math.min(1, dt * 12);
          }
          bot.visuals.root.position.set(bot.x, bot.y, bot.z);
          bot.visuals.root.rotation.y = bot.heading;
          bot.visuals.bodyTiltGroup.rotation.z = bot.roll;
          continue;
        }

        // Tick Cooldowns & Active Stance Timers
        for (const k of Object.keys(bot.cooldowns)) {
          if (bot.cooldowns[k] > 0) bot.cooldowns[k] = Math.max(0, bot.cooldowns[k] - dt);
        }
        if (bot.stunTimer > 0) bot.stunTimer = Math.max(0, bot.stunTimer - dt);

        if (bot.stanceTimer > 0) {
          bot.stanceTimer -= dt;
          if (bot.stanceTimer <= 0) {
            bot.activeStance = null;
            bot.visuals.shieldDome.visible = false;
            bot.visuals.offenceArc.visible = false;
            redrawNameplate(bot);
          }
        }

        // Grab Beam 3D Visual Update
        if (bot.grabVisualTimer > 0 && bot.grabTargetPos) {
          bot.grabVisualTimer -= dt;
          const start = new THREE.Vector3(bot.x, bot.y + 0.9, bot.z);
          const end = bot.grabTargetPos;
          const dist = start.distanceTo(end);
          bot.visuals.grabBeam.visible = true;
          bot.visuals.grabBeam.position.copy(start).add(end).multiplyScalar(0.5);
          bot.visuals.grabBeam.scale.set(1, dist, 1);
          bot.visuals.grabBeam.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            end.clone().sub(start).normalize()
          );
        } else {
          bot.visuals.grabBeam.visible = false;
        }

        // Gather Driving Inputs
        let throttle = 0;
        let turn = 0;
        if (bot.stunTimer <= 0 && !isTypingInForm()) {
          if (bot.controllerType === 'local1') {
            if (keysDown.has('KeyW') || (mode !== 'duel2p' && keysDown.has('ArrowUp'))) throttle += 1;
            if (keysDown.has('KeyS') || (mode !== 'duel2p' && keysDown.has('ArrowDown'))) throttle -= 0.75;
            if (keysDown.has('KeyA') || (mode !== 'duel2p' && keysDown.has('ArrowLeft'))) turn += 1;
            if (keysDown.has('KeyD') || (mode !== 'duel2p' && keysDown.has('ArrowRight'))) turn -= 1;
          } else if (bot.controllerType === 'local2') {
            if (keysDown.has('ArrowUp')) throttle += 1;
            if (keysDown.has('ArrowDown')) throttle -= 0.75;
            if (keysDown.has('ArrowLeft')) turn += 1;
            if (keysDown.has('ArrowRight')) turn -= 1;
          } else if (bot.controllerType === 'ai') {
            const aiOut = updateAiBot(bot, dt);
            throttle = aiOut.throttle;
            turn = aiOut.turn;
          }
        }

        const { weight, balance } = bot.profile.stats;
        const turnSpeed = 2.25 + balance * 0.12;
        const accel = (24 - weight * 0.95) * (bot.grounded ? 1.0 : 0.32);

        bot.heading += turn * turnSpeed * dt;
        const fwdX = -Math.sin(bot.heading);
        const fwdZ = -Math.cos(bot.heading);

        bot.vx += fwdX * throttle * accel * dt;
        bot.vz += fwdZ * throttle * accel * dt;

        // Lunar Regolith Friction & Slippery Low-Gravity Drift
        const damping = bot.grounded ? Math.pow(0.16, dt) : Math.pow(0.88, dt);
        bot.vx *= damping;
        bot.vz *= damping;

        // 1/6 Moon Gravity Vertical Integration!
        bot.vy -= MOON_GRAVITY * dt * 2.1; // Scaled to arena meter units for crisp 1/6g feel

        bot.x = THREE.MathUtils.clamp(bot.x + bot.vx * dt, -ARENA_HALF + 3, ARENA_HALF - 3);
        bot.z = THREE.MathUtils.clamp(bot.z + bot.vz * dt, -ARENA_HALF + 3, ARENA_HALF - 3);
        bot.y += bot.vy * dt;

        const groundH = getLunarHeight(bot.x, bot.z);
        if (bot.y <= groundH) {
          // Launching off steep crater rims preserves upward slope velocity!
          const nextH = getLunarHeight(bot.x + bot.vx * 0.05, bot.z + bot.vz * 0.05);
          const slopeVy = (nextH - groundH) / 0.05;
          bot.y = groundH;
          if (slopeVy > 2.6 && Math.hypot(bot.vx, bot.vz) > 8.5) {
            bot.vy = Math.min(8.5, slopeVy * 0.65);
            bot.grounded = false;
          } else {
            bot.vy = 0;
            bot.grounded = true;
          }
        } else {
          bot.grounded = false;
        }

        // Repair / Boost Pad Check
        const pads = [
          [-20, 0],
          [20, 0],
          [0, -22],
          [0, 22],
        ];
        for (const [px, pz] of pads) {
          if (Math.hypot(bot.x - px, bot.z - pz) < 2.2 && bot.hp < bot.maxHp) {
            bot.hp = Math.min(bot.maxHp, bot.hp + dt * 12);
            redrawNameplate(bot);
          }
        }

        // Gyroscopic Balance Self-Righting vs Roll Tilt Physics
        const gyroStiff = 9.0 + balance * 2.2;
        bot.rollVel -= bot.roll * gyroStiff * dt;
        bot.rollVel *= Math.pow(0.08, dt);
        bot.roll = THREE.MathUtils.clamp(bot.roll + bot.rollVel * dt, -0.85, 0.85);

        // Align pitch/roll smoothly with Lunar Slope Normal
        const norm = getLunarNormal(bot.x, bot.z);
        const targetPitch = norm.z * 0.55;
        bot.pitch += (targetPitch - bot.pitch) * Math.min(1, dt * 8);

        // Spin wheels based on forward speed
        const speedSigned = bot.vx * fwdX + bot.vz * fwdZ;
        bot.visuals.wheels.forEach((w) => {
          w.rotation.x -= speedSigned * dt * 2.1;
        });

        bot.visuals.root.position.set(bot.x, bot.y, bot.z);
        bot.visuals.root.rotation.y = bot.heading;
        bot.visuals.bodyTiltGroup.rotation.z = bot.roll - norm.x * 0.45;
        bot.visuals.bodyTiltGroup.rotation.x = bot.pitch;
      }

      // Rover-to-Rover Physical Chassis Collisions (Momentum p = m * v!)
      const list = Array.from(bots.values());
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);
          const minSep = 2.65;
          if (dist > 0.001 && dist < minSep && Math.abs(a.y - b.y) < 2.6) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = minSep - dist;
            const ma = 4 + a.profile.stats.weight;
            const mb = 4 + b.profile.stats.weight;
            const totalM = ma + mb;

            if (a.controllerType !== 'remote') {
              a.x -= nx * overlap * (mb / totalM);
              a.z -= nz * overlap * (mb / totalM);
              a.vx -= nx * 5.5 * (mb / totalM);
              a.vz -= nz * 5.5 * (mb / totalM);
            }
            if (b.controllerType !== 'remote') {
              b.x += nx * overlap * (ma / totalM);
              b.z += nz * overlap * (ma / totalM);
              b.vx += nx * 5.5 * (ma / totalM);
              b.vz += nz * 5.5 * (ma / totalM);
            }
          }
        }
      }

      // Dynamic Camera Tracking (Follows Local Rover or Frames Both 2P Duelists!)
      const p1 = bots.get(myClientId);
      const p2 = bots.get('local-p2');
      if (mode === 'duel2p' && p1 && p2) {
        const midX = (p1.x + p2.x) * 0.5;
        const midY = (p1.y + p2.y) * 0.5;
        const midZ = (p1.z + p2.z) * 0.5;
        const sep = Math.hypot(p1.x - p2.x, p1.z - p2.z);
        const camDist = THREE.MathUtils.clamp(22 + sep * 0.72, 22, 62);
        const desiredCam = new THREE.Vector3(midX, midY + camDist * 0.62, midZ + camDist * 0.88);
        camera.position.lerp(desiredCam, Math.min(1, dt * 4));
        controls.target.lerp(new THREE.Vector3(midX, midY + 1, midZ), Math.min(1, dt * 6));
      } else if (p1) {
        const behindX = p1.x + Math.sin(p1.heading) * 16.5;
        const behindZ = p1.z + Math.cos(p1.heading) * 16.5;
        const desiredCam = new THREE.Vector3(behindX, p1.y + 9.2, behindZ);
        camera.position.lerp(desiredCam, Math.min(1, dt * 4.2));
        controls.target.lerp(new THREE.Vector3(p1.x, p1.y + 1.5, p1.z), Math.min(1, dt * 8));
      }

      // Broadcast 25Hz Network State in Online Mode
      if (wsConnected && ws && ws.readyState === 1 && p1) {
        netSyncAccum += dt;
        if (netSyncAccum >= 0.045) {
          netSyncAccum = 0;
          ws.send(JSON.stringify({ type: 'state', state: serializeBotState(p1) }));
          updateScoreboardDom();
        }
      }
    });

    loadMode(currentModeIdx);

    return {
      setLevel(idx) {
        loadMode(idx);
      },
      dispose() {
        clearTimeout(clashBannerTimer);
        disconnectWebSocket();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        Array.from(bots.keys()).forEach((id) => removeBot(id));
        clashBanner.remove();
        hangarDialog.remove();
        hud.remove();
        stage.dispose();
      },
    };
  },
};
