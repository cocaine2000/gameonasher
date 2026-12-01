import { WebSocketServer } from 'ws';
import os from 'node:os';

function getLanUrls(port) {
  if (!port) return [];
  const urls = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) {
        urls.push(`http://${a.address}:${port}`);
      }
    }
  }
  return urls;
}

export function createGameRelayWss() {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map(); // code -> { host, clients: Map<id, ws> }
  let nextId = 1;

  const send = (ws, obj) => {
    if (ws && ws.readyState === 1) {
      ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
    }
  };

  const newCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let c;
    do {
      c = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (rooms.has(c));
    return c;
  };

  wss.on('connection', (ws, req) => {
    ws.id = `n${nextId++}`;
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const port = req?.socket?.localPort;
    send(ws, { t: 'hello', id: ws.id, urls: getLanUrls(port) });

    ws.on('message', (raw) => {
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        return;
      }
      const room = rooms.get(ws.room);
      switch (m.t) {
        case 'host': {
          const code = newCode();
          rooms.set(code, { host: ws, clients: new Map() });
          ws.room = code;
          ws.isHost = true;
          send(ws, { t: 'hosted', code });
          break;
        }
        case 'join': {
          const code = String(m.code || '').trim().toUpperCase();
          const r = rooms.get(code);
          if (!r) {
            send(ws, { t: 'error', msg: `No game found with code ${code || '(blank)'}` });
            return;
          }
          r.clients.set(ws.id, ws);
          ws.room = code;
          send(ws, { t: 'joined', code });
          send(r.host, { t: 'join', id: ws.id, name: m.name, bot: m.bot });
          break;
        }
        case 'input':
          if (room && !ws.isHost) {
            send(room.host, { t: 'input', id: ws.id, input: m.input });
          }
          break;
        case 'broadcast':
          if (room && ws.isHost) {
            const data = JSON.stringify(m.data);
            for (const c of room.clients.values()) send(c, data);
          }
          break;
        case 'kick':
          if (room && ws.isHost) {
            send(room.clients.get(m.id), { t: 'kicked' });
            room.clients.delete(m.id);
          }
          break;
      }
    });

    ws.on('close', () => {
      const room = rooms.get(ws.room);
      if (!room) return;
      if (ws.isHost) {
        for (const c of room.clients.values()) send(c, { t: 'hostLeft' });
        rooms.delete(ws.room);
      } else {
        room.clients.delete(ws.id);
        send(room.host, { t: 'leave', id: ws.id });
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
    getRoomCount: () => rooms.size,
  };
}
