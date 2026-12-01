export default {
  id: 'submarine-explorer',
  order: 1,
  title: 'Submarine Pressure Explorer',
  category: 'Physics',
  multiplayer: true,
  badge: 'Multiplayer • 600 atm',
  accent: '#22d3ee',
  gradient: 'linear-gradient(160deg, #0b7285 0%, #06142e 55%, #030712 95%)',
  tagline: 'Dive 6,000m into the Hadal Abyss with live multiplayer crews! Trim ballast buoyancy, ping 3D sonar & upgrade hulls before 600-atm pressure implodes you!',
  levelCount: 3,
  load: () => import('./submarineExplorer.js').then((m) => m.submarineExplorerGame),
  svg: `
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <polygon points="150,82 285,48 285,126" fill="#7dd3fc" opacity="0.16"/>
      <circle cx="242" cy="88" r="24" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="242" cy="88" r="8" fill="#34d399"/>
      <g transform="translate(106, 84)">
        <rect x="-38" y="-15" width="68" height="30" rx="15" fill="#fbbf24"/>
        <rect x="-12" y="-27" width="18" height="14" rx="3" fill="#f59e0b"/>
        <circle cx="24" cy="0" r="12" fill="#7dd3fc"/>
        <rect x="-46" y="-8" width="8" height="16" rx="2" fill="#94a3b8"/>
      </g>
      <polygon points="45,180 62,136 79,180" fill="#27272a"/>
      <circle cx="62" cy="128" r="6" fill="#f97316" opacity="0.8"/>
    </svg>
  `,
  stemGuide: {
    title: 'Hydrostatic Pressure & Archimedes Buoyancy',
    html: `
      <p>Every <strong>10.06 meters</strong> of seawater above you adds another <strong>1 Atmosphere (14.7 PSI / 101.3 kPa)</strong> of crushing weight from all sides:</p>
      <code class="formula-pill">P = P₀ + ρ · g · d  (At 6,000m → P ≈ 600 atm!)</code>
      <p><strong>Why Titanium Spheres?</strong> Flat walls bend and buckle at corners under deep-sea pressure, whereas a hollow <strong>sphere</strong> distributes compressive stress evenly across its entire shell—just like the famous <em>DSV Alvin</em> and <em>Trieste</em>!</p>
      <p><strong>Archimedes' Principle (Ballast Tanks):</strong></p>
      <code class="formula-pill">F_net = (ρ_water · V_sub − m_total) · g</code>
      <p>Flooding ballast tanks with seawater increases <code>m_total</code> to sink; blowing compressed air pushes water out to rise!</p>
    `,
  },
};
