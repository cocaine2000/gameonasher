// The game rules and physics. No graphics here, so the same code runs the game
// for local play and on the host computer in online play.
import { heightAt, ARENA_R } from './terrain.js';
import { BOTS, BEATS, MOVES, physicsOf } from './bots.js';

export const MOON_G = 1.62;   // m/s² — about 1/6 of Earth's
export const EARTH_G = 9.81;

const MOVE_TIME = { off: 0.55, def: 0.9, grab: 0.75 };   // how long each move lasts (s)
const STRIKE_AT = { off: 0.25, grab: 0.35 };               // when in the move it can connect
const STRIKE_END = { off: 0.5, grab: 0.6 };
const COOLDOWN = { off: 0.9, def: 1.1, grab: 1.2 };
const DAMAGE = { off: 12, grab: 15 };
const MAX_BOTS = 8;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class World {
  constructor({ gravity = MOON_G } = {}) {
    this.G = gravity;
    this.bots = [];
    this.events = [];
    this.eventId = 0;
    this.phase = 'countdown';
    this.phaseT = 3;
    this.round = 1;
    this.winner = null;
  }

  // late = joined during a fight: they sit out until the next round starts
  addBot({ id, name, bot, color, ai = 0 }, late = false) {
    if (this.bots.length >= MAX_BOTS) return null;
    const b = { id, name, bot, color, ai, wins: 0, kos: 0 };
    this.bots.push(b);
    if (late) {
      this.spawnOne(b, this.bots.length - 1, this.bots.length);
      b.alive = false;
      b.hp = 0;
    } else this.spawnAll();
    return b;
  }

  removeBot(id) {
    this.bots = this.bots.filter((b) => b.id !== id);
  }

  spawnAll() {
    const n = this.bots.length;
    this.bots.forEach((b, i) => this.spawnOne(b, i, n));
  }

  spawnOne(b, i, n) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const r = 12 + n;
    const P = physicsOf(b.bot);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    Object.assign(b, {
      P, x, z, y: heightAt(x, z), heading: Math.atan2(-x, -z), // face the middle
      vx: 0, vy: 0, vz: 0, hp: P.maxHp, alive: true, grounded: true,
      action: null, actionT: 0, actionP: 0, hitDone: false, cooldown: 0, stun: 0, flash: 0, speed: 0, airT: 0,
    });
  }

  event(text, b, kind = 'info') {
    this.events.push({ id: ++this.eventId, text, kind, x: b?.x ?? 0, y: (b?.y ?? 0) + 3, z: b?.z ?? 0 });
    if (this.events.length > 30) this.events.shift();
  }

  // inputs: { [botId]: { fwd, turn, jump, move } }  (jump and move are one-shot presses)
  step(dt, inputs) {
    if (this.phase === 'countdown') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) { this.phase = 'fight'; this.event('FIGHT!', null, 'big'); }
    } else if (this.phase === 'roundOver') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) {
        this.round++;
        this.spawnAll();
        this.phase = 'countdown';
        this.phaseT = 3;
        this.winner = null;
      }
    }
    const canAct = this.phase === 'fight';

    for (const b of this.bots) {
      const inp = (canAct && b.alive && inputs[b.id]) || {};
      const P = b.P;
      b.cooldown = Math.max(0, b.cooldown - dt);
      b.stun = Math.max(0, b.stun - dt);
      b.flash = Math.max(0, b.flash - dt * 3);
      const control = b.alive && b.stun <= 0;

      // ── driving ──
      const fwd = control ? clamp(inp.fwd || 0, -1, 1) : 0;
      const turn = control ? clamp(inp.turn || 0, -1, 1) : 0;
      b.heading += turn * P.turn * dt * (b.grounded ? 1 : 0.4);
      const dx = Math.sin(b.heading), dz = Math.cos(b.heading);
      if (b.grounded) {
        const push = fwd * P.accel * (fwd < 0 ? 0.6 : 1);
        b.vx += dx * push * dt;
        b.vz += dz * push * dt;
        // regolith friction (stronger sideways, so rovers don't slide like ice)
        const along = b.vx * dx + b.vz * dz;
        const sx = b.vx - along * dx, sz = b.vz - along * dz;
        const keep = Math.exp(-dt * (fwd ? 0.6 : 1.6));
        const keepSide = Math.exp(-dt * 4);
        b.vx = along * keep * dx + sx * keepSide;
        b.vz = along * keep * dz + sz * keepSide;
        // gravity pulls you downhill
        const e = 0.5;
        const gx = (heightAt(b.x + e, b.z) - heightAt(b.x - e, b.z)) / (2 * e);
        const gz = (heightAt(b.x, b.z + e) - heightAt(b.x, b.z - e)) / (2 * e);
        b.vx -= gx * this.G * dt * 0.8;
        b.vz -= gz * this.G * dt * 0.8;
        if (control && inp.jump) { b.vy = 3.6; b.grounded = false; }
      }
      const sp = Math.hypot(b.vx, b.vz);
      const cap = b.stun > 0 || !b.grounded ? 16 : P.maxSpeed;
      if (sp > cap) { b.vx *= cap / sp; b.vz *= cap / sp; }
      b.speed = (b.vx * dx + b.vz * dz);

      // ── gravity and ground ──
      b.vy -= this.G * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const R = Math.hypot(b.x, b.z);
      if (R > ARENA_R + 20) { b.x *= (ARENA_R + 20) / R; b.z *= (ARENA_R + 20) / R; }
      const ground = heightAt(b.x, b.z);
      if (b.y <= ground) {
        if (!b.grounded && b.vy < -3) this.event('', b, 'dust'); // hard landing → dust cloud
        b.y = ground;
        b.vy = b.vy < -4 ? -b.vy * 0.25 : 0;
        b.grounded = b.vy === 0;
        b.airT = 0;
      } else {
        b.grounded = b.y - ground < 0.08 && b.vy <= 0.01;
        if (!b.grounded) b.airT += dt;
      }

      // ── starting a move ──
      if (control && inp.move && !b.action && b.cooldown <= 0 && MOVES[inp.move]) {
        b.action = inp.move;
        b.actionT = 0;
        b.hitDone = false;
        b.cooldown = COOLDOWN[inp.move];
      }
      if (b.action) {
        b.actionT += dt;
        b.actionP = b.actionT / MOVE_TIME[b.action];
        if (b.actionP >= 1) { b.action = null; b.actionP = 0; }
      }
    }

    // ── rovers bumping into each other ──
    for (let i = 0; i < this.bots.length; i++) for (let j = i + 1; j < this.bots.length; j++) {
      const a = this.bots[i], c = this.bots[j];
      if (!a.alive || !c.alive) continue;
      const dx = c.x - a.x, dz = c.z - a.z;
      const d = Math.hypot(dx, dz), min = a.P.radius + c.P.radius;
      if (d < min && d > 0.001 && Math.abs(a.y - c.y) < 2) {
        const nx = dx / d, nz = dz / d, over = min - d;
        const ma = a.P.mass, mc = c.P.mass, tot = ma + mc;
        a.x -= nx * over * (mc / tot); a.z -= nz * over * (mc / tot);
        c.x += nx * over * (ma / tot); c.z += nz * over * (ma / tot);
        const rel = (c.vx - a.vx) * nx + (c.vz - a.vz) * nz;
        if (rel < 0) {
          const imp = (-1.3 * rel) / (1 / ma + 1 / mc);
          a.vx -= (imp / ma) * nx; a.vz -= (imp / ma) * nz;
          c.vx += (imp / mc) * nx; c.vz += (imp / mc) * nz;
        }
      }
    }

    // ── attacks connecting ──
    if (canAct) for (const a of this.bots) {
      if (!a.alive || !a.action || a.hitDone || a.action === 'def') continue;
      const t = a.actionT;
      if (t < STRIKE_AT[a.action] || t > STRIKE_END[a.action]) continue;
      const target = this.findTarget(a);
      if (!target) continue;
      a.hitDone = true;
      this.resolve(a, target);
    }

    // ── knocked out? ──
    for (const b of this.bots) {
      if (b.alive && b.hp <= 0) {
        b.alive = false;
        b.action = null;
        const killer = this.bots.find((x) => x.id === b.lastHitBy);
        if (killer) killer.kos++;
        this.event(`${b.name} is out!`, b, 'ko');
      }
    }
    if (this.phase === 'fight') {
      const alive = this.bots.filter((b) => b.alive);
      if (alive.length <= 1 && this.bots.length > 1) {
        this.phase = 'roundOver';
        this.phaseT = 5;
        this.winner = alive[0]?.id ?? null;
        if (alive[0]) { alive[0].wins++; this.event(`${alive[0].name} wins round ${this.round}!`, alive[0], 'big'); }
        else this.event('Draw!', null, 'big');
      }
    }
  }

  findTarget(a) {
    let best = null, bestD = Infinity;
    const hx = Math.sin(a.heading), hz = Math.cos(a.heading);
    for (const b of this.bots) {
      if (b === a || !b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const reach = a.P.radius + b.P.radius + a.P.reach;
      if (d > reach || Math.abs(b.y - a.y) > 2.5) continue;
      const facing = (dx * hx + dz * hz) / (d || 1);
      if (facing < 0.45) continue; // must be roughly in front (about ±63°)
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  // Rock–paper–scissors: Grab beats Defense, Offense beats Grab, Defense beats Offense.
  resolve(a, b) {
    const atk = a.action;
    const stance = b.action; // whatever the target is doing right now
    const nx = (b.x - a.x), nz = (b.z - a.z);
    const d = Math.hypot(nx, nz) || 1;
    const ux = nx / d, uz = nz / d;
    if (stance === atk) {
      this.event('CLASH!', b, 'clash');
      this.knock(a, -ux, -uz, 5, 0.3);
      this.knock(b, ux, uz, 5, 0.3);
      return;
    }
    if (BEATS[stance] === atk) {
      // the target's move beats the attack: the attacker gets punished
      const power = (stance === 'def' ? 7 : 10) * b.P.mult[stance];
      const words = stance === 'def' ? 'BLOCKED! Defense beats Offense' : 'COUNTER! Offense beats Grab';
      this.event(words, b, stance);
      this.hurt(a, power, b);
      this.knock(a, -ux, -uz, stance === 'def' ? 9 : 7, 0.8);
      return;
    }
    // the attack lands
    const bonus = stance && BEATS[atk] === stance ? 1.4 : 1;
    let dmg = DAMAGE[atk] * a.P.mult[atk] * bonus;
    if (stance === 'def') dmg *= 1; // grab goes right through a shield
    this.hurt(b, dmg, a);
    if (atk === 'off') {
      this.event(bonus > 1 ? 'SMASH! Offense beats Grab' : 'POW!', b, 'off');
      this.knock(b, ux, uz, 9 * a.P.mult.off, 0.6);
    } else {
      this.event(bonus > 1 ? 'GRAB beats Defense!' : 'GRABBED!', b, 'grab');
      // grab and fling: up and over to the side
      const hx = Math.sin(a.heading + 0.9), hz = Math.cos(a.heading + 0.9);
      this.knock(b, hx, hz, 7 * a.P.mult.grab, 1, 4.5);
    }
  }

  hurt(b, dmg, by) {
    b.hp = Math.max(0, b.hp - dmg);
    b.flash = 1;
    b.lastHitBy = by.id;
  }

  knock(b, ux, uz, power, stun, up = 2) {
    const k = b.P.knockTaken;
    b.vx += ux * power * k;
    b.vz += uz * power * k;
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 15) { b.vx *= 15 / sp; b.vz *= 15 / sp; }
    b.vy = Math.max(b.vy, Math.min(4.2, up * k)); // capped, or a light bot would float for 10 seconds
    b.grounded = false;
    b.stun = Math.max(b.stun, stun * b.P.stunTaken);
    b.action = null;
  }

  snapshot() {
    return {
      G: this.G, phase: this.phase, phaseT: this.phaseT, round: this.round, winner: this.winner,
      bots: this.bots.map((b) => ({
        id: b.id, name: b.name, bot: b.bot, color: b.color, ai: b.ai,
        x: r2(b.x), y: r2(b.y), z: r2(b.z), heading: r2(b.heading), vy: r2(b.vy),
        hp: Math.round(b.hp), maxHp: b.P.maxHp, alive: b.alive, action: b.action, actionP: r2(b.actionP),
        speed: r2(b.speed), stun: r2(b.stun), flash: r2(b.flash), wins: b.wins, kos: b.kos,
        cooldown: r2(b.cooldown), grounded: b.grounded, airT: r2(b.airT),
      })),
      events: this.events.slice(-8),
    };
  }
}

const r2 = (v) => Math.round(v * 100) / 100;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ───────────────── computer-controlled bots ─────────────────
// skill 1 (easy) … 3 (hard)
export function aiInput(world, me, skill = 2) {
  const inp = { fwd: 0, turn: 0, jump: false, move: null };
  if (!me.alive || world.phase !== 'fight') return inp;
  let target = null, bestD = Infinity;
  for (const b of world.bots) {
    if (b === me || !b.alive) continue;
    const d = Math.hypot(b.x - me.x, b.z - me.z);
    if (d < bestD) { bestD = d; target = b; }
  }
  if (!target) return inp;
  const want = Math.atan2(target.x - me.x, target.z - me.z);
  const diff = wrap(want - me.heading);
  inp.turn = clamp(diff * 2.5, -1, 1);
  const reach = me.P.radius + target.P.radius + me.P.reach;
  const brain = me.brain || (me.brain = { think: 0, wander: Math.random() * 6 });
  brain.think -= 1 / 60;
  if (bestD > reach * 0.85) inp.fwd = Math.abs(diff) < 1.2 ? 1 : 0.3;
  else inp.fwd = bestD < reach * 0.5 ? -0.4 : 0.2;
  // circle a little so fights aren't head-on every time
  brain.wander += 1 / 60;
  if (bestD < reach * 1.6) inp.turn += Math.sin(brain.wander) * 0.3;

  if (bestD < reach * 1.1 && Math.abs(diff) < 0.8 && brain.think <= 0 && me.cooldown <= 0) {
    brain.think = [0, 0.9, 0.5, 0.25][skill] + Math.random() * 0.3;
    const counter = { off: 'def', grab: 'off', def: 'grab' };
    const reads = [0, 0.25, 0.55, 0.85][skill]; // chance to read what the opponent is doing
    if (target.action && Math.random() < reads) inp.move = counter[target.action];
    else {
      const type = BOTS[me.bot].type;
      const r = Math.random();
      if (type !== 'bal' && r < 0.45) inp.move = type;
      else inp.move = ['off', 'def', 'grab'][Math.floor(Math.random() * 3)];
    }
  }
  if (Math.random() < 0.002 * skill) inp.jump = true;
  return inp;
}
