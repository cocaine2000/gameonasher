// Lazy-loaded 3D STEM Game Catalog — Scales to 100+ Multiplayer 3D Games!
// Drop a `<name>.meta.js` file in `src/games/` to auto-register new games with zero edits here.
const CORE_GAMES = [
  {
    id: 'lunar-bot-wars',
    order: 2,
    title: 'Lunar Bot Wars 3D',
    category: 'Physics',
    multiplayer: true,
    badge: 'Multiplayer • 1/6g',
    accent: '#34d399',
    gradient: 'radial-gradient(circle at 30% 25%, #1e293b 0%, #050814 85%)',
    tagline: 'Custom Rover Engineering & Live Moon Combat in 1/6g! Tune Range, Weight, Height & Balance — Grab > Defence, Offence > Grab, Defence > Offence!',
    levelCount: 3,
    load: () => import('./lunarBotWars.js').then((m) => m.lunarBotWarsGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="262" cy="36" r="18" fill="#2563eb"/>
        <path d="M0 142 Q 80 118 160 138 T 320 130 L 320 180 L 0 180 Z" fill="#334155"/>
        <g transform="translate(68, 108) rotate(-8)">
          <rect x="-26" y="-14" width="52" height="18" rx="4" fill="#fb7185"/>
          <polygon points="26,-10 50,-4 26,2" fill="#fda4af"/>
          <circle cx="-16" cy="8" r="8" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="16" cy="8" r="8" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
        </g>
        <g transform="translate(226, 98) rotate(10)">
          <circle cx="0" cy="-4" r="34" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6 4"/>
          <rect x="-28" y="-16" width="56" height="22" rx="5" fill="#fbbf24"/>
          <circle cx="-18" cy="10" r="9" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="18" cy="10" r="9" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
        </g>
        <line x1="118" y1="102" x2="192" y2="96" stroke="#fbbf24" stroke-width="4" stroke-dasharray="5 3"/>
        <circle cx="156" cy="98" r="10" fill="#34d399"/>
      </svg>
    `,
    stemGuide: {
      title: '1/6 Lunar Gravity, Center of Mass & Game Theory',
      html: `
        <p>The Moon has only <strong>16.6% (1/6) of Earth's surface gravity</strong> because its mass is 81 times smaller than Earth's:</p>
        <code class="formula-pill">g_Moon = 1.625 m/s² ≈ (1 / 6) · g_Earth</code>
        <p><strong>Chassis Engineering Trade-offs:</strong></p>
        <ul>
          <li>🏋️ <strong>Weight (Momentum p = m·v):</strong> Heavy rovers pack thicker hull armor and resist knockback, while lighter rovers accelerate faster and soar 6× higher off crater rims!</li>
          <li>📐 <strong>Height vs. Balance (Torque τ = h_CoG × F):</strong> A taller rover gets better crane leverage for 1/6g throws, but raises its <em>Center of Gravity</em>—requiring high <strong>Gyroscopic Balance</strong> so enemy hits don't tip it over!</li>
        </ul>
        <code class="formula-pill">🧲 Grab &gt; 🛡️ Defence • 🔥 Offence &gt; 🧲 Grab • 🛡️ Defence &gt; 🔥 Offence</code>
      `,
    },
  },
  {
    id: 'moon-rover-rumble',
    order: 3,
    title: 'Moon Rover Rumble',
    category: 'Physics',
    multiplayer: true,
    badge: '4-Letter Rooms',
    accent: '#ffd23f',
    gradient: 'linear-gradient(150deg, #4b5267 0%, #111522 85%)',
    tagline: 'Pick Ranger, Rammer, Comet, Bulwark, Mantis or Crab! Host a 4-letter online room code, play 2P on 1 keyboard, or battle AI bots!',
    levelCount: 1,
    load: () => import('./rover/index.js').then((m) => m.moonRoverRumbleGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="62" cy="40" r="22" fill="#1d4fa8"/>
        <circle cx="55" cy="36" r="8" fill="#3f7d3a"/>
        <path d="M0 138 Q 95 152 175 128 T 320 140 L 320 180 L 0 180 Z" fill="#475569"/>
        <g transform="translate(115, 114)">
          <rect x="-28" y="-16" width="56" height="18" rx="4" fill="#ff4d6d"/>
          <rect x="-12" y="-32" width="20" height="12" rx="3" fill="#ff4d6d"/>
          <circle cx="-18" cy="8" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
          <circle cx="0" cy="8" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
          <circle cx="18" cy="8" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
        </g>
        <g transform="translate(225, 106)">
          <rect x="-26" y="-16" width="52" height="18" rx="4" fill="#ffd23f"/>
          <line x1="-26" y1="-8" x2="-52" y2="-14" stroke="#e2e8f0" stroke-width="4"/>
          <circle cx="-16" cy="8" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
          <circle cx="16" cy="8" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
        </g>
      </svg>
    `,
    stemGuide: {
      title: 'Vacuum Ballistics & Mass Knockback',
      html: `
        <p>On the airless Moon, kicked-up regolith dust grains don't billow in clouds—every grain follows an exact parabolic trajectory and falls straight back down!</p>
        <code class="formula-pill">Knockback ∝ (1 + Height) / (Mass × Balance)</code>
        <p><strong>6 Distinct Rovers:</strong> Compare <em>Comet</em> (light &amp; ultra-fast, flies far when hit) vs. <em>Bulwark</em> (heavy 690 kg shield tank) vs. <em>Mantis</em> (tall long-reach grappler)!</p>
      `,
    },
  },
  {
    id: 'gravity-garden',
    title: 'Gravity Garden',
    category: 'Physics',
    badge: 'Orbital Sandbox',
    accent: '#818cf8',
    gradient: 'linear-gradient(150deg, #3b2a8f 0%, #0d1440 85%)',
    tagline: 'Click and drag in 3D space to fling planets around a glowing star — can you keep 3 planets in stable multi-orbits?',
    levelCount: 1,
    load: () => import('./gravityGarden.js').then((m) => m.gravityGardenGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="160" cy="90" rx="115" ry="52" fill="none" stroke="#6366f1" stroke-width="2" stroke-dasharray="5 4"/>
        <ellipse cx="160" cy="90" rx="72" ry="32" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
        <circle cx="160" cy="90" r="22" fill="#ffa21f"/>
        <circle cx="232" cy="90" r="8" fill="#38bdf8"/>
        <circle cx="72" cy="62" r="10" fill="#34d399"/>
        <circle cx="215" cy="132" r="7" fill="#fb7185"/>
      </svg>
    `,
    stemGuide: {
      title: 'Kepler Orbits & Circular Orbital Velocity',
      html: `
        <p>To stay in a circular orbit at distance <code>r</code> from a star of mass <code>M</code>, a planet must move at an exact sideways speed so gravity bends its path into a circle:</p>
        <code class="formula-pill">v_orbit = √(G · M / r)</code>
        <p>That's why inner planets like <strong>Mercury</strong> whip around the Sun in just 88 days, while distant <strong>Neptune</strong> takes 165 Earth years!</p>
      `,
    },
  },
  {
    id: 'planet-smasher',
    title: 'Planet Smasher 3D',
    category: 'Physics',
    badge: 'Astrophysics',
    accent: '#38bdf8',
    gradient: 'radial-gradient(circle at 30% 35%, #1e3a8a 0%, #090d1f 85%)',
    tagline: 'Whip space probes around 3D gravity wells — or hurl iron asteroids at Terra-X to measure craters & megatons!',
    levelCount: 4,
    load: () => import('./planetSmasher.js').then((m) => m.planetSmasherGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="planetG" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#60a5fa"/>
            <stop offset="100%" stop-color="#1d4ed8"/>
          </radialGradient>
        </defs>
        <path d="M20 150 Q 150 180 280 35" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6 5"/>
        <ellipse cx="160" cy="95" rx="74" ry="22" fill="none" stroke="#a855f7" stroke-width="5" opacity="0.65" transform="rotate(-18 160 95)"/>
        <circle cx="160" cy="95" r="38" fill="url(#planetG)"/>
        <circle cx="272" cy="40" r="14" fill="none" stroke="#fbbf24" stroke-width="4"/>
        <circle cx="272" cy="40" r="5" fill="#34d399"/>
        <circle cx="75" cy="142" r="8" fill="#f97316"/>
      </svg>
    `,
    stemGuide: {
      title: 'Orbital Mechanics & Impact Energy',
      html: `
        <p>Every planet and star curves the space around it! Isaac Newton discovered that gravity pulls harder when masses are larger and closer together:</p>
        <code class="formula-pill">F = G · (m₁ · m₂) / r²</code>
        <p><strong>Asteroid Kinetic Energy:</strong> In Sandbox Mode, doubling an asteroid's speed <strong>quadruples</strong> its explosive impact energy:</p>
        <code class="formula-pill">KE = ½ · m · v²</code>
      `,
    },
  },
  {
    id: 'launch-lab',
    title: 'Launch Lab',
    category: 'Physics',
    badge: 'Ballistics',
    accent: '#fb7185',
    gradient: 'linear-gradient(150deg, #d1495b 0%, #4a1020 85%)',
    tagline: 'Dial in cannon angle & speed to hit distant bullseyes and mid-air rings across Earth, the Moon, and Mars!',
    levelCount: 1,
    load: () => import('./launchLab.js').then((m) => m.launchLabGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M44 138 Q 150 18 262 138" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="5 5"/>
        <circle cx="44" cy="138" r="14" fill="#8b5a2b"/>
        <rect x="38" y="118" width="42" height="12" rx="4" fill="#2e3440" transform="rotate(-32 44 132)"/>
        <ellipse cx="182" cy="74" rx="8" ry="22" fill="none" stroke="#ff3d7f" stroke-width="4"/>
        <ellipse cx="262" cy="140" rx="22" ry="7" fill="#ffffff"/>
        <ellipse cx="262" cy="140" rx="12" ry="4" fill="#d1495b"/>
      </svg>
    `,
    stemGuide: {
      title: 'Parabolic Trajectories Across Worlds',
      html: `
        <p>Horizontal distance on flat ground depends on launch speed squared, launch angle, and planetary gravity:</p>
        <code class="formula-pill">Range = v² · sin(2θ) / g</code>
        <p>Notice that complementary angles like <strong>30° and 60°</strong> land at the exact same spot—60° just arcs much higher into the sky!</p>
      `,
    },
  },
  {
    id: 'siege-lab',
    title: 'Siege Lab 3D',
    category: 'Physics',
    badge: '3D Destruction',
    accent: '#fb923c',
    gradient: 'linear-gradient(135deg, #3b1d14 0%, #111827 85%)',
    tagline: 'Fire boulders, osmium cores & shockwave bombs into 3D block fortresses across Moon, Mars, Earth & Jupiter!',
    levelCount: 4,
    load: () => import('./siegeLab.js').then((m) => m.siegeLabGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M48 132 Q 145 20 238 118" fill="none" stroke="#fbbf24" stroke-width="3" stroke-dasharray="6 4"/>
        <rect x="30" y="128" width="40" height="18" rx="4" fill="#475569"/>
        <rect x="44" y="112" width="38" height="12" rx="4" fill="#38bdf8" transform="rotate(-30 48 122)"/>
        <rect x="220" y="96" width="16" height="50" fill="#64748b"/>
        <rect x="256" y="96" width="16" height="50" fill="#64748b"/>
        <rect x="214" y="84" width="64" height="12" fill="#94a3b8"/>
        <polygon points="246,56 258,70 246,84 234,70" fill="#34d399"/>
        <circle cx="152" cy="68" r="10" fill="#fb7185"/>
      </svg>
    `,
    stemGuide: {
      title: 'Rigid-Body Collisions & Momentum',
      html: `
        <p>Heavier projectiles like <strong>Osmium</strong> carry greater momentum (<code>p = m·v</code>) and kinetic energy into stone fortresses:</p>
        <code class="formula-pill">KE = ½ · m · v²</code>
        <p>Switch between Moon (<code>1.62 m/s²</code>) and Jupiter (<code>24.79 m/s²</code>) to watch gravity reshape every 3D block collapse!</p>
      `,
    },
  },
  {
    id: 'pendulum-wave',
    title: 'Pendulum Wave',
    category: 'Physics',
    badge: 'Wave Harmonics',
    accent: '#c084fc',
    gradient: 'linear-gradient(150deg, #8338ec 0%, #240b47 85%)',
    tagline: 'Release up to 24 tuned 3D pendulums that morph into mesmerizing snakes, double-helices & chaos — then snap back in sync!',
    levelCount: 1,
    load: () => import('./pendulumWave.js').then((m) => m.pendulumWaveGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="40" y="24" width="240" height="6" rx="3" fill="#cbd5e1"/>
        <line x1="70" y1="30" x2="58" y2="132" stroke="#94a3b8" stroke-width="2"/>
        <line x1="110" y1="30" x2="122" y2="124" stroke="#94a3b8" stroke-width="2"/>
        <line x1="150" y1="30" x2="168" y2="115" stroke="#94a3b8" stroke-width="2"/>
        <line x1="190" y1="30" x2="176" y2="106" stroke="#94a3b8" stroke-width="2"/>
        <line x1="230" y1="30" x2="215" y2="96" stroke="#94a3b8" stroke-width="2"/>
        <circle cx="58" cy="132" r="10" fill="#fb7185"/>
        <circle cx="122" cy="124" r="10" fill="#fbbf24"/>
        <circle cx="168" cy="115" r="10" fill="#34d399"/>
        <circle cx="176" cy="106" r="10" fill="#38bdf8"/>
        <circle cx="215" cy="96" r="10" fill="#c084fc"/>
      </svg>
    `,
    stemGuide: {
      title: 'Galileo’s Pendulum Law & Beat Frequencies',
      html: `
        <p>Galileo noticed that a pendulum's period depends <strong>only on string length and gravity</strong>—never on how heavy the bob is!</p>
        <code class="formula-pill">T = 2π · √(L / g)</code>
        <p>In this apparatus, the longest pendulum completes <strong>51 swings</strong> in 60 seconds, the next completes <strong>52</strong>, then <strong>53</strong>… so at exactly <code>t = 60 s</code>, every single ball realigns in unison!</p>
      `,
    },
  },
  {
    id: 'fold-cube',
    title: 'Fold-a-Cube',
    category: 'Logic',
    badge: '3D Geometry',
    accent: '#2dd4bf',
    gradient: 'linear-gradient(150deg, #2a9d8f 0%, #103531 85%)',
    tagline: 'Predict whether a 6-square flat hexomino folds into a closed cube — then watch it hinge up in 3D and hunt all 11 nets!',
    levelCount: 1,
    load: () => import('./foldCube.js').then((m) => m.foldCubeGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g transform="translate(85, 38)" stroke="#ffffff" stroke-width="2">
          <rect x="34" y="0" width="32" height="32" fill="#ff595e"/>
          <rect x="0" y="32" width="32" height="32" fill="#ffca3a"/>
          <rect x="34" y="32" width="32" height="32" fill="#8ac926"/>
          <rect x="68" y="32" width="32" height="32" fill="#1982c4"/>
          <rect x="34" y="64" width="32" height="32" fill="#6a4c93"/>
          <rect x="34" y="96" width="32" height="32" fill="#ff924c"/>
        </g>
        <text x="235" y="102" font-size="42" text-anchor="middle" fill="#ffd23f" font-weight="900">? → 🧊</text>
      </svg>
    `,
    stemGuide: {
      title: 'Hexominoes & The 11 Cube Nets',
      html: `
        <p>There are <strong>35 distinct hexominoes</strong> (flat shapes made of 6 edge-joined squares), and out of those 35, <strong>exactly 11</strong> fold into a closed 3D cube without overlapping faces!</p>
        <code class="formula-pill">Euler’s Polyhedron Formula: V − E + F = 2 (8 − 12 + 6 = 2)</code>
      `,
    },
  },
  {
    id: 'laser-prism',
    title: 'Laser Prism 3D',
    category: 'Logic',
    badge: 'Optics & RGB',
    accent: '#e879f9',
    gradient: 'linear-gradient(135deg, #2e1065 0%, #090d1f 85%)',
    tagline: 'Rotate 3D silver mirrors & glass beam splitters to mix Red, Green & Blue lasers into pure crystal wavelengths!',
    levelCount: 4,
    load: () => import('./laserPrism.js').then((m) => m.laserPrismGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="35" y1="60" x2="145" y2="60" stroke="#ff3355" stroke-width="5"/>
        <line x1="35" y1="125" x2="145" y2="125" stroke="#38bdf8" stroke-width="5"/>
        <line x1="145" y1="60" x2="145" y2="95" stroke="#ff3355" stroke-width="5"/>
        <line x1="145" y1="125" x2="145" y2="95" stroke="#38bdf8" stroke-width="5"/>
        <line x1="145" y1="95" x2="265" y2="95" stroke="#e879f9" stroke-width="7"/>
        <rect x="133" y="50" width="24" height="6" fill="#f8fafc" transform="rotate(45 145 60)"/>
        <rect x="133" y="122" width="24" height="6" fill="#f8fafc" transform="rotate(-45 145 125)"/>
        <polygon points="268,72 288,95 268,118 248,95" fill="#e879f9"/>
      </svg>
    `,
    stemGuide: {
      title: 'Law of Reflection & Additive Color',
      html: `
        <p>When a laser beam hits a flat mirror, the angle it bounces off equals the exact angle it arrived:</p>
        <code class="formula-pill">Angle of Incidence (θᵢ) = Angle of Reflection (θᵣ)</code>
        <p>Overlapping Red, Green, and Blue light beams add wavelengths to form Yellow, Cyan, Magenta, and White!</p>
      `,
    },
  },
  {
    id: 'laser-lab',
    title: 'Laser Lab: Endless',
    category: 'Logic',
    badge: 'Infinite Puzzles',
    accent: '#22d3ee',
    gradient: 'linear-gradient(150deg, #00a6a6 0%, #052c33 85%)',
    tagline: 'Endless procedurally generated 3D mirror mazes with decoy mirrors — flip 45° mirrors to thread one laser through every crystal!',
    levelCount: 1,
    load: () => import('./laserLab.js').then((m) => m.laserLabGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <polyline points="35,90 120,90 120,45 225,45 225,135 285,135" fill="none" stroke="#ff3b3b" stroke-width="5"/>
        <rect x="108" y="86" width="24" height="6" fill="#e2e8f0" transform="rotate(-45 120 90)"/>
        <rect x="108" y="42" width="24" height="6" fill="#e2e8f0" transform="rotate(-45 120 45)"/>
        <rect x="213" y="42" width="24" height="6" fill="#e2e8f0" transform="rotate(45 225 45)"/>
        <rect x="213" y="132" width="24" height="6" fill="#e2e8f0" transform="rotate(45 225 135)"/>
        <polygon points="175,30 187,45 175,60 163,45" fill="#66e0ff"/>
        <polygon points="265,120 277,135 265,150 253,135" fill="#66e0ff"/>
      </svg>
    `,
    stemGuide: {
      title: 'Procedural Solvability & 45° Periscopes',
      html: `
        <p>Every puzzle in Laser Lab is generated backward from a valid non-self-intersecting ray walk—guaranteeing <strong>100% mathematical solvability</strong> even as decoy mirrors appear at higher levels!</p>
        <code class="formula-pill">45° Mirror Tilt → 2 × 45° = 90° Beam Deflection</code>
      `,
    },
  },
  {
    id: 'circuit-flip',
    title: 'Circuit Flip',
    category: 'Logic',
    badge: 'Parity Puzzle',
    accent: '#60a5fa',
    gradient: 'linear-gradient(150deg, #4361ee 0%, #121d54 85%)',
    tagline: 'Each tap flips a 3D tile plus its 4 neighbors! Scale from 3×3 up to 5×5 boards and power every tile simultaneously.',
    levelCount: 1,
    load: () => import('./circuitFlip.js').then((m) => m.circuitFlipGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g transform="translate(98, 28)">
          <rect x="0" y="0" width="36" height="36" rx="6" fill="#40d8ff"/>
          <rect x="44" y="0" width="36" height="36" rx="6" fill="#3a4570"/>
          <rect x="88" y="0" width="36" height="36" rx="6" fill="#40d8ff"/>
          <rect x="0" y="44" width="36" height="36" rx="6" fill="#3a4570"/>
          <rect x="44" y="44" width="36" height="36" rx="6" fill="#ffd23f"/>
          <rect x="88" y="44" width="36" height="36" rx="6" fill="#3a4570"/>
          <rect x="0" y="88" width="36" height="36" rx="6" fill="#40d8ff"/>
          <rect x="44" y="88" width="36" height="36" rx="6" fill="#3a4570"/>
          <rect x="88" y="88" width="36" height="36" rx="6" fill="#40d8ff"/>
        </g>
      </svg>
    `,
    stemGuide: {
      title: 'Modulo-2 Arithmetic & Commutativity',
      html: `
        <p>Circuit Flip (known in math as <em>Lights Out</em> over the finite field <code>GF(2)</code>) has two superpower shortcuts:</p>
        <code class="formula-pill">Tap + Tap = 0 (mod 2) • Order of taps NEVER matters!</code>
        <p>Because pressing a tile twice cancels out completely, no optimal solution ever taps the same tile more than once!</p>
      `,
    },
  },
  {
    id: 'holo-cube',
    title: 'Holo-Cube Architect',
    category: 'Logic',
    badge: '3D Spatial CAD',
    accent: '#a78bfa',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #090d1f 85%)',
    tagline: 'Sculpt 3D neon voxel holograms so their shadows simultaneously match the Top, Front & Side CAD wall blueprints!',
    levelCount: 4,
    load: () => import('./holoCube.js').then((m) => m.holoCubeGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="52" y="42" width="54" height="54" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
        <rect x="52" y="78" width="36" height="18" fill="#10b981" opacity="0.8"/>
        <rect x="52" y="60" width="18" height="18" fill="#10b981" opacity="0.8"/>
        <g transform="translate(175, 95)">
          <polygon points="0,-38 34,-20 0,-2 -34,-20" fill="#7dd3fc"/>
          <polygon points="-34,-20 0,-2 0,36 -34,18" fill="#0284c7"/>
          <polygon points="34,-20 0,-2 0,36 34,18" fill="#0369a1"/>
        </g>
      </svg>
    `,
    stemGuide: {
      title: 'Orthographic Projections & 3D CAD',
      html: `
        <p>Architects, mechanical engineers, and 3D game artists represent 3D objects on flat blueprints using three 90° <strong>Orthographic Projections</strong>:</p>
        <code class="formula-pill">Front (X, Y) • Side (Z, Y) • Plan / Top (X, Z)</code>
      `,
    },
  },
  {
    id: 'binary-bulbs',
    title: 'Binary Bulbs',
    category: 'Math',
    badge: 'Bits & Bytes',
    accent: '#fde047',
    gradient: 'linear-gradient(150deg, #b5892e 0%, #302207 85%)',
    tagline: 'Click glowing 3D Edison filament bulbs (128, 64, 32, 16, 8, 4, 2, 1) to build target numbers in base-2 binary!',
    levelCount: 1,
    load: () => import('./binaryBulbs.js').then((m) => m.binaryBulbsGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g transform="translate(58, 92)">
          <circle cx="0" cy="-16" r="20" fill="#ffd23f"/>
          <rect x="-8" y="4" width="16" height="12" fill="#94a3b8"/>
          <text x="0" y="36" font-size="14" fill="#fde68a" text-anchor="middle" font-weight="800">8 (1)</text>
        </g>
        <g transform="translate(126, 92)">
          <circle cx="0" cy="-16" r="20" fill="#475569"/>
          <rect x="-8" y="4" width="16" height="12" fill="#94a3b8"/>
          <text x="0" y="36" font-size="14" fill="#94a3b8" text-anchor="middle" font-weight="800">4 (0)</text>
        </g>
        <g transform="translate(194, 92)">
          <circle cx="0" cy="-16" r="20" fill="#ffd23f"/>
          <rect x="-8" y="4" width="16" height="12" fill="#94a3b8"/>
          <text x="0" y="36" font-size="14" fill="#fde68a" text-anchor="middle" font-weight="800">2 (1)</text>
        </g>
        <g transform="translate(262, 92)">
          <circle cx="0" cy="-16" r="20" fill="#ffd23f"/>
          <rect x="-8" y="4" width="16" height="12" fill="#94a3b8"/>
          <text x="0" y="36" font-size="14" fill="#fde68a" text-anchor="middle" font-weight="800">1 (1)</text>
        </g>
        <text x="160" y="36" font-size="22" fill="#ffd23f" text-anchor="middle" font-weight="900">1011₂ = 11</text>
      </svg>
    `,
    stemGuide: {
      title: 'Base-2 Binary & How Transistors Count',
      html: `
        <p>Inside every CPU, billions of microscopic transistors switch between just two states: <strong>ON (1)</strong> and <strong>OFF (0)</strong>. Each bit position doubles in value from right to left:</p>
        <code class="formula-pill">128 • 64 • 32 • 16 • 8 • 4 • 2 • 1  (1 Byte = 0 to 255)</code>
      `,
    },
  },
  {
    id: 'tower-shuffle',
    title: 'Tower Shuffle',
    category: 'Math',
    badge: 'Recursion 2ⁿ−1',
    accent: '#fb923c',
    gradient: 'linear-gradient(150deg, #f4a259 0%, #582a0b 85%)',
    tagline: 'Move 3 to 8 rainbow 3D disks to the right peg without ever placing larger on smaller — or watch the recursive robot solve it!',
    levelCount: 1,
    load: () => import('./towerShuffle.js').then((m) => m.towerShuffleGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="35" y="142" width="250" height="12" rx="4" fill="#7a4a26"/>
        <rect x="82" y="54" width="8" height="88" fill="#d9c7a7"/>
        <rect x="156" y="54" width="8" height="88" fill="#d9c7a7"/>
        <rect x="230" y="54" width="8" height="88" fill="#d9c7a7"/>
        <rect x="48" y="126" width="76" height="16" rx="6" fill="#38bdf8"/>
        <rect x="58" y="108" width="56" height="16" rx="6" fill="#34d399"/>
        <rect x="68" y="90" width="36" height="16" rx="6" fill="#fbbf24"/>
        <rect x="210" y="126" width="48" height="16" rx="6" fill="#fb7185"/>
      </svg>
    `,
    stemGuide: {
      title: 'Towers of Hanoi & Recursive Algorithms',
      html: `
        <p>To move <code>n</code> disks to the goal peg, you must first move <code>n − 1</code> disks to the middle peg, move the largest disk once, and then move the <code>n − 1</code> disks on top of it!</p>
        <code class="formula-pill">Minimum Moves M(n) = 2 · M(n − 1) + 1 = 2ⁿ − 1</code>
        <p>For 4 disks that's <strong>15 moves</strong>; for 8 disks it's <strong>255 moves</strong>; for 64 disks it would take 585 billion years at 1 move per second!</p>
      `,
    },
  },
  {
    id: 'fractal-forest',
    title: 'Fractal Forest',
    category: 'Math',
    badge: '40k Branches',
    accent: '#4ade80',
    gradient: 'linear-gradient(150deg, #3a7d44 0%, #0d2612 85%)',
    tagline: 'Sculpt a 3D tree up to 40,000 branches from one simple recursive rule — morph angles, twist, wildness & seasons in real time!',
    levelCount: 1,
    load: () => import('./fractalForest.js').then((m) => m.fractalForestGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="160" y1="156" x2="160" y2="108" stroke="#8b5a2b" stroke-width="9" stroke-linecap="round"/>
        <line x1="160" y1="108" x2="126" y2="74" stroke="#8b5a2b" stroke-width="6" stroke-linecap="round"/>
        <line x1="160" y1="108" x2="194" y2="74" stroke="#8b5a2b" stroke-width="6" stroke-linecap="round"/>
        <line x1="126" y1="74" x2="102" y2="48" stroke="#8b5a2b" stroke-width="4"/>
        <line x1="126" y1="74" x2="144" y2="46" stroke="#8b5a2b" stroke-width="4"/>
        <line x1="194" y1="74" x2="176" y2="46" stroke="#8b5a2b" stroke-width="4"/>
        <line x1="194" y1="74" x2="218" y2="48" stroke="#8b5a2b" stroke-width="4"/>
        <circle cx="102" cy="44" r="14" fill="#4ade80"/>
        <circle cx="144" cy="42" r="15" fill="#22c55e"/>
        <circle cx="176" cy="42" r="15" fill="#4ade80"/>
        <circle cx="218" cy="44" r="14" fill="#22c55e"/>
      </svg>
    `,
    stemGuide: {
      title: 'Self-Similarity & Exponential Geometric Series',
      html: `
        <p>Fractals repeat the same branching rule at smaller and smaller scales—just like real trees, river deltas, lightning bolts, and human lungs!</p>
        <code class="formula-pill">Total Branches = 1 + b + b² + … + bᵈ = (bᵈ⁺¹ − 1) / (b − 1)</code>
      `,
    },
  },
  {
    id: 'rover-bot',
    title: 'Rover Bot: Mars Coder',
    category: 'Engineering',
    badge: 'Robotics & Code',
    accent: '#34d399',
    gradient: 'linear-gradient(135deg, #431407 0%, #0f172a 85%)',
    tagline: 'Write compact command queues & reusable subroutines to pilot a 6-wheel 3D Mars Rover over craters & laser gates!',
    levelCount: 4,
    load: () => import('./roverBot.js').then((m) => m.roverBotGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="40" y="124" width="240" height="18" rx="6" fill="#9a3412"/>
        <rect x="108" y="88" width="66" height="28" rx="6" fill="#f8fafc"/>
        <rect x="150" y="64" width="22" height="16" rx="4" fill="#fbbf24"/>
        <line x1="161" y1="80" x2="161" y2="88" stroke="#94a3b8" stroke-width="5"/>
        <circle cx="118" cy="120" r="11" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
        <circle cx="141" cy="120" r="11" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
        <circle cx="164" cy="120" r="11" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
        <polygon points="242,84 256,102 242,120 228,102" fill="#34d399"/>
      </svg>
    `,
    stemGuide: {
      title: 'Space Robotics & Subroutines',
      html: `
        <p>Radio signals take between <strong>4 and 24 minutes</strong> to travel from Earth to Mars! NASA engineers upload autonomous command sequences and subroutines.</p>
        <code class="formula-pill">DRY Principle: "Don't Repeat Yourself"</code>
      `,
    },
  },
  {
    id: 'bridge-stress',
    title: 'Bridge Stress 3D',
    category: 'Engineering',
    badge: 'Civil Engineering',
    accent: '#fbbf24',
    gradient: 'linear-gradient(135deg, #1e293b 0%, #0b1324 85%)',
    tagline: 'Engineer a 3D steel truss bridge on a budget and watch live tension & compression heatmaps as a Cyber-Hauler crosses!',
    levelCount: 3,
    load: () => import('./bridgeStress.js').then((m) => m.bridgeStressGame),
    svg: `
      <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="20" y="112" width="45" height="55" fill="#334155"/>
        <rect x="255" y="112" width="45" height="55" fill="#334155"/>
        <line x1="65" y1="114" x2="255" y2="114" stroke="#94a3b8" stroke-width="6"/>
        <polyline points="65,114 112,62 160,114 208,62 255,114" fill="none" stroke="#38bdf8" stroke-width="4"/>
        <line x1="112" y1="62" x2="208" y2="62" stroke="#fb7185" stroke-width="4"/>
        <rect x="138" y="96" width="42" height="14" rx="3" fill="#e2e8f0"/>
      </svg>
    `,
    stemGuide: {
      title: 'Trusses, Tension & Compression',
      html: `
        <p>Triangles cannot deform without lengthening or shortening their sides! Watch top chords glow Blue under compression while bottom chords glow Red under tension:</p>
        <code class="formula-pill">Axial Strain ε = (L − L₀) / L₀</code>
      `,
    },
  },
];

// Auto-discover drop-in `*.meta.js` game manifests for effortless 100+ game scaling!
const discoveredModules = import.meta.glob('./*.meta.js', { eager: true });
const discoveredGames = Object.values(discoveredModules)
  .map((m) => m.default)
  .filter((g) => g && g.id);

const mergedById = new Map();
for (const g of [...discoveredGames, ...CORE_GAMES]) {
  if (!mergedById.has(g.id)) mergedById.set(g.id, g);
}

export const GAMES = Array.from(mergedById.values()).sort(
  (a, b) => (a.order ?? 100) - (b.order ?? 100)
);

