// Bot designs. Stats are 1–10. Change them or add new bots here.
import * as THREE from 'three';

export const MOVES = {
  off: { name: 'Offense', icon: '👊', color: '#ff5d5d' },
  def: { name: 'Defense', icon: '🛡️', color: '#4dabff' },
  grab: { name: 'Grab', icon: '🦀', color: '#ffd23f' },
};
// who beats whom: key beats value
export const BEATS = { grab: 'def', off: 'grab', def: 'off' };

export const TYPES = {
  off: { name: 'Offense', mult: { off: 1.5, def: 0.85, grab: 0.85 } },
  def: { name: 'Defense', mult: { off: 0.85, def: 1.5, grab: 0.85 } },
  grab: { name: 'Grab', mult: { off: 0.85, def: 0.85, grab: 1.5 } },
  bal: { name: 'Balanced', mult: { off: 1.15, def: 1.15, grab: 1.15 } },
};

export const BOTS = {
  ranger: { name: 'Ranger', type: 'bal', range: 5, weight: 5, height: 5, balance: 6, speed: 6, blurb: 'Good at everything, great at nothing.' },
  rammer: { name: 'Rammer', type: 'off', range: 3, weight: 8, height: 3, balance: 7, speed: 5, blurb: 'A heavy battering ram on wheels.' },
  comet: { name: 'Comet', type: 'off', range: 5, weight: 2, height: 4, balance: 4, speed: 9, blurb: 'Super fast, hits hard, flies far when hit.' },
  bulwark: { name: 'Bulwark', type: 'def', range: 3, weight: 9, height: 4, balance: 9, speed: 3, blurb: 'Slow tank with a giant shield.' },
  mantis: { name: 'Mantis', type: 'grab', range: 9, weight: 3, height: 8, balance: 3, speed: 6, blurb: 'Tall, long arms, easy to tip over.' },
  crab: { name: 'Crab', type: 'grab', range: 6, weight: 6, height: 3, balance: 6, speed: 5, blurb: 'Low, sturdy and grabby.' },
};

// Turn 1–10 stats into real physics numbers (metres, kilograms, m/s).
export function physicsOf(key) {
  const b = BOTS[key];
  return {
    reach: 1.2 + b.range * 0.32 + b.height * 0.05,
    mass: 150 + b.weight * 60,
    radius: 1.15 + b.weight * 0.04,
    accel: 5 + b.speed * 0.9 - b.weight * 0.3,
    maxSpeed: 4.5 + b.speed * 0.75,
    turn: 1.9 + b.speed * 0.12 - b.weight * 0.06,
    maxHp: 80 + b.weight * 4 + b.balance * 2,
    // how far you fly when hit: heavy, balanced, low bots barely move
    knockTaken: (0.8 + b.height * 0.06) / ((150 + b.weight * 60) / 450) / (0.6 + b.balance * 0.08),
    stunTaken: 1 - b.balance * 0.05,
    mult: TYPES[b.type].mult,
  };
}

