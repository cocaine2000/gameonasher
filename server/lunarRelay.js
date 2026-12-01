import { WebSocketServer } from 'ws';
import { createGameRelayWss } from './gameRelay.js';
import { createUniversalHubWss } from './universalHub.js';

export function createLunarWss() {
  const wss = new WebSocketServer({ noServer: true });
  const players = new Map();

  function broadcast(payload, excludeId = null) {
    const raw = JSON.stringify(payload);
    for (const [id, entry] of players.entries()) {
      if (id === excludeId) continue;
      if (entry.ws.readyState === 1) {
        entry.ws.send(raw);
      }
    }
  }

  wss.on('connection', (ws) => {
    let clientId = null;
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (buf) => {
      let msg;
      try {
        msg = JSON.parse(buf.toString());
      } catch {
        return;
      }

      if (msg.type === 'join') {
        clientId = String(msg.id || '').slice(0, 36);
        if (!clientId) return;
        const safeProfile = {
          id: clientId,
          pilotName: String(msg.profile?.pilotName || 'Pilot').slice(0, 18),
          botName: String(msg.profile?.botName || 'Rover').slice(0, 22),
          combatType: ['offence', 'defence', 'grab', 'balance'].includes(msg.profile?.combatType)
            ? msg.profile.combatType
            : 'balance',
          color: String(msg.profile?.color || '#38bdf8').slice(0, 12),
          stats: {
            range: Math.min(10, Math.max(1, Number(msg.profile?.stats?.range) || 6)),
            weight: Math.min(10, Math.max(1, Number(msg.profile?.stats?.weight) || 6)),
            height: Math.min(10, Math.max(1, Number(msg.profile?.stats?.height) || 6)),
            balance: Math.min(10, Math.max(1, Number(msg.profile?.stats?.balance) || 6)),
          },
        };
        players.set(clientId, {
          ws,
          profile: safeProfile,
          state: msg.state || null,
          lastSeen: Date.now(),
        });

        const roster = [];
        for (const [otherId, entry] of players.entries()) {
          if (otherId !== clientId) {
            roster.push({ id: otherId, profile: entry.profile, state: entry.state });
          }
        }
        ws.send(JSON.stringify({ type: 'roster', players: roster }));
        broadcast({ type: 'playerJoined', id: clientId, profile: safeProfile, state: msg.state }, clientId);
      } else if (msg.type === 'state' && clientId && players.has(clientId)) {
        const entry = players.get(clientId);
        entry.state = msg.state;
        entry.lastSeen = Date.now();
        broadcast({ type: 'playerState', id: clientId, state: msg.state }, clientId);
      } else if (msg.type === 'updateProfile' && clientId && players.has(clientId)) {
        const entry = players.get(clientId);
        entry.profile = {
          ...entry.profile,
          pilotName: String(msg.profile?.pilotName || entry.profile.pilotName).slice(0, 18),
          botName: String(msg.profile?.botName || entry.profile.botName).slice(0, 22),
          combatType: ['offence', 'defence', 'grab', 'balance'].includes(msg.profile?.combatType)
            ? msg.profile.combatType
            : entry.profile.combatType,
          color: String(msg.profile?.color || entry.profile.color).slice(0, 12),
          stats: {
            range: Math.min(10, Math.max(1, Number(msg.profile?.stats?.range) || 6)),
            weight: Math.min(10, Math.max(1, Number(msg.profile?.stats?.weight) || 6)),
            height: Math.min(10, Math.max(1, Number(msg.profile?.stats?.height) || 6)),
            balance: Math.min(10, Math.max(1, Number(msg.profile?.stats?.balance) || 6)),
          },
        };
        broadcast({ type: 'profileUpdated', id: clientId, profile: entry.profile }, clientId);
      } else if (msg.type === 'combatHit' && clientId) {
        broadcast(
          {
            type: 'combatHit',
            attackerId: clientId,
            targetId: msg.targetId,
            move: msg.move,
            attackerType: msg.attackerType,
            attackerStats: msg.attackerStats,
            dirX: Number(msg.dirX) || 0,
            dirZ: Number(msg.dirZ) || 0,
          },
          clientId
        );
      } else if (msg.type === 'koEvent' && clientId) {
        broadcast({
          type: 'koEvent',
          scorerName: String(msg.scorerName || '').slice(0, 18),
          victimName: String(msg.victimName || '').slice(0, 18),
          reason: String(msg.reason || '').slice(0, 40),
        });
      }
    });

    ws.on('close', () => {
      if (clientId && players.has(clientId)) {
        players.delete(clientId);
        broadcast({ type: 'playerLeft', id: clientId });
      }
    });
  });

  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 25000);

  wss.on('close', () => clearInterval(interval));

  return {
    wss,
    getOnlineCount: () => players.size,
  };
}

/**
 * Attaches ALL 3 multiplayer WebSocket routers onto one HTTP server:
 * - `/ws-hub`     -> Universal 100-Game Multiplayer Hub (all new multiplayer games)
 * - `/ws-lunar`   -> Lunar Bot Wars 3D dedicated relay
 * - `/game-relay` -> Moon Rover Rumble 4-letter room relay
 */
export function attachLunarRelay(httpServer, { destroyUnknown = false } = {}) {
  if (!httpServer) return null;
  const hub = createUniversalHubWss();
  const lunar = createLunarWss();
  const roomRelay = createGameRelayWss();

  httpServer.on('upgrade', (req, socket, head) => {
    const url = req.url || '';
    if (url.startsWith('/ws-hub')) {
      hub.wss.handleUpgrade(req, socket, head, (ws) => {
        hub.wss.emit('connection', ws, req);
      });
    } else if (url.startsWith('/ws-lunar')) {
      lunar.wss.handleUpgrade(req, socket, head, (ws) => {
        lunar.wss.emit('connection', ws, req);
      });
    } else if (url.startsWith('/game-relay')) {
      roomRelay.wss.handleUpgrade(req, socket, head, (ws) => {
        roomRelay.wss.emit('connection', ws, req);
      });
    } else if (destroyUnknown) {
      socket.destroy();
    }
  });

  return {
    getOnlineCount: () => lunar.getOnlineCount(),
    getRoomCount: () => roomRelay.getRoomCount(),
    getHubStats: () => hub.getStats(),
  };
}
