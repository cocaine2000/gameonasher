import http from 'node:http';
import { attachLunarRelay } from './lunarRelay.js';

const PORT = Number(process.env.PORT) || 8080;

let relay = null;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const pathname = (req.url || '/').split('?')[0];

  if (pathname === '/' || pathname === '/health') {
    const hubStats = relay ? relay.getHubStats() : {};
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'gameonasher-multiplayer-hub',
        onlinePilots: relay ? relay.getOnlineCount() : 0,
        activeRooms: relay ? relay.getRoomCount() : 0,
        ...hubStats,
      })
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

relay = attachLunarRelay(server, { destroyUnknown: true });

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 GameOnAsher 100-Game Multiplayer Hub (/ws-hub, /ws-lunar, /game-relay) listening on 0.0.0.0:${PORT}`);
});
