// Moon Rover Rumble — rover battles in 1/6 gravity.
// Modes: practice vs robots, 2 players on one keyboard, or online over home Wi-Fi.
import * as THREE from 'three';
import { createStage, addStars } from '../../lib/stage.js';
import { el, toast } from '../../lib/ui.js';
import { heightAt, normalAt, ARENA_R, WORLD_SIZE } from './terrain.js';
import { BOTS, MOVES, TYPES, buildRover, poseRover } from './bots.js';
import { World, aiInput, MOON_G, EARTH_G } from './sim.js';
import { wrapLabGame } from '../../lib/labAdapter.js';
import CSS from './rover.css?inline';

const COLORS = ['#ff4d6d', '#4dabff', '#ffd23f', '#7bf1a8', '#c77dff', '#ff9f1c', '#2ec4b6', '#f15bb5'];
const AI_NAMES = ['Sparky', 'Bolt', 'Gizmo', 'Rusty', 'Nova', 'Pixel', 'Tank'];
const STEP = 1 / 60;

const SCHEMES = {
  solo: {
    fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    jump: ['Space'], off: ['KeyQ', 'Digit1', 'KeyJ'], def: ['KeyE', 'Digit2', 'KeyK'], grab: ['KeyR', 'Digit3', 'KeyL'],
    help: 'Drive: <b>W A S D</b> or arrows · Jump: <b>Space</b><br>👊 Offense <b>Q</b> · 🛡️ Defense <b>E</b> · 🦀 Grab <b>R</b>',
  },
  p1: {
    fwd: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    jump: ['KeyF'], off: ['KeyQ'], def: ['KeyE'], grab: ['KeyR'],
    help: '<b>P1</b> drive <b>WASD</b> · jump <b>F</b> · 👊<b>Q</b> 🛡️<b>E</b> 🦀<b>R</b>',
  },
  p2: {
    fwd: ['KeyI'], back: ['KeyK'], left: ['KeyJ'], right: ['KeyL'],
    jump: ['KeyH'], off: ['KeyU'], def: ['KeyO'], grab: ['KeyP'],
    help: '<b>P2</b> drive <b>IJKL</b> · jump <b>H</b> · 👊<b>U</b> 🛡️<b>O</b> 🦀<b>P</b>',
  },
};

