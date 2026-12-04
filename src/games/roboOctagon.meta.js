export default {
  id: 'robo-octagon',
  order: 0,
  title: 'Robo-Octagon Kickboxers 3D',
  category: 'Physics',
  multiplayer: true,
  badge: 'Multiplayer • MMA Bots',
  accent: '#fb7185',
  gradient: 'linear-gradient(145deg, #4c0519 0%, #1e1b4b 55%, #090d1f 95%)',
  tagline: 'Bipedal 3D humanoid robot kickboxing inside a closed MMA Octagon! Fight in a Stadium, a Wave-Tossed Boat, an Icy Snow Peak, or a Moving Highway Semi-Truck!',
  levelCount: 3,
  load: () => import('./roboOctagon.js').then((m) => m.roboOctagonGame),
  svg: `
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- Octagon Floor & Cage Posts -->
      <polygon points="56,134 102,116 218,116 264,134 242,162 78,162" fill="#1e293b" stroke="#fb7185" stroke-width="2.5"/>
      <line x1="56" y1="66" x2="56" y2="134" stroke="#94a3b8" stroke-width="4"/>
      <line x1="264" y1="66" x2="264" y2="134" stroke="#94a3b8" stroke-width="4"/>
      <line x1="56" y1="74" x2="264" y2="74" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>
      <!-- Left Fighter (Flying Kick!) -->
      <g transform="translate(122, 92) rotate(-18)">
        <circle cx="0" cy="-24" r="9" fill="#38bdf8"/>
        <rect x="-9" y="-13" width="18" height="24" rx="4" fill="#0284c7"/>
        <line x1="8" y1="-8" x2="26" y2="-14" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>
        <line x1="-8" y1="-6" x2="-20" y2="4" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>
        <line x1="5" y1="10" x2="36" y2="0" stroke="#fbbf24" stroke-width="6" stroke-linecap="round"/>
        <line x1="-5" y1="10" x2="-14" y2="30" stroke="#38bdf8" stroke-width="6" stroke-linecap="round"/>
      </g>
      <!-- Right Heavyweight Fighter (Blocking / Countering) -->
      <g transform="translate(202, 98)">
        <rect x="-9" y="-30" width="18" height="14" rx="3" fill="#fb7185"/>
        <rect x="-15" y="-14" width="30" height="26" rx="5" fill="#e11d48"/>
        <line x1="-15" y1="-8" x2="-28" y2="-16" stroke="#fda4af" stroke-width="7" stroke-linecap="round"/>
        <line x1="15" y1="-8" x2="26" y2="2" stroke="#fda4af" stroke-width="7" stroke-linecap="round"/>
        <line x1="-9" y1="12" x2="-12" y2="36" stroke="#be123c" stroke-width="7" stroke-linecap="round"/>
        <line x1="9" y1="12" x2="12" y2="36" stroke="#be123c" stroke-width="7" stroke-linecap="round"/>
      </g>
      <circle cx="162" cy="86" r="11" fill="#fde047" opacity="0.88"/>
    </svg>
  `,
  stemGuide: {
    title: 'Bipedal Torque, Friction & Non-Inertial Reference Frames',
    html: `
      <p>Every Octagon location introduces a real physics force acting on two-legged humanoid robots:</p>
      <ul>
        <li>🚢 <strong>Stormy Ocean Boat (Inclined Plane Gravity):</strong> When waves tilt the Octagon by angle <code>θ</code>, gravity pulls fighters toward the low rail with acceleration:</li>
      </ul>
      <code class="formula-pill">a_slide = g · sin(θ)</code>
      <ul>
        <li>❄️ <strong>Snow &amp; Ice Patches (Kinetic Friction μ_k):</strong> Canvas mats have high grip (<code>μ ≈ 0.85</code>), whereas ice drops friction near zero (<code>μ ≈ 0.04</code>)—conserving momentum right into the steel cage!</li>
        <li>🚛 <strong>Moving Highway Semi-Truck (Non-Inertial Frame):</strong> When the truck brakes or swerves in traffic with acceleration <code>a_truck</code>, fighters feel an opposite inertial surge:</li>
      </ul>
      <code class="formula-pill">F_inertial = −m_robot · a_truck</code>
    `,
  },
};
