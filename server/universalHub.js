import { WebSocketServer } from 'ws';

const MAX_PAYLOAD_BYTES = 16 * 1024;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

function sanitizeId(raw, fallback = 'default') {
  const s = String(raw || '').trim().slice(0, 48);
  return SAFE_ID_RE.test(s) ? s : fallback;
}

/**
 * Universal Multi-Game, Multi-Room WebSocket Hub (`/ws-hub`).
 * Scales to 100+ multiplayer 3D games with zero server code changes per new game:
 * - Namespaced by `gameId` + `roomId`
 * - Auto-sharded public matchmaking (`autoShard: true`, splits at `maxPlayers`)
 * - Private 4-letter room codes (`createPrivate: true`)
 * - Automatic room `hostId` election & failover on disconnect
 * - Cached last-known peer state for instant late-joiner hydration
 */
export function createUniversalHubWss() {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  // roomKey ("gameId::roomId") -> { gameId, roomId, maxPlayers, isPrivate, hostId, peers: Map<clientId, Peer> }
  const rooms = new Map();
  let seq = 1;

  const send = (ws, obj) => {
    if (ws && ws.readyState === 1) {
      ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
    }
  };

  function broadcastRoom(room, payload, excludeId = null) {
    const raw = JSON.stringify(payload);
    for (const [pid, peer] of room.peers.entries()) {
      if (pid === excludeId) continue;
      if (peer.ws.readyState === 1) {
        peer.ws.send(raw);
      }
    }
  }

  function generateRoomCode(gameId) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do {
      code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (rooms.has(`${gameId}::${code}`));
    return code;
  }

  function resolveAutoShardRoom(gameId, baseRoom, maxPlayers) {
    for (let shard = 1; shard <= 200; shard++) {
      const candidateId = shard === 1 ? baseRoom : `${baseRoom}-${shard}`;
      const key = `${gameId}::${candidateId}`;
      const existing = rooms.get(key);
      if (!existing) {
        const created = {
          key,
          gameId,
          roomId: candidateId,
          maxPlayers,
          isPrivate: false,
          hostId: null,
          peers: new Map(),
        };
        rooms.set(key, created);
        return created;
      }
      if (!existing.isPrivate && existing.peers.size < existing.maxPlayers) {
        return existing;
      }
    }
    const fallbackKey = `${gameId}::${baseRoom}-overflow`;
    if (!rooms.has(fallbackKey)) {
      rooms.set(fallbackKey, {
        key: fallbackKey,
        gameId,
        roomId: `${baseRoom}-overflow`,
        maxPlayers: 64,
        isPrivate: false,
        hostId: null,
        peers: new Map(),
      });
    }
    return rooms.get(fallbackKey);
  }

  function leaveCurrentRoom(ws) {
    const roomKey = ws.roomKey;
    if (!roomKey) return;
    ws.roomKey = null;

    const room = rooms.get(roomKey);
    if (!room) return;

    room.peers.delete(ws.clientId);

    if (room.peers.size === 0) {
      rooms.delete(roomKey);
      return;
    }

    // Automatic host migration if the room host left
    if (room.hostId === ws.clientId) {
      room.hostId = room.peers.keys().next().value;
      broadcastRoom(room, { t: 'hostChanged', hostId: room.hostId });
    }

    broadcastRoom(room, { t: 'peerLeft', id: ws.clientId, hostId: room.hostId });
  }

  wss.on('connection', (ws) => {
    ws.clientId = `p${Date.now().toString(36)}${(seq++).toString(36)}`;
    ws.isAlive = true;
    ws.roomKey = null;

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

      switch (msg.t) {
        case 'join': {
          leaveCurrentRoom(ws);
          const gameId = sanitizeId(msg.gameId, 'lobby');
          const maxPlayers = Math.min(32, Math.max(2, Number(msg.maxPlayers) || 16));
          let room;

          if (msg.createPrivate) {
            const code = generateRoomCode(gameId);
            const key = `${gameId}::${code}`;
            room = {
              key,
              gameId,
              roomId: code,
              maxPlayers,
              isPrivate: true,
              hostId: ws.clientId,
              peers: new Map(),
            };
            rooms.set(key, room);
          } else if (msg.privateCode) {
            const code = sanitizeId(String(msg.privateCode).toUpperCase(), '');
            const key = `${gameId}::${code}`;
            room = rooms.get(key);
            if (!room) {
              send(ws, { t: 'error', code: 'ROOM_NOT_FOUND', message: `Room ${code} not found.` });
              return;
            }
            if (room.peers.size >= room.maxPlayers) {
              send(ws, { t: 'error', code: 'ROOM_FULL', message: `Room ${code} is full.` });
              return;
            }
          } else {
            const requestedRoom = sanitizeId(msg.roomId, 'global');
            room = resolveAutoShardRoom(gameId, requestedRoom, maxPlayers);
          }

          if (!room.hostId) room.hostId = ws.clientId;

          const peerEntry = {
            id: ws.clientId,
            ws,
            profile: msg.profile && typeof msg.profile === 'object' ? msg.profile : {},
            state: msg.state && typeof msg.state === 'object' ? msg.state : null,
            joinedAt: Date.now(),
          };

          const existingPeers = [];
          for (const [oid, other] of room.peers.entries()) {
            existingPeers.push({
              id: oid,
              profile: other.profile,
              state: other.state,
            });
          }

          room.peers.set(ws.clientId, peerEntry);
          ws.roomKey = room.key;

          send(ws, {
            t: 'welcome',
            clientId: ws.clientId,
            gameId: room.gameId,
            roomId: room.roomId,
            hostId: room.hostId,
            peers: existingPeers,
          });

          broadcastRoom(
            room,
            {
              t: 'peerJoined',
              id: ws.clientId,
              hostId: room.hostId,
              profile: peerEntry.profile,
              state: peerEntry.state,
            },
            ws.clientId
          );
          break;
        }

        case 'state': {
          const room = rooms.get(ws.roomKey);
          if (!room) return;
          const peer = room.peers.get(ws.clientId);
          if (!peer || !msg.state || typeof msg.state !== 'object') return;
          peer.state = msg.state;
          broadcastRoom(room, { t: 'peerState', id: ws.clientId, state: msg.state }, ws.clientId);
          break;
        }

        case 'profile': {
          const room = rooms.get(ws.roomKey);
          if (!room) return;
          const peer = room.peers.get(ws.clientId);
          if (!peer || !msg.profile || typeof msg.profile !== 'object') return;
          peer.profile = msg.profile;
          broadcastRoom(room, { t: 'peerProfile', id: ws.clientId, profile: msg.profile }, ws.clientId);
          break;
        }

        case 'event': {
          const room = rooms.get(ws.roomKey);
          if (!room) return;
          const packet = {
            t: 'event',
            fromId: ws.clientId,
            kind: String(msg.kind || 'event').slice(0, 40),
            payload: msg.payload ?? null,
          };
          if (msg.targetId) {
            const target = room.peers.get(String(msg.targetId));
            if (target) send(target.ws, packet);
          } else {
            broadcastRoom(room, packet, msg.echoSelf ? null : ws.clientId);
          }
          break;
        }

        case 'leave': {
          leaveCurrentRoom(ws);
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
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

  function getStats() {
    const byGame = {};
    let totalPlayers = 0;
    for (const room of rooms.values()) {
      const count = room.peers.size;
      totalPlayers += count;
      byGame[room.gameId] = (byGame[room.gameId] || 0) + count;
    }
    return {
      hubRooms: rooms.size,
      hubPlayers: totalPlayers,
      gamesActive: byGame,
    };
  }

  return {
    wss,
    getStats,
  };
}