export function mount(stageEl, root) {
  const style = el('style', {}, CSS);
  document.head.appendChild(style);

  const S = createStage(stageEl, { background: 0x000000, controls: false, shiftForPanel: false, envIntensity: 0.12, camPos: [0, 6, 14] });
  const { scene, camera } = S;
  camera.far = 3000;
  camera.updateProjectionMatrix();

  // ───────────────────── the Moon ─────────────────────
  addStars(scene, 4000, 1500);
  scene.add(new THREE.AmbientLight(0x8090b0, 0.35));
  scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x333333, 0.25));
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.6);
  const sunOffset = new THREE.Vector3(45, 30, 20); // low sun = long dramatic shadows
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const terrain = buildTerrain();
  scene.add(terrain);
  scene.add(buildRocks());
  scene.add(buildBeacons());
  const earth = buildEarth();
  scene.add(earth);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
  sunDisc.position.copy(sunOffset).normalize().multiplyScalar(1400);
  scene.add(sunDisc);

  const dust = makeDust(scene);

  // ───────────────────── state ─────────────────────
  let mode = 'solo';            // solo | duo | online
  let role = 'lobby';           // lobby | local | host | client
  let world = null;
  let gravity = MOON_G;
  let aiCount = 2, aiSkill = 2;
  const picks = { p1: 'ranger', p2: 'mantis' };
  let playerName = localStorage.getItem('rover-name') || 'Player';
  const locals = [];            // [{ id, scheme }]
  let view = null;              // latest snapshot being shown
  const vis = new Map();        // id -> { model, botKey, x,y,z,h, label, nx... }
  let seenEvent = 0;
  let acc = 0, sendT = 0;

  // network
  let net = null, myId = null, roomCode = null, lanUrls = [];
  let lobbyPlayers = [];        // host: [{ id, name, bot, color }]
  const remoteInputs = {};

  // ───────────────────── keyboard ─────────────────────
  const down = new Set();
  const pressed = { off: new Set(), def: new Set(), grab: new Set(), jump: new Set() }; // one-shot presses by key
  const onKeyDown = (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    if (role === 'lobby') return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (!e.repeat) for (const k of Object.keys(pressed)) pressed[k].add(e.code);
    down.add(e.code);
  };
  const onKeyUp = (e) => down.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => down.clear());

  function readInput(schemeName, consume = true) {
    const s = SCHEMES[schemeName];
    const any = (keys) => keys.some((k) => down.has(k));
    const tapped = (kind) => {
      const hit = s[kind].some((k) => pressed[kind].has(k));
      if (hit && consume) s[kind].forEach((k) => pressed[kind].delete(k));
      return hit;
    };
    const inp = {
      fwd: (any(s.fwd) ? 1 : 0) - (any(s.back) ? 1 : 0),
      turn: (any(s.left) ? 1 : 0) - (any(s.right) ? 1 : 0),
      jump: tapped('jump'),
      move: null,
    };
    for (const m of ['off', 'def', 'grab']) if (tapped(m)) inp.move = m;
    return inp;
  }

  // ───────────────────── UI: lobby ─────────────────────
  const lobby = el('div', { class: 'rv-lobby' });
  const hud = el('div', { class: 'rv-hud' });
  const labels = el('div', { class: 'rv-labels' });
  root.append(labels, hud, lobby);

  function botCard(key, owner, color) {
    const b = BOTS[key];
    const bars = ['range', 'weight', 'height', 'balance', 'speed']
      .map((s) => `<div class="rv-bar"><span>${s}</span><i><b style="width:${b[s] * 10}%;background:${color}"></b></i></div>`).join('');
    const typeIcon = b.type === 'bal' ? '⚖️' : MOVES[b.type].icon;
    return el('button', {
      class: `rv-card ${picks[owner] === key ? 'on' : ''}`,
      style: `--pc:${color}`,
      onClick: () => { picks[owner] = key; drawLobby(); showPreview(); },
    }, el('div', { class: 'rv-card-top', html: `<b>${b.name}</b><span class="rv-type">${typeIcon} ${TYPES[b.type].name}</span>` }),
    el('div', { class: 'rv-blurb' }, b.blurb), el('div', { html: bars }));
  }

  function picker(owner, title, color) {
    return el('div', { class: 'rv-picker' }, el('h4', {}, title), el('div', { class: 'rv-cards' }, Object.keys(BOTS).map((k) => botCard(k, owner, color))));
  }

  function option(label, values, current, set) {
    return el('div', { class: 'rv-opt' }, el('span', {}, label),
      el('div', { class: 'rv-seg' }, values.map(([v, text]) => el('button', { class: v === current ? 'on' : '', onClick: () => { set(v); drawLobby(); } }, text))));
  }

  const rules = `<div class="rv-rules">
      <div><b style="color:${MOVES.grab.color}">🦀 Grab</b> beats <b style="color:${MOVES.def.color}">🛡️ Defense</b></div>
      <div><b style="color:${MOVES.off.color}">👊 Offense</b> beats <b style="color:${MOVES.grab.color}">🦀 Grab</b></div>
      <div><b style="color:${MOVES.def.color}">🛡️ Defense</b> beats <b style="color:${MOVES.off.color}">👊 Offense</b></div>
      <div class="hint">Every bot can do all three. A bot's type makes that move 50% stronger. ⚖️ Balanced bots are a bit stronger at all three.</div>
    </div>`;

  function drawLobby() {
    lobby.replaceChildren();
    lobby.hidden = role !== 'lobby';
    if (role !== 'lobby') return;
    const card = el('div', { class: 'rv-panel' });
    lobby.appendChild(card);
    card.append(
      el('h2', {}, '🌙 Moon Rover Rumble'),
      el('p', { class: 'rv-sub', html: 'Battle rovers on the Moon, where gravity is only <b>1/6 of Earth’s</b>. Jumps float, hits send rovers flying, and dust falls in perfect arcs because there’s no air.' }),
      el('div', { class: 'rv-modes' }, [['solo', '🤖 Practice vs robots'], ['duo', '👥 2 players, 1 keyboard'], ['online', '🌐 Online (Room Code)']].map(([m, t]) =>
        el('button', { class: m === mode ? 'on' : '', onClick: () => { if (net && m !== 'online') leaveNet(); mode = m; drawLobby(); showPreview(); } }, t))),
    );

    if (mode === 'online' && net && roomCode && !isHost()) {
      // joined someone else's game: wait for them
      card.append(el('div', { class: 'rv-wait', html: `Joined game <b>${roomCode}</b> with <b>${BOTS[picks.p1].name}</b>. Waiting for the host to press Start…` }), clientList());
      card.appendChild(el('button', { class: 'btn ghost', onClick: () => { leaveNet(); drawLobby(); } }, 'Leave'));
      card.insertAdjacentHTML('beforeend', rules);
      return;
    }

    card.appendChild(picker('p1', mode === 'duo' ? 'Player 1 — pick your bot' : 'Pick your bot', COLORS[0]));
    if (mode === 'duo') card.appendChild(picker('p2', 'Player 2 — pick your bot', COLORS[1]));

    const settings = el('div', { class: 'rv-settings' });
    card.appendChild(settings);
    const robotsMin = mode === 'solo' ? 1 : 0;
    if (aiCount < robotsMin) aiCount = robotsMin;
    settings.append(
      option('Robot opponents', [0, 1, 2, 3, 4, 5].filter((n) => n >= robotsMin).map((n) => [n, String(n)]), aiCount, (v) => (aiCount = v)),
      option('Robot skill', [[1, 'Easy'], [2, 'Normal'], [3, 'Hard']], aiSkill, (v) => (aiSkill = v)),
      option('Gravity', [[MOON_G, '🌙 Moon 1.62'], [EARTH_G, '🌍 Earth 9.81']], gravity, (v) => (gravity = v)),
    );

    if (mode === 'online') {
      const nameIn = el('input', { value: playerName, maxlength: 14, placeholder: 'Your name', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false' });
      nameIn.addEventListener('input', () => { playerName = nameIn.value.trim() || 'Player'; localStorage.setItem('rover-name', playerName); });
      const codeIn = el('input', { placeholder: 'Code', maxlength: 4, autocorrect: 'off', autocapitalize: 'characters', spellcheck: 'false', style: 'width:80px;text-transform:uppercase' });
      const box = el('div', { class: 'rv-online' }, el('label', {}, 'Your name '), nameIn);
      if (isHost()) {
        const shareUrl = lanUrls[0] ? `${lanUrls[0]}/#/game/moon-rover-rumble` : `${location.origin}/#/game/moon-rover-rumble`;
        box.append(el('div', { class: 'rv-code', html: `Game code: <b>${roomCode}</b>` }),
          el('p', { class: 'hint', html: `Friends open <b>${shareUrl}</b>, choose Online, type the 4-letter code and press Join! (Or open a second browser tab here to test.)` }),
          hostList(),
          el('button', { class: 'btn', onClick: startHosted }, `▶ Start battle`),
          el('button', { class: 'btn ghost', onClick: () => { leaveNet(); drawLobby(); } }, 'Cancel'));
      } else {
        box.append(
          el('div', { class: 'rv-row' },
            el('button', { class: 'btn', onClick: () => hostGame() }, '🏠 Host a game'),
            el('span', { class: 'hint' }, ' or join one: '), codeIn,
            el('button', { class: 'btn', onClick: () => joinGame(codeIn.value) }, 'Join')),
          el('p', { class: 'hint' }, 'The host’s computer runs the battle, so keep the host’s game window open and visible.'),
          netStatus,
        );
      }
      card.appendChild(box);
    } else {
      card.appendChild(el('button', { class: 'btn rv-go', onClick: startLocal }, '▶ Start battle'));
    }
    card.insertAdjacentHTML('beforeend', rules);
  }
  const netStatus = el('p', { class: 'rv-status' });

  function hostList() {
    return el('div', { class: 'rv-plist' }, lobbyPlayers.map((p) =>
      el('div', { html: `<i style="background:${p.color}"></i>${esc(p.name)} <span class="hint">${BOTS[p.bot].name}${p.id === myId ? ' (you)' : ''}</span>` })));
  }
  let clientPlayers = [];
  function clientList() {
    return el('div', { class: 'rv-plist' }, clientPlayers.map((p) =>
      el('div', { html: `<i style="background:${p.color}"></i>${esc(p.name)} <span class="hint">${BOTS[p.bot]?.name || ''}${p.id === myId ? ' (you)' : ''}</span>` })));
  }

  // ───────────────────── 3D preview in the lobby ─────────────────────
  const preview = new THREE.Group();
  scene.add(preview);
  function showPreview() {
    clearGroup(preview);
    const keys = mode === 'duo' ? [picks.p1, picks.p2] : [picks.p1];
    keys.forEach((k, i) => {
      const m = buildRover(k, COLORS[i]);
      const x = keys.length > 1 ? (i ? 2.6 : -2.6) : 0;
      m.position.set(x, heightAt(x, 0), 0);
      m.rotation.y = 0.5;
      m.userData.previewBot = { action: null, actionP: 0, speed: 0, x, flash: 0 };
      preview.add(m);
    });
  }

  // ───────────────────── starting games ─────────────────────
  function startLocal() {
    world = new World({ gravity });
    locals.length = 0;
    if (mode === 'duo') {
      world.addBot({ id: 'p1', name: 'Player 1', bot: picks.p1, color: COLORS[0] });
      world.addBot({ id: 'p2', name: 'Player 2', bot: picks.p2, color: COLORS[1] });
      locals.push({ id: 'p1', scheme: 'p1' }, { id: 'p2', scheme: 'p2' });
    } else {
      world.addBot({ id: 'p1', name: 'You', bot: picks.p1, color: COLORS[0] });
      locals.push({ id: 'p1', scheme: 'solo' });
    }
    addRobots(world.bots.length);
    role = 'local';
    enterGame();
  }

  function addRobots(start) {
    const keys = Object.keys(BOTS);
    for (let i = 0; i < aiCount; i++) {
      world.addBot({ id: `ai${i}`, name: `🤖 ${AI_NAMES[i % AI_NAMES.length]}`, bot: keys[Math.floor(Math.random() * keys.length)], color: COLORS[(start + i) % COLORS.length], ai: aiSkill });
    }
  }

  function enterGame() {
    clearGroup(preview);
    seenEvent = 0;
    for (const k of Object.keys(pressed)) pressed[k].clear();
    drawLobby();
    drawHud(true);
  }

  function backToLobby() {
    if (role === 'host') broadcast({ t: 'end' });
    world = null;
    view = null;
    role = 'lobby';
    for (const [id] of vis) dropVis(id);
    hud.replaceChildren();
    drawLobby();
    showPreview();
  }

  // ───────────────────── online ─────────────────────
  const isHost = () => !!(net && net.host);
  function openNet(onOpen) {
    const envWs = import.meta.env.VITE_WS_URL;
    const relayUrl = envWs
      ? envWs.replace(/\/ws-lunar\/?$/, '/game-relay').replace(/\/$/, '') + (envWs.includes('/ws-lunar') || envWs.endsWith('/game-relay') ? '' : '/game-relay')
      : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/game-relay`;
    const ws = new WebSocket(relayUrl);
    net = { ws, host: false, send: (o) => ws.readyState === 1 && ws.send(JSON.stringify(o)) };
    netStatus.textContent = 'Connecting…';
    ws.onopen = onOpen;
    ws.onmessage = (e) => onNet(JSON.parse(e.data));
    ws.onclose = () => {
      if (!net || net.ws !== ws) return;
      net = null;
      netStatus.textContent = 'Disconnected.';
      if (role === 'client' || role === 'host') backToLobby();
      else drawLobby();
    };
    ws.onerror = () => (netStatus.textContent = 'Could not reach the multiplayer relay server.');
  }
  function leaveNet() {
    const n = net;
    net = null; roomCode = null; lobbyPlayers = []; clientPlayers = [];
    n?.ws.close();
  }
  const broadcast = (data) => net?.send({ t: 'broadcast', data });

  function hostGame() {
    leaveNet();
    openNet(() => { net.host = true; net.send({ t: 'host' }); });
  }
  function joinGame(code) {
    if (!code.trim()) { netStatus.textContent = 'Type the 4-letter code from the host’s screen.'; return; }
    leaveNet();
    openNet(() => net.send({ t: 'join', code, name: playerName, bot: picks.p1 }));
  }

  function broadcastLobby() {
    broadcast({ t: 'lobby', players: lobbyPlayers });
    drawLobby();
  }

  function onNet(m) {
    switch (m.t) {
      case 'hello': myId = m.id; lanUrls = m.urls || []; break;
      case 'hosted':
        roomCode = m.code;
        lobbyPlayers = [{ id: myId, name: playerName, bot: picks.p1, color: COLORS[0] }];
        drawLobby();
        break;
      case 'join': { // (host) someone joined
        if (lobbyPlayers.length >= 8) { net.send({ t: 'kick', id: m.id }); break; }
        const used = new Set(lobbyPlayers.map((p) => p.color));
        const p = { id: m.id, name: String(m.name || 'Player').slice(0, 14), bot: BOTS[m.bot] ? m.bot : 'ranger', color: COLORS.find((c) => !used.has(c)) || COLORS[0] };
        lobbyPlayers.push(p);
        if (world) { world.addBot(p, true); broadcast({ t: 'start' }); toast(root, `${p.name} joined!`, 1200); }
        broadcastLobby();
        break;
      }
      case 'leave': // (host)
        lobbyPlayers = lobbyPlayers.filter((p) => p.id !== m.id);
        delete remoteInputs[m.id];
        if (world) world.removeBot(m.id);
        broadcastLobby();
        break;
      case 'input': { // (host) a remote player's controls
        const prev = remoteInputs[m.id] || {};
        remoteInputs[m.id] = { ...m.input, jump: m.input.jump || prev.jump, move: m.input.move || prev.move };
        break;
      }
      case 'joined': roomCode = m.code; drawLobby(); break;
      case 'lobby': clientPlayers = m.players; if (role === 'lobby') drawLobby(); break;
      case 'start':
        if (role !== 'client') { role = 'client'; locals.length = 0; locals.push({ id: myId, scheme: 'solo' }); enterGame(); }
        break;
      case 'end': if (role === 'client') backToLobby(); break;
      case 'snap': if (role === 'client') view = m.s; break;
      case 'hostLeft': toast(root, 'The host left the game', 1800); leaveNet(); backToLobby(); break;
      case 'kicked': toast(root, 'That game is full', 1800); leaveNet(); drawLobby(); break;
      case 'error': netStatus.textContent = m.msg; leaveNet(); break;
    }
  }

  function startHosted() {
    lobbyPlayers[0].bot = picks.p1;
    lobbyPlayers[0].name = playerName;
    world = new World({ gravity });
    for (const p of lobbyPlayers) world.addBot(p);
    addRobots(lobbyPlayers.length);
    locals.length = 0;
    locals.push({ id: myId, scheme: 'solo' });
    role = 'host';
    broadcast({ t: 'start' });
    enterGame();
  }

  // ───────────────────── HUD ─────────────────────
  let hudTop, hudScore, hudMoves;
  function drawHud(full) {
    if (full) {
      hudTop = el('div', { class: 'rv-top' });
      hudScore = el('div', { class: 'rv-score panel' });
      hudMoves = el('div', { class: 'rv-moves' });
      const help = el('div', { class: 'rv-help panel', html: locals.map((l) => SCHEMES[l.scheme].help).join('<br>') + `<div class="rv-mini">🦀 &gt; 🛡️ &gt; 👊 &gt; 🦀</div>` });
      const leave = el('button', { class: 'btn ghost rv-leave', onClick: () => { if (role === 'client') { leaveNet(); } backToLobby(); } }, role === 'client' ? 'Leave game' : '⟵ Lobby');
      hud.replaceChildren(hudTop, hudScore, hudMoves, help, leave);
    }
  }

  function updateHud() {
    if (!view || !hudTop) return;
    const v = view;
    let top = '';
    if (v.phase === 'countdown') top = `<div class="rv-count">${Math.ceil(v.phaseT)}</div><div>Round ${v.round}</div>`;
    else if (v.phase === 'roundOver') {
      const w = v.bots.find((b) => b.id === v.winner);
      top = `<div class="rv-win" style="color:${w?.color || '#fff'}">${w ? esc(w.name) + ' wins!' : 'Draw!'}</div><div>Next round in ${Math.ceil(v.phaseT)}</div>`;
    } else top = `<div>Round ${v.round} · ${v.bots.filter((b) => b.alive).length} rovers left · gravity ${v.G} m/s²</div>`;
    setHtml(hudTop, top);
    const rows = [...v.bots].sort((a, b) => b.wins - a.wins || b.kos - a.kos)
      .map((b) => `<div class="rv-srow ${b.alive ? '' : 'out'}"><i style="background:${b.color}"></i><span>${esc(b.name)}</span><b>${b.wins}🏆 ${b.kos}💥</b></div>`).join('');
    setHtml(hudScore, `<h3>Scoreboard</h3>${rows}`);
    const mine = locals.map((l) => v.bots.find((b) => b.id === l.id)).filter(Boolean);
    setHtml(hudMoves, mine.map((b) => `<div class="rv-mrow" style="--pc:${b.color}">${['off', 'def', 'grab'].map((m) =>
      `<span class="${b.action === m ? 'act' : ''} ${b.cooldown > 0 && b.action !== m ? 'cool' : ''}">${MOVES[m].icon}</span>`).join('')}
      <em>${esc(b.name)} · ${BOTS[b.bot].name}${b.airT > 0.4 ? ` · airtime ${b.airT.toFixed(1)}s` : ''}</em></div>`).join(''));
  }

  // ───────────────────── drawing bots ─────────────────────
  const tmpN = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qTilt = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const proj = new THREE.Vector3();

  function dropVis(id) {
    const v = vis.get(id);
    if (!v) return;
    scene.remove(v.model);
    v.model.traverse((o) => { o.geometry?.dispose(); });
    v.label.remove();
    vis.delete(id);
  }

  function syncBots(dt) {
    const ids = new Set(view.bots.map((b) => b.id));
    for (const id of [...vis.keys()]) if (!ids.has(id)) dropVis(id);
    const smooth = role === 'client' ? 1 - Math.exp(-dt * 14) : 1;
    for (const b of view.bots) {
      let v = vis.get(b.id);
      if (!v || v.botKey !== b.bot) {
        if (v) dropVis(b.id);
        const model = buildRover(b.bot, b.color);
        scene.add(model);
        const label = el('div', { class: 'rv-label' });
        labels.appendChild(label);
        v = { model, botKey: b.bot, x: b.x, y: b.y, z: b.z, h: b.heading, label, tilt: new THREE.Quaternion(), wasGround: true, lastHp: '' };
        vis.set(b.id, v);
      }
      v.x += (b.x - v.x) * smooth; v.y += (b.y - v.y) * smooth; v.z += (b.z - v.z) * smooth;
      v.h += wrapA(b.heading - v.h) * smooth;
      const m = v.model;
      if (v.alive && !b.alive) dust.puff(v.x, v.y + 0.5, v.z, 60, 4); // knocked out: big dust burst
      v.alive = b.alive;
      m.visible = b.alive;
      m.position.set(v.x, v.y, v.z);
      // lean with the ground when driving; level out in the air
      const ground = heightAt(v.x, v.z);
      if (v.y - ground < 0.3) normalAt(v.x, v.z, tmpN); else tmpN.copy(up);
      qTilt.setFromUnitVectors(up, tmpN);
      v.tilt.slerp(qTilt, 1 - Math.exp(-dt * 8));
      qYaw.setFromAxisAngle(up, v.h);
      m.quaternion.copy(v.tilt).multiply(qYaw);
      poseRover(m, b, dt);
      // dust from wheels on the ground
      if (b.alive && b.grounded && Math.abs(b.speed) > 2 && Math.random() < Math.abs(b.speed) * dt * 3) {
        dust.puff(v.x - Math.sin(v.h) * 1.2, ground + 0.2, v.z - Math.cos(v.h) * 1.2, 2, 1.2, -Math.sin(v.h) * 0.5, -Math.cos(v.h) * 0.5);
      }
      // name + health bar above the rover
      proj.set(v.x, v.y + 3.2, v.z).project(camera);
      const onScreen = proj.z < 1 && m.visible;
      v.label.style.display = onScreen ? '' : 'none';
      if (onScreen) {
        v.label.style.transform = `translate(${((proj.x + 1) / 2) * root.clientWidth}px, ${((1 - proj.y) / 2) * root.clientHeight}px) translate(-50%, -100%)`;
        const hpKey = `${b.hp}/${b.maxHp}/${b.stun > 0}`;
        if (hpKey !== v.lastHp) {
          v.lastHp = hpKey;
          v.label.innerHTML = `<span style="color:${b.color}">${esc(b.name)}</span>${b.stun > 0 ? ' 💫' : ''}<i><b style="width:${(100 * b.hp) / b.maxHp}%;background:${b.hp / b.maxHp < 0.3 ? '#ff4d4d' : b.color}"></b></i>`;
        }
      }
    }
  }

  // floating words like "BLOCKED!" over the action
  const floaters = [];
  function showEvents() {
    for (const e of view.events) {
      if (e.id <= seenEvent) continue;
      seenEvent = e.id;
      if (e.kind === 'dust') { dust.puff(e.x, e.y - 3, e.z, 30, 3); continue; }
      if (e.kind === 'big') { toast(root, e.text, 1500); continue; }
      const color = MOVES[e.kind]?.color || (e.kind === 'ko' ? '#ff4d6d' : e.kind === 'clash' ? '#ffffff' : '#ffd23f');
      const div = el('div', { class: 'rv-float', style: `color:${color}` }, e.text);
      labels.appendChild(div);
      floaters.push({ div, x: e.x, y: e.y, z: e.z, t: 0 });
      dust.puff(e.x, e.y - 2.5, e.z, 18, 2.5);
    }
  }
  function moveFloaters(dt) {
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.t += dt;
      proj.set(f.x, f.y + f.t * 1.5, f.z).project(camera);
      f.div.style.transform = `translate(${((proj.x + 1) / 2) * root.clientWidth}px, ${((1 - proj.y) / 2) * root.clientHeight}px) translate(-50%, -50%) scale(${1 + Math.min(f.t, 0.15) * 2})`;
      f.div.style.opacity = String(Math.max(0, 1 - Math.max(0, f.t - 0.9) * 2.5));
      if (f.t > 1.4) { f.div.remove(); floaters.splice(i, 1); }
    }
  }

  // ───────────────────── camera ─────────────────────
  const camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3(), look = new THREE.Vector3(0, 0, 0);
  function updateCamera(dt, t) {
    const focus = new THREE.Vector3();
    if (role === 'lobby') {
      const a = t * 0.25;
      focus.set(0, heightAt(0, 0) + 1, 0);
      camGoal.set(Math.sin(a) * 8.5, focus.y + 2.6, Math.cos(a) * 8.5);
      // aim a little to the right of the rover so it shows beside the menu, not behind it
      lookGoal.set(focus.x + Math.cos(a) * 3.5, focus.y, focus.z - Math.sin(a) * 3.5);
    } else if (view) {
      const mine = locals.map((l) => view.bots.find((b) => b.id === l.id && b.alive)).filter(Boolean);
      if (mine.length === 1) {
        const v = vis.get(mine[0].id);
        const dx = Math.sin(v.h), dz = Math.cos(v.h);
        focus.set(v.x, v.y, v.z);
        camGoal.set(v.x - dx * 10, v.y + 4.8, v.z - dz * 10);
        camGoal.y = Math.max(camGoal.y, heightAt(camGoal.x, camGoal.z) + 2);
        lookGoal.set(v.x + dx * 4, v.y + 1.2, v.z + dz * 4);
      } else {
        const group = (mine.length ? mine : view.bots.filter((b) => b.alive)).map((b) => vis.get(b.id)).filter(Boolean);
        if (!group.length) group.push({ x: 0, y: 0, z: 0 });
        group.forEach((v) => focus.add(new THREE.Vector3(v.x, v.y, v.z)));
        focus.divideScalar(group.length);
        let spread = 6;
        group.forEach((v) => (spread = Math.max(spread, Math.hypot(v.x - focus.x, v.z - focus.z))));
        camGoal.set(focus.x, focus.y + 6 + spread * 0.9, focus.z + 10 + spread * 1.2);
        lookGoal.copy(focus);
      }
    }
    const k = 1 - Math.exp(-dt * 4);
    camera.position.lerp(camGoal, k);
    look.lerp(lookGoal, k);
    camera.lookAt(look);
    sun.position.copy(look).add(sunOffset);
    sun.target.position.copy(look);
    earth.rotation.y += dt * 0.01;
  }

  // ───────────────────── main loop ─────────────────────
  S.onTick((dt, t) => {
    if (role === 'local' || role === 'host') {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const inputs = {};
        for (const l of locals) inputs[l.id] = readInput(l.scheme);
        for (const [id, inp] of Object.entries(remoteInputs)) inputs[id] = inp;
        for (const b of world.bots) if (b.ai) inputs[b.id] = aiInput(world, b, b.ai);
        world.step(STEP, inputs);
        for (const inp of Object.values(remoteInputs)) { inp.jump = false; inp.move = null; }
      }
      view = world.snapshot();
      if (role === 'host') {
        sendT += dt;
        if (sendT > 0.05) { sendT = 0; broadcast({ t: 'snap', s: view }); }
      }
    } else if (role === 'client') {
      sendT += dt;
      if (sendT > 0.05 && net) {
        sendT = 0;
        net.send({ t: 'input', input: readInput('solo') });
      }
    }

    if (role === 'lobby') {
      preview.children.forEach((m) => poseRover(m, m.userData.previewBot, dt));
    } else if (view) {
      syncBots(dt);
      showEvents();
      updateHud();
    }
    moveFloaters(dt);
    dust.update(dt, view?.G ?? gravity);
    updateCamera(dt, t);
  });

  drawLobby();
  showPreview();

  return () => {
    leaveNet();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    style.remove();
    S.dispose();
  };
}

// ───────────────────── helpers ─────────────────────
function setHtml(node, html) { if (node._html !== html) { node.innerHTML = html; node._html = html; } }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function wrapA(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function clearGroup(g) {
  for (const c of [...g.children]) { g.remove(c); c.traverse((o) => o.geometry?.dispose()); }
}

function buildTerrain() {
  const seg = 240;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const shade = 0.36 + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.02 + (Math.random() - 0.5) * 0.05 + h * 0.012;
    colors.set([shade, shade * 0.98, shade * 0.96], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // fine grainy "regolith" texture
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + Math.random() * 70;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 60; i++) { // tiny pits
    g.fillStyle = `rgba(80,80,80,${0.1 + Math.random() * 0.2})`;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 1, metalness: 0 }));
  mesh.receiveShadow = true;
  return mesh;
}

function buildRocks() {
  let s = 99;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const count = 420;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8a8782, roughness: 0.95, flatShading: true }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 6 + rnd() * 85;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const big = r > ARENA_R + 2 ? 1 + rnd() * 3 : 0.12 + rnd() * 0.4;
    q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3));
    m.compose(new THREE.Vector3(x, heightAt(x, z) - big * 0.25, z), q, new THREE.Vector3(big, big * 0.6, big * 0.9));
    rocks.setMatrixAt(i, m);
  }
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  return rocks;
}

function buildBeacons() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.7, roughness: 0.3 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xff7a3d });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * ARENA_R, z = Math.sin(a) * ARENA_R;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), poleMat);
    pole.position.set(x, heightAt(x, z) + 1.2, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), lightMat);
    bulb.position.set(x, heightAt(x, z) + 2.5, z);
    pole.castShadow = true;
    g.add(pole, bulb);
  }
  return g;
}

function buildEarth() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1d4fa8';
  g.fillRect(0, 0, 512, 256);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { // continents
    g.fillStyle = ['#3f7d3a', '#6b8f3e', '#a68b55'][i % 3];
    g.beginPath();
    const cx = rnd() * 512, cy = 50 + rnd() * 156;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, r = 12 + rnd() * 30;
      g.lineTo(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r);
    }
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.75)'; // clouds and ice caps
  for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 10 + rnd() * 30, 3 + rnd() * 6, 0, 0, 7); g.fill(); }
  g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const earth = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0x0a1630 }));
  earth.position.set(-420, 260, -900);
  earth.rotation.z = 0.4;
  return earth;
}

// Dust: on the Moon there's no air, so every grain flies in a perfect arc and drops straight back down.
function makeDust(scene) {
  const N = 1500;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbdb8ad, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
  return {
    puff(x, y, z, n, speed, bx = 0, bz = 0) {
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % N;
        pos.set([x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8], i * 3);
        const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
        vel.set([Math.cos(a) * s + bx, 0.5 + Math.random() * speed, Math.sin(a) * s + bz], i * 3);
        life[i] = 6;
      }
    },
    update(dt, G) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        vel[i * 3 + 1] -= G * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < heightAt(pos[i * 3], pos[i * 3 + 2]) || life[i] <= 0) { life[i] = 0; pos[i * 3 + 1] = -999; }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export const moonRoverRumbleGame = wrapLabGame('moon-rover-rumble', mount, 'Moon Arena & 4-Letter Rooms');
