// Gravity Garden — fling planets around a star. Newtonian gravity, live orbit preview.
import * as THREE from 'three';
import { createStage, addStars } from '../lib/stage.js';
import { panel, slider, button, toast } from '../lib/ui.js';

const SUN_R = 1.6;
const TRAIL = 260;

function glowTexture(inner = 'rgba(255,220,120,1)', outer = 'rgba(255,120,20,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.25, 'rgba(255,190,80,0.55)');
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function mount(stageEl, root) {
  const S = createStage(stageEl, { background: 0x02030a, camPos: [0, 30, 26], shadows: false, envIntensity: 0 });
  const { scene, controls } = S;
  // Left mouse launches planets; right mouse rotates the view; wheel zooms.
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.minDistance = 8;
  controls.maxDistance = 140;
  addStars(scene, 3000);

  scene.add(new THREE.AmbientLight(0x6070a0, 0.5));
  scene.add(new THREE.PointLight(0xfff1c0, 70, 0, 1.2));

  // The star
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffa21f }));
  scene.add(sun);
  const glowTex = glowTexture();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(11);
  scene.add(glow);

  const grid = new THREE.PolarGridHelper(40, 16, 8, 64, 0x2a3566, 0x1a2244);
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  scene.add(grid);

  let GM = 40;
  let timeScale = 1;
  const planets = [];
  let celebrated = false;

  // ── UI ─────────────────────────────────────────
  const p = panel(root, 'left', `
    <h3>How to play</h3>
    <p><b>Click and drag</b> on the space around the star to launch a planet. The drag sets its speed and direction.</p>
    <p class="hint">Right-drag to turn the camera, scroll to zoom.</p>
    <h3 style="margin-top:12px">Challenge</h3>
    <p>Get <b>3 planets</b> to each finish <b>3 orbits</b> at the same time.</p>`);
  slider(p, { label: 'Star mass', min: 10, max: 100, value: 40, format: (v) => `${(v / 40).toFixed(2)}× Sun`, onInput: (v) => (GM = v) });
  slider(p, { label: 'Time speed', min: 0.25, max: 4, step: 0.25, value: 1, unit: '×', onInput: (v) => (timeScale = v) });
  button(p, 'Build a solar system', () => preset());
  button(p, 'Clear', () => clearAll(), 'ghost');
  const fact = document.createElement('p');
  fact.className = 'hint';
  fact.innerHTML = '🧠 <b>Fact:</b> planets close to a star must move faster to stay in orbit. Mercury circles the Sun in 88 days. Neptune takes 165 years!';
  p.appendChild(fact);

  const stats = panel(root, 'right', '');
  let lastHtml = '';
  function drawStats() {
    const alive = planets.length;
    const best = planets.reduce((m, q) => Math.max(m, q.orbits), 0);
    const steady = planets.filter((q) => q.orbits >= 3).length;
    const html = `<h3>Mission log</h3>
      <div class="stat">Planets in space <b>${alive}</b></div>
      <div class="stat">Most orbits by one planet <b>${best}</b></div>
      <div class="stat">Planets with 3+ orbits <b>${steady} / 3</b></div>
      <div class="stat">Crashed into star <b>${crashed}</b></div>
      <div class="stat">Lost in deep space <b>${lost}</b></div>`;
    if (html !== lastHtml) stats.innerHTML = lastHtml = html;
    if (!celebrated && steady >= 3) {
      celebrated = true;
      toast(root, '🌟 Stable solar system! 🌟', 2400);
    }
  }
  let crashed = 0, lost = 0;

  // ── Planets ────────────────────────────────────
  function addPlanet(pos, vel) {
    const hue = Math.random();
    const radius = 0.35 + Math.random() * 0.4;
    const color = new THREE.Color().setHSL(hue, 0.65, 0.55);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 32, 20),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 }),
    );
    mesh.position.copy(pos);
    scene.add(mesh);

    const trailPos = new Float32Array(TRAIL * 3);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    tg.setDrawRange(0, 0);
    const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
    trail.frustumCulled = false;
    scene.add(trail);

    planets.push({ mesh, trail, trailPos, trailN: 0, pos: pos.clone(), vel: vel.clone(), angle: 0, lastA: Math.atan2(pos.z, pos.x), orbits: 0 });
  }

  function removePlanet(q) {
    scene.remove(q.mesh, q.trail);
    q.mesh.geometry.dispose(); q.mesh.material.dispose();
    q.trail.geometry.dispose(); q.trail.material.dispose();
    planets.splice(planets.indexOf(q), 1);
  }

  function clearAll() {
    while (planets.length) removePlanet(planets[0]);
    crashed = lost = 0;
    celebrated = false;
    drawStats();
  }

  function preset() {
    clearAll();
    [5, 8, 11.5, 16, 22].forEach((r, i) => {
      const a = i * 1.7;
      const pos = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const speed = Math.sqrt(GM / r); // circular orbit speed: v = √(GM / r)
      const vel = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(speed);
      addPlanet(pos, vel);
    });
  }

  const acc = new THREE.Vector3();
  function accel(pos, out) {
    const r2 = pos.lengthSq() + 0.05;
    return out.copy(pos).multiplyScalar(-GM / (r2 * Math.sqrt(r2)));
  }

  S.onTick((dt) => {
    sun.rotation.y += dt * 0.2;
    glow.material.rotation += dt * 0.05;
    const steps = 8;
    const h = (dt * timeScale) / steps;
    for (const q of [...planets]) {
      for (let s = 0; s < steps; s++) {
        // semi-implicit Euler: update velocity from gravity, then position from velocity
        q.vel.addScaledVector(accel(q.pos, acc), h);
        q.pos.addScaledVector(q.vel, h);
      }
      const r = q.pos.length();
      if (r < SUN_R + 0.2) { crashed++; removePlanet(q); continue; }
      if (r > 110) { lost++; removePlanet(q); continue; }
      q.mesh.position.copy(q.pos);
      q.mesh.rotation.y += dt;

      // count orbits by adding up how far around the star it has travelled
      const a = Math.atan2(q.pos.z, q.pos.x);
      let d = a - q.lastA;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      q.angle += d;
      q.lastA = a;
      q.orbits = Math.floor(Math.abs(q.angle) / (Math.PI * 2));

      // trail: shift points back and add the newest one at the front
      q.trailPos.copyWithin(3, 0, (TRAIL - 1) * 3);
      q.trailPos[0] = q.pos.x; q.trailPos[1] = q.pos.y; q.trailPos[2] = q.pos.z;
      q.trailN = Math.min(q.trailN + 1, TRAIL);
      q.trail.geometry.setDrawRange(0, q.trailN);
      q.trail.geometry.attributes.position.needsUpdate = true;
    }
    drawStats();
  });

  // ── Launching (drag on the orbital plane) ──────
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let drag = null;

  const aimMat = new THREE.LineBasicMaterial({ color: 0xffd23f });
  const aim = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), aimMat);
  aim.visible = false;
  scene.add(aim);

  const PREVIEW = 700;
  const prevGeo = new THREE.BufferGeometry();
  prevGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PREVIEW * 3), 3));
  const preview = new THREE.Line(prevGeo, new THREE.LineDashedMaterial({ color: 0x9fd3ff, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.8 }));
  preview.frustumCulled = false;
  preview.visible = false;
  scene.add(preview);

  const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  ghost.visible = false;
  scene.add(ghost);

  function planeHit(e) {
    return S.rayFromEvent(e).intersectPlane(plane, hit) ? hit.clone() : null;
  }

  function launchVel() {
    return drag.end.clone().sub(drag.start).multiplyScalar(0.55);
  }

  function updatePreview() {
    const pos = drag.start.clone();
    const vel = launchVel();
    const arr = prevGeo.attributes.position.array;
    let n = 0;
    const h = 0.02, a = new THREE.Vector3();
    for (let i = 0; i < PREVIEW; i++) {
      for (let s = 0; s < 3; s++) {
        vel.addScaledVector(accel(pos, a), h);
        pos.addScaledVector(vel, h);
      }
      arr[n * 3] = pos.x; arr[n * 3 + 1] = pos.y; arr[n * 3 + 2] = pos.z;
      n++;
      if (pos.length() < SUN_R || pos.length() > 110) break;
    }
    prevGeo.setDrawRange(0, n);
    prevGeo.attributes.position.needsUpdate = true;
    preview.computeLineDistances();
    aim.geometry.setFromPoints([drag.start, drag.end]);
  }

  function onDown(e) {
    if (e.button !== 0) return;
    const pt = planeHit(e);
    if (!pt || pt.length() < SUN_R + 0.5) return;
    drag = { start: pt, end: pt.clone() };
    ghost.position.copy(pt);
    ghost.visible = aim.visible = preview.visible = true;
    updatePreview();
    S.dom.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!drag) return;
    const pt = planeHit(e);
    if (pt) { drag.end = pt; updatePreview(); }
  }
  function onUp() {
    if (!drag) return;
    addPlanet(drag.start, launchVel());
    drag = null;
    ghost.visible = aim.visible = preview.visible = false;
  }
  S.dom.addEventListener('pointerdown', onDown);
  S.dom.addEventListener('pointermove', onMove);
  S.dom.addEventListener('pointerup', onUp);
  S.dom.addEventListener('contextmenu', (e) => e.preventDefault());

  drawStats();

  return () => {
    glowTex.dispose();
    S.dispose();
  };
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const gravityGardenGame = wrapLabGame('gravity-garden', mount, 'Orbital Sandbox');
