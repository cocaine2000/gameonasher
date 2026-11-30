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

  if (req.url === '/' || req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'asherfun-multiplayer-ws',
        onlinePilots: relay ? relay.getOnlineCount() : 0,
      })
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

relay = attachLunarRelay(server);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🌕 Asher.fun Multiplayer WebSocket Relay listening on 0.0.0.0:${PORT}`);
});
