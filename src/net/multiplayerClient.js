/**
 * Universal Client SDK for 100+ Multiplayer 3D Games (`createMultiplayerRoom`).
 *
 * Connects to `/ws-hub` on Railway (`VITE_WS_URL`) or local Vite server, AND
 * includes an automatic `BroadcastChannel` local multi-tab fallback if offline!
 */
export function resolveWsEndpoint(path = '/ws-hub') {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    try {
      const u = new URL(configured);
      u.pathname = path;
      u.search = '';
      return u.toString();
    } catch {
      return configured.replace(/\/(ws-lunar|game-relay|ws-hub)\/?$/, '') + path;
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}

export function createMultiplayerRoom({
  gameId,
  roomId = 'global',
  maxPlayers = 16,
  initialProfile = {},
  initialState = null,
  onStatusChange,
  onPeersChange,
  onPeerState,
  onEvent,
  onError,
}) {
  const peers = new Map(); // peerId -> { id, profile, state }
  let clientId = `local-${Math.random().toString(36).slice(2, 9)}`;
  let hostId = clientId;
  let activeRoomId = roomId;
  let profile = { ...initialProfile };
  let latestState = initialState;
  let status = 'connecting'; // 'connecting' | 'online' | 'local-tabs' | 'offline'
  let ws = null;
  let bc = null;
  let reconnectTimer = null;
  let bcHeartbeat = null;
  let disposed = false;

  function setStatus(next) {
    if (status !== next) {
      status = next;
      onStatusChange?.({ status, clientId, roomId: activeRoomId, hostId, peerCount: peers.size });
    }
  }

  function notifyPeersChanged() {
    onStatusChange?.({ status, clientId, roomId: activeRoomId, hostId, peerCount: peers.size });
    onPeersChange?.(Array.from(peers.values()));
  }

  // Local Multi-Tab Fallback via BroadcastChannel when WS is unreachable
  function enableBroadcastFallback() {
    if (disposed || bc || typeof BroadcastChannel === 'undefined') {
      if (!bc) setStatus('offline');
      return;
    }
    bc = new BroadcastChannel(`gameonasher_${gameId}_${activeRoomId}`);
    setStatus('local-tabs');

    bc.onmessage = (ev) => {
      const m = ev.data;
      if (!m || m.id === clientId) return;
      if (m.t === 'hello' || m.t === 'state') {
        const isNew = !peers.has(m.id);
        const existing = peers.get(m.id) || { id: m.id, profile: m.profile || {}, state: null };
        if (m.profile) existing.profile = m.profile;
        if (m.state) existing.state = m.state;
        existing.lastSeen = Date.now();
        peers.set(m.id, existing);
        if (isNew) {
          bc.postMessage({ t: 'hello', id: clientId, profile, state: latestState });
          notifyPeersChanged();
        }
        if (m.state) onPeerState?.(m.id, m.state, existing.profile);
      } else if (m.t === 'event') {
        if (!m.targetId || m.targetId === clientId) {
          onEvent?.(m.kind, m.payload, m.id);
        }
      } else if (m.t === 'bye') {
        if (peers.delete(m.id)) notifyPeersChanged();
      }
    };

    bc.postMessage({ t: 'hello', id: clientId, profile, state: latestState });
    bcHeartbeat = setInterval(() => {
      const now = Date.now();
      let removed = false;
      for (const [pid, p] of peers.entries()) {
        if (p.lastSeen && now - p.lastSeen > 8000) {
          peers.delete(pid);
          removed = true;
        }
      }
      if (removed) notifyPeersChanged();
      bc?.postMessage({ t: 'hello', id: clientId, profile, state: latestState });
    }, 3000);
  }

  function disableBroadcastFallback() {
    clearInterval(bcHeartbeat);
    bcHeartbeat = null;
    if (bc) {
      bc.postMessage({ t: 'bye', id: clientId });
      bc.close();
      bc = null;
    }
  }

  function connectWs(joinOpts = {}) {
    if (disposed) return;
    clearTimeout(reconnectTimer);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }

    try {
      ws = new WebSocket(resolveWsEndpoint('/ws-hub'));
    } catch {
      enableBroadcastFallback();
      return;
    }

    const currentWs = ws;

    currentWs.addEventListener('open', () => {
      if (disposed || ws !== currentWs) return;
      disableBroadcastFallback();
      peers.clear();
      currentWs.send(
        JSON.stringify({
          t: 'join',
          gameId,
          roomId: joinOpts.roomId || activeRoomId,
          createPrivate: Boolean(joinOpts.createPrivate),
          privateCode: joinOpts.privateCode || null,
          maxPlayers,
          profile,
          state: latestState,
        })
      );
    });

    currentWs.addEventListener('message', (ev) => {
      if (disposed || ws !== currentWs) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      switch (msg.t) {
        case 'welcome': {
          clientId = msg.clientId;
          activeRoomId = msg.roomId;
          hostId = msg.hostId;
          peers.clear();
          for (const p of msg.peers || []) {
            peers.set(p.id, { id: p.id, profile: p.profile || {}, state: p.state || null });
          }
          setStatus('online');
          notifyPeersChanged();
          break;
        }
        case 'peerJoined': {
          hostId = msg.hostId || hostId;
          peers.set(msg.id, { id: msg.id, profile: msg.profile || {}, state: msg.state || null });
          notifyPeersChanged();
          break;
        }
        case 'peerState': {
          const p = peers.get(msg.id);
          if (p) {
            p.state = msg.state;
            onPeerState?.(msg.id, msg.state, p.profile);
          }
          break;
        }
        case 'peerProfile': {
          const p = peers.get(msg.id);
          if (p) {
            p.profile = msg.profile;
            notifyPeersChanged();
          }
          break;
        }
        case 'peerLeft': {
          hostId = msg.hostId || hostId;
          peers.delete(msg.id);
          notifyPeersChanged();
          break;
        }
        case 'hostChanged': {
          hostId = msg.hostId;
          notifyPeersChanged();
          break;
        }
        case 'event': {
          onEvent?.(msg.kind, msg.payload, msg.fromId);
          break;
        }
        case 'error': {
          onError?.(msg);
          break;
        }
      }
    });

    currentWs.addEventListener('close', () => {
      if (disposed || ws !== currentWs) return;
      ws = null;
      peers.clear();
      enableBroadcastFallback();
      notifyPeersChanged();
      reconnectTimer = setTimeout(() => connectWs(), 6000);
    });

    currentWs.addEventListener('error', () => {
      // Handled by close listener
    });
  }

  connectWs();

  return {
    getClientId: () => clientId,
    getRoomId: () => activeRoomId,
    isHost: () => clientId === hostId,
    getStatus: () => status,
    getPeers: () => Array.from(peers.values()),

    sendState(nextState) {
      latestState = nextState;
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ t: 'state', state: nextState }));
      } else if (bc) {
        bc.postMessage({ t: 'state', id: clientId, profile, state: nextState });
      }
    },

    updateProfile(nextProfile) {
      profile = { ...profile, ...nextProfile };
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ t: 'profile', profile }));
      } else if (bc) {
        bc.postMessage({ t: 'hello', id: clientId, profile, state: latestState });
      }
    },

    sendEvent(kind, payload = null, targetId = null) {
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ t: 'event', kind, payload, targetId }));
      } else if (bc) {
        bc.postMessage({ t: 'event', id: clientId, kind, payload, targetId });
      }
    },

    createPrivateRoom() {
      connectWs({ createPrivate: true });
    },

    joinPrivateRoom(code) {
      connectWs({ privateCode: String(code || '').trim().toUpperCase() });
    },

    joinGlobalRoom() {
      activeRoomId = 'global';
      connectWs({ roomId: 'global' });
    },

    dispose() {
      disposed = true;
      clearTimeout(reconnectTimer);
      disableBroadcastFallback();
      if (ws) {
        try {
          ws.send(JSON.stringify({ t: 'leave' }));
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
      peers.clear();
    },
  };
}
