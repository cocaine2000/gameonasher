// Launch Lab — projectile motion on different worlds.
import * as THREE from 'three';
import { createStage, addDefaultLights } from '../lib/stage.js';
import { panel, slider, button, toast, el } from '../lib/ui.js';

const WORLDS = {
  Earth: { g: 9.8, ground: 0x4f8a3c, sky: 0x8ec9ff, fog: 0xbfe3ff },
  Moon: { g: 1.62, ground: 0x8d8d93, sky: 0x05060c, fog: 0x05060c },
  Mars: { g: 3.71, ground: 0xb5552c, sky: 0xe0a070, fog: 0xe8b58a },
};

export function mount(stageEl, root) {
  const S = createStage(stageEl, { camPos: [20, 14, 40], target: [20, 0, 0] });
  const { scene, camera, controls } = S;
  const lights = addDefaultLights(scene, { sun: [-20, 40, 25], shadowSize: 60 });
  lights.dir.shadow.camera.far = 150;
  scene.fog = new THREE.Fog(0xbfe3ff, 250, 900);

  let world = 'Earth';
  let level = 1, shots = 0, hits = 0;
  let target = null; // { kind:'ground'|'hoop', d, h, mesh }
  let flight = null;
  let busy = false;

  // ── Ground ──
  const groundMat = new THREE.MeshStandardMaterial({ color: WORLDS.Earth.ground, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // distance markers every 10 m
  const markers = new THREE.Group();
  for (let x = 10; x <= 400; x += 10) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, x % 50 === 0 ? 6 : 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: x % 50 === 0 ? 0.7 : 0.35 }));
    m.position.set(x, 0.01, 0);
    markers.add(m);
  }
  scene.add(markers);

  // ── Cannon ──
  const cannon = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x2e3440, metalness: 0.7, roughness: 0.35 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), wood);
  base.position.y = -0.1;
  for (const z of [-0.95, 0.95]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.25, 24), wood);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 0, z);
    wheel.castShadow = true;
    cannon.add(wheel);
  }
  const pivot = new THREE.Group();
  const barrelGeo = new THREE.CylinderGeometry(0.32, 0.42, 3.2, 24);
  barrelGeo.rotateZ(-Math.PI / 2);
  barrelGeo.translate(1.2, 0, 0);
  const barrel = new THREE.Mesh(barrelGeo, metal);
  barrel.castShadow = true;
  pivot.add(barrel);
  cannon.add(base, pivot);
  base.castShadow = true;
  scene.add(cannon);

  // ── Ball + trail ──
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x553300 }));
  ball.castShadow = true;
  ball.visible = false;
  scene.add(ball);
  const trailGroup = new THREE.Group();
  scene.add(trailGroup);
  const dotGeo = new THREE.SphereGeometry(0.12, 8, 6);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // predicted arc (helper)
  const ARC = 120;
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.6, gapSize: 0.4 }));
  arc.frustumCulled = false;
  arc.visible = false;
  scene.add(arc);

  // ── UI ──
  const p = panel(root, 'left', `<h3>Aim and fire</h3><p>Hit the target. Each world has different gravity, so the same shot lands in a different place!</p>`);
  const worldRow = el('div');
  p.appendChild(worldRow);
  const worldBtns = Object.keys(WORLDS).map((w) => {
    const b = button(worldRow, w, () => setWorld(w), 'ghost');
    return [w, b];
  });
  const angle = slider(p, { label: 'Angle', min: 5, max: 85, value: 45, unit: '°', onInput: aimCannon });
  const speed = slider(p, { label: 'Launch speed', min: 5, max: 40, step: 0.5, value: 20, unit: ' m/s', onInput: drawArc });
  const fireBtn = button(p, '🔥 Fire!', fire);
  const helpLbl = el('label', { style: 'font-weight:400;margin-top:12px' });
  const helpBox = el('input', { type: 'checkbox' });
  helpLbl.append(helpBox, ' Show predicted path (training wheels)');
  helpBox.addEventListener('change', drawArc);
  p.appendChild(helpLbl);
  p.appendChild(el('p', { class: 'hint', html: '🧠 On flat ground, range = <b>v² × sin(2θ) ÷ g</b>. Which angle goes farthest?' }));

  const info = panel(root, 'right', '');
  const feedback = el('p');
  function drawInfo(extra = '') {
    const w = WORLDS[world];
    info.innerHTML = `<h3>Level ${level}</h3>
      <div class="stat">World <b>${world}</b></div>
      <div class="stat">Gravity <b>${w.g} m/s²</b></div>
      <div class="stat">Target <b>${target ? (target.kind === 'hoop' ? `hoop at ${target.d.toFixed(1)} m, ${target.h.toFixed(1)} m up` : `${target.d.toFixed(1)} m away`) : '-'}</b></div>
      <div class="stat">Hits / shots <b>${hits} / ${shots}</b></div>`;
    feedback.innerHTML = extra;
    info.appendChild(feedback);
  }

  function aimCannon() {
    pivot.rotation.z = THREE.MathUtils.degToRad(angle.get());
    drawArc();
  }

  function pathAt(t, v, th, g) {
    return new THREE.Vector3(v * Math.cos(th) * t, v * Math.sin(th) * t - 0.5 * g * t * t, 0);
  }

  function drawArc() {
    arc.visible = helpBox.checked;
    if (!arc.visible) return;
    const v = speed.get(), th = THREE.MathUtils.degToRad(angle.get()), g = WORLDS[world].g;
    const T = (2 * v * Math.sin(th)) / g;
    const a = arcGeo.attributes.position.array;
    for (let i = 0; i < ARC; i++) {
      const pt = pathAt((T * i) / (ARC - 1), v, th, g);
      a.set([pt.x, Math.max(pt.y, 0), 0], i * 3);
    }
    arcGeo.attributes.position.needsUpdate = true;
    arc.computeLineDistances();
  }

  // ── Targets ──
  function clearTarget() {
    if (!target) return;
    scene.remove(target.mesh);
    target.mesh.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  function newTarget() {
    clearTarget();
    const g = WORLDS[world].g;
    // Choose a shot that IS possible with the sliders, then place the target where it lands.
    let v, th, d;
    do {
      v = 10 + Math.random() * 22;
      th = THREE.MathUtils.degToRad(20 + Math.random() * 50);
      d = (v * v * Math.sin(2 * th)) / g;
    } while (d < 12 || d > 260);
    const hoop = level >= 3 && Math.random() < 0.5;
    const mesh = new THREE.Group();
    let h = 0;
    if (hoop) {
      // a hoop somewhere on the rising or falling part of that arc
      const T = (2 * v * Math.sin(th)) / g;
      const pt = pathAt(T * (0.35 + Math.random() * 0.4), v, th, g);
      d = pt.x; h = pt.y;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.18, 16, 48), new THREE.MeshStandardMaterial({ color: 0xff3d7f, emissive: 0x550022, metalness: 0.3, roughness: 0.4 }));
      ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      mesh.add(ring);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h - 1.6, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
      pole.position.y = -(h - 1.6) / 2 - 1.6;
      if (h > 1.7) mesh.add(pole);
      mesh.position.set(d, h, 0);
    } else {
      const R = 2 + d * 0.012; // far targets are a little bigger so they stay visible
      // a glowing beacon so the target is easy to spot from far away
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(R * 0.6, R * 0.6, 40, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
      );
      beacon.position.y = 20;
      mesh.add(beacon);
      const rings = [0xffffff, 0xd1495b, 0xffffff, 0xd1495b];
      rings.forEach((c, i) => {
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(R * (1 - i * 0.24), R * (1 - i * 0.24), 0.08 + i * 0.01, 40), new THREE.MeshStandardMaterial({ color: c }));
        disk.receiveShadow = true;
        mesh.add(disk);
      });
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 3), new THREE.MeshStandardMaterial({ color: 0xffd23f }));
      flag.position.y = 3.2;
      flag.rotation.z = Math.PI / 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.5, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pole.position.y = 1.75;
      mesh.add(flag, pole);
      mesh.position.set(d, 0, 0);
    }
    scene.add(mesh);
    target = { kind: hoop ? 'hoop' : 'ground', d, h, mesh, R: hoop ? 1.45 : 2 + d * 0.012 };
    frameCamera(d);
    drawInfo(hoop ? 'Fly the ball <b>through the hoop</b>!' : 'Land the ball on the <b>bullseye</b>.');
  }

  let camGoal = null;
  function frameCamera(d) {
    const span = Math.max(d, 20);
    cannon.scale.setScalar(1 + span / 60); // keep the cannon easy to see when zoomed out
    ball.scale.setScalar(1 + span / 60);
    // side view, aimed a bit left of centre so the cannon sits just right of the control panel
    camGoal = {
      target: new THREE.Vector3(span * 0.45, span * 0.05, 0),
      pos: new THREE.Vector3(span * 0.45, span * 0.6 + 5, span * 1.25 + 8),
    };
  }

  function setWorld(w) {
    world = w;
    const W = WORLDS[w];
    groundMat.color.setHex(W.ground);
    scene.background.setHex(W.sky);
    scene.fog.color.setHex(W.fog);
    worldBtns.forEach(([n, b]) => b.classList.toggle('ghost', n !== w));
    if (!busy) newTarget();
    drawArc();
  }

  // ── Firing ──
  function fire() {
    if (busy) return;
    busy = true;
    fireBtn.disabled = true;
    shots++;
    trailGroup.clear();
    const v = speed.get(), th = THREE.MathUtils.degToRad(angle.get()), g = WORLDS[world].g;
    const T = (2 * v * Math.sin(th)) / g;
    // make every flight take about 2.5–4 seconds on screen, even on the Moon
    const playback = Math.max(1, T / 3.5);
    flight = { v, th, g, T, t: 0, playback, prevX: 0, prevY: 0, passed: false, lastDot: 0, maxH: 0 };
    ball.visible = true;
    pivot.position.x = -0.3; // recoil
  }

  function endFlight(msg, success) {
    flight = null;
    setTimeout(() => {
      busy = false;
      fireBtn.disabled = false;
      if (success) { level++; newTarget(); }
    }, success ? 1300 : 300);
    if (success) { hits++; toast(root, target.kind === 'hoop' ? 'Swish! 🏀' : 'Bullseye! 🎯'); }
    drawInfo(msg);
  }

  S.onTick((dt) => {
    pivot.position.x += (0 - pivot.position.x) * Math.min(1, dt * 6);
    if (camGoal) {
      controls.target.lerp(camGoal.target, Math.min(1, dt * 2.5));
      camera.position.lerp(camGoal.pos, Math.min(1, dt * 2.5));
      if (camera.position.distanceTo(camGoal.pos) < 0.05) camGoal = null;
    }
    if (target?.kind === 'hoop') target.mesh.children[0].rotation.x += dt;
    if (!flight) return;
    const f = flight;
    f.t = Math.min(f.t + dt * f.playback, f.T);
    const pt = pathAt(f.t, f.v, f.th, f.g);
    ball.position.set(pt.x, Math.max(pt.y, 0) + 0.35, 0);
    f.maxH = Math.max(f.maxH, pt.y);
    if (f.t - f.lastDot > f.T / 40) {
      f.lastDot = f.t;
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.copy(ball.position);
      trailGroup.add(dot);
    }
    // hoop check: when the ball crosses the hoop's x position
    if (target.kind === 'hoop' && !f.passed && f.prevX < target.d && pt.x >= target.d) {
      f.passed = true;
      const k = (target.d - f.prevX) / (pt.x - f.prevX);
      const yAt = f.prevY + (pt.y - f.prevY) * k;
      if (Math.abs(yAt - target.h) < target.R) {
        return endFlight(`Through the hoop! Max height ${f.maxH.toFixed(1)} m.`, true);
      }
    }
    f.prevX = pt.x; f.prevY = pt.y;
    if (f.t >= f.T) {
      const land = pt.x;
      const off = land - target.d;
      const stats = `Landed at <b>${land.toFixed(1)} m</b>, flight time <b>${f.T.toFixed(2)} s</b>, max height <b>${f.maxH.toFixed(1)} m</b>.`;
      if (target.kind === 'ground' && Math.abs(off) <= target.R) return endFlight(stats, true);
      const hint = target.kind === 'hoop' ? 'Missed the hoop.' : off < 0 ? `Too short by ${(-off).toFixed(1)} m.` : `Too far by ${off.toFixed(1)} m.`;
      endFlight(`${hint} ${stats}`, false);
    }
  });

  aimCannon();
  setWorld('Earth');
  return () => {
    clearTarget();
    dotGeo.dispose(); dotMat.dispose();
    S.dispose();
  };
}

import { wrapLabGame } from '../lib/labAdapter.js';
export const launchLabGame = wrapLabGame('launch-lab', mount, 'Earth • Moon • Mars');