// ───────────────────────── 3D model ─────────────────────────
export function buildRover(key, color) {
  const b = BOTS[key];
  const P = physicsOf(key);
  const g = new THREE.Group();
  const tilt = new THREE.Group(); // tilts with the ground
  g.add(tilt);

  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.85, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.3, roughness: 0.7 });
  const foil = new THREE.MeshStandardMaterial({ color: 0xd8a640, metalness: 1, roughness: 0.25 });
  const glow = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 });
  const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  const W = 1.3 + b.weight * 0.07, L = 1.8 + b.weight * 0.08, H = 0.45 + b.weight * 0.025;
  const wheelR = 0.34 + b.weight * 0.012;
  const bodyY = wheelR + 0.25;

  const chassis = shadow(new THREE.Mesh(new THREE.BoxGeometry(W, H, L), paint));
  chassis.position.y = bodyY + H / 2;
  tilt.add(chassis);
  const deck = shadow(new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.08, L * 0.8), foil));
  deck.position.y = bodyY + H + 0.04;
  tilt.add(deck);
  // solar panel wings
  for (const s of [-1, 1]) {
    const panelM = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, L * 0.6), new THREE.MeshStandardMaterial({ color: 0x1b3a8a, metalness: 0.6, roughness: 0.2, emissive: 0x0a1a44 })));
    panelM.position.set(s * (W / 2 + 0.32), bodyY + H, -0.1);
    panelM.rotation.z = s * 0.15;
    tilt.add(panelM);
  }

  // wheels (6 like real rovers)
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) for (const zf of [-0.4, 0, 0.4]) {
    const w = shadow(new THREE.Mesh(wheelGeo, dark));
    w.position.set(s * (W / 2 + 0.12), wheelR, zf * L);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.4, wheelR * 0.4, 0.3, 10).rotateZ(Math.PI / 2), metal);
    w.add(hub);
    tilt.add(w);
    wheels.push(w);
  }

  // mast and head: taller bots have taller masts
  const mastH = 0.3 + b.height * 0.2;
  const mast = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, mastH, 10), metal));
  mast.position.set(0, bodyY + H + mastH / 2, -L * 0.2);
  tilt.add(mast);
  const head = new THREE.Group();
  head.position.set(0, bodyY + H + mastH, -L * 0.2);
  const skull = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.38, 0.45), paint));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.05), glow);
  visor.position.set(0, 0.03, 0.24);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6), metal);
  ant.position.set(0.25, 0.45, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06), glow);
  tip.position.set(0.25, 0.75, 0);
  head.add(skull, visor, ant, tip);
  tilt.add(head);

  // weapon arm: length shows its range
  const arm = new THREE.Group();
  arm.position.set(0, bodyY + H * 0.6, L / 2);
  tilt.add(arm);
  const reachLen = Math.max(0.4, P.reach - 0.9);
  const rod = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), metal));
  rod.scale.z = 0.3;
  arm.add(rod);
  const tool = new THREE.Group();
  tool.position.z = 0.3;
  arm.add(tool);
  const parts = { rod, tool, reachLen };

  if (b.type === 'off' || b.type === 'bal') {
    const fist = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.35), paint));
    tool.add(fist);
    for (let i = 0; i < 4; i++) {
      const spike = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 8).rotateX(Math.PI / 2), metal));
      spike.position.set((i % 2 ? 0.12 : -0.12), (i < 2 ? 0.12 : -0.12), 0.28);
      tool.add(spike);
    }
    if (b.type === 'off') tool.scale.setScalar(1.35);
  }
  if (b.type === 'grab' || b.type === 'bal') {
    const claws = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.x = s * 0.12;
      const c1 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.55).translate(0, 0, 0.27), metal));
      const c2 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.25).translate(0, 0, 0.12), paint));
      c2.position.z = 0.52;
      c2.rotation.y = -s * 0.9;
      c1.add(c2);
      pivot.add(c1);
      pivot.userData.side = s;
      claws.push(pivot);
      if (b.type === 'bal') pivot.position.y = -0.3; // balanced bot keeps its claw below the fist
      tool.add(pivot);
    }
    parts.claws = claws;
  }
  // shield
  if (b.type === 'def' || b.type === 'bal') {
    const sz = b.type === 'def' ? 1.6 : 0.9;
    const shieldPivot = new THREE.Group();
    shieldPivot.position.set(0, bodyY + H, L / 2 + 0.15);
    const shield = shadow(new THREE.Mesh(
      new THREE.BoxGeometry(sz * 1.2, sz * 0.8, 0.08).translate(0, sz * 0.4, 0),
      new THREE.MeshStandardMaterial({ color: 0x9fd3ff, metalness: 0.5, roughness: 0.15, transparent: true, opacity: 0.8, emissive: 0x1d4f80 }),
    ));
    shieldPivot.add(shield);
    shieldPivot.rotation.x = 1.3; // folded down flat in front
    tilt.add(shieldPivot);
    parts.shield = shieldPivot;
    parts.shieldMat = shield.material;
  }

  g.userData = { tilt, wheels, head, arm, parts, paint, wheelR };
  return g;
}

// animate a rover model from its game state (action kind + progress)
export function poseRover(model, bot, dt) {
  const { wheels, parts, arm, head, paint } = model.userData;
  const spin = (bot.speed || 0) * dt / model.userData.wheelR;
  for (const w of wheels) w.rotation.x += spin;
  const a = bot.action, p = bot.actionP ?? 0;
  let ext = 0, clawOpen = 0.2, shieldUp = 0;
  if (a === 'off') ext = p < 0.25 ? -0.2 : p < 0.5 ? 1 : 1 - (p - 0.5) * 2;
  if (a === 'grab') { ext = p < 0.6 ? Math.min(1, p * 2.5) : 1 - (p - 0.6) * 2.5; clawOpen = p < 0.35 ? 0.9 : 0; }
  if (a === 'def') shieldUp = 1;
  const len = 0.3 + Math.max(0, ext) * parts.reachLen;
  parts.rod.scale.z += (len - parts.rod.scale.z) * Math.min(1, dt * 25);
  parts.tool.position.z = parts.rod.scale.z;
  if (parts.claws) for (const c of parts.claws) c.rotation.y += (c.userData.side * clawOpen - c.rotation.y) * Math.min(1, dt * 20);
  if (parts.shield) parts.shield.rotation.x += ((shieldUp ? 0 : 1.3) - parts.shield.rotation.x) * Math.min(1, dt * 15);
  arm.rotation.x = a === 'grab' && p > 0.4 ? -0.6 * Math.sin((p - 0.4) * Math.PI * 1.6) : 0;
  head.rotation.y = Math.sin(performance.now() / 900 + bot.x) * 0.3;
  paint.emissive.setHex(bot.flash > 0 ? 0xffffff : 0x000000);
  paint.emissiveIntensity = bot.flash > 0 ? bot.flash * 2 : 0;
}
