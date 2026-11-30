// Lazy-loaded 3D Game Catalog — scales cleanly to 100+ games!
// Each game chunk is fetched on demand only when a player clicks its card.
export const GAMES = [
  {
    id: 'lunar-bot-wars',
    title: 'Lunar Bot Wars 3D',
    category: 'Physics',
    badge: 'Multiplayer • 1/6g',
    accent: '#34d399',
    gradient: 'radial-gradient(circle at 30% 25%, #1e293b 0%, #050814 85%)',
    tagline: 'Multiplayer Moon Rover combat in 1/6 gravity! Tune Range, Weight, Height & Balance — Grab > Defence, Offence > Grab, Defence > Offence!',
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
        <p><strong>Non-Transitive Game Theory (Combat Triangle):</strong></p>
        <code class="formula-pill">🧲 Grab &gt; 🛡️ Defence • 🔥 Offence &gt; 🧲 Grab • 🛡️ Defence &gt; 🔥 Offence</code>
        <p>⚖️ <strong>Balance Type (1/3 + 1/3 + 1/3):</strong> Splitting power equally across Offence, Defence, and Grab creates a game-theory <em>Nash Equilibrium</em>—zero type weaknesses against any specialist!</p>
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
        <p><strong>Gravity Assist (Slingshot):</strong> Real NASA spacecraft like <em>Voyager 1</em> and <em>Juno</em> dive close behind giant planets like Jupiter to bend their path and steal orbital momentum—boosting speed without burning fuel!</p>
        <p><strong>Asteroid Kinetic Energy:</strong> In Sandbox Mode, doubling an asteroid's speed <strong>quadruples</strong> its explosive impact energy:</p>
        <code class="formula-pill">KE = ½ · m · v²</code>
      `,
    },
  },
  {
    id: 'siege-lab',
    title: 'Siege Lab 3D',
    category: 'Physics',
    badge: '3D Physics',
    accent: '#fb923c',
    gradient: 'linear-gradient(135deg, #3b1d14 0%, #111827 85%)',
    tagline: 'Fire boulders, osmium cores & shockwave bombs across Moon, Mars, Earth & Jupiter gravity in real-time 3D!',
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
      title: 'Projectile Motion & Planetary Gravity',
      html: `
        <p>A launched projectile follows a curved <strong>parabola</strong> because horizontal velocity stays steady while gravity accelerates it downward every second!</p>
        <code class="formula-pill">Range = (v₀² · sin(2θ)) / g</code>
        <p><strong>45° Sweet Spot:</strong> On flat ground with no air drag, a 45° launch angle gives the maximum horizontal distance.</p>
        <p><strong>Planetary Gravity:</strong> On the Moon (<code>g = 1.62 m/s²</code>), the exact same cannon shot travels <strong>6 times farther</strong> than on Earth (<code>9.81 m/s²</code>), while Jupiter's crushing gravity (<code>24.79 m/s²</code>) pulls boulders straight down!</p>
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
        <p><strong>Additive Light Mixing (RGB):</strong> Unlike paint (which subtracts light), overlapping colored light beams <em>add</em> their wavelengths together—just like the pixels on your screen!</p>
        <ul>
          <li>🔴 Red + 🔵 Blue = 🟣 <strong>Magenta</strong></li>
          <li>🔴 Red + 🟢 Green = 🟡 <strong>Yellow</strong></li>
          <li>🔴 Red + 🟢 Green + 🔵 Blue = ⚪ <strong>Pure White Light</strong></li>
        </ul>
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
        <p>Radio signals take between <strong>4 and 24 minutes</strong> to travel from Earth to Mars! Because of light-speed lag, NASA engineers can't drive <em>Perseverance</em> with a live joystick—they upload autonomous command sequences.</p>
        <code class="formula-pill">DRY Principle: "Don't Repeat Yourself"</code>
        <p><strong>Subroutines (Macro M1):</strong> Packing a repeating pattern like <code>[Move, Right, Move, Left]</code> inside <strong>M1</strong> and calling it 3 times turns 12 lines of code into just 7!</p>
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
        <p><strong>Spatial Surprising Fact:</strong> Multiple different 3D voxel sculptures can cast the <em>exact same</em> three shadows! Finding the sculpture with the fewest cubes is an optimization problem in computational geometry.</p>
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
        <p>Why is every bridge crane, roller coaster, and roof frame built out of <strong>triangles</strong>? Because a square frame collapses sideways when pushed, while a triangle cannot change shape without lengthening or shortening its sides!</p>
        <code class="formula-pill">Axial Strain ε = (L − L₀) / L₀</code>
        <ul>
          <li>🔵 <strong>Compression:</strong> Pushing force that squeezes top truss chords together.</li>
          <li>🔴 <strong>Tension:</strong> Pulling force that stretches bottom chords and cables apart.</li>
        </ul>
      `,
    },
  },
];
