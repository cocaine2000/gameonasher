import { defineConfig } from 'vite';
import { attachLunarRelay } from './server/lunarRelay.js';

export default defineConfig({
  server: {
    host: true,
    port: 5174,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/cannon-es')) return 'vendor-physics';
        },
      },
    },
  },
  plugins: [
    {
      name: 'lunar-bot-wars-ws-relay',
      configureServer(server) {
        attachLunarRelay(server.httpServer);
      },
      configurePreviewServer(server) {
        attachLunarRelay(server.httpServer);
      },
    },
  ],
});
