# 🧊 gameonasher.com — 3D STEM Games & 100-Game Multiplayer Platform

An interactive 3D STEM games, multiplayer arenas, physics sandboxes, and brain-puzzles platform built with **Three.js**, **Cannon-es**, **Universal WebSockets (`ws`)**, **Web Audio synthesizer**, and **Vite**.

- **Live Website:** `https://gameonasher.com` (Cloudflare Pages CDN — $0 egress)
- **Multiplayer Hub:** `wss://ws.gameonasher.com` (Railway — `/ws-hub`, `/ws-lunar`, `/game-relay`)

---

## 🏗️ 100-Game Scalable Multiplayer Architecture

1. **Zero-Server-Change Multiplayer Hub (`server/universalHub.js` + `src/net/multiplayerClient.js`):**
   - Any new 3D game gets instant real-time multiplayer simply by calling `createMultiplayerRoom({ gameId: 'my-new-game' })`.
   - Supports **auto-sharded public worlds** (splits automatically at `maxPlayers`), **private 4-letter friend room codes**, **automatic host migration**, and **local `BroadcastChannel` multi-tab fallback** if offline.
2. **Zero-Registry-Edit Drop-In Discovery (`src/games/*.meta.js`):**
   - `src/games/registry.js` uses `import.meta.glob('./*.meta.js', { eager: true })` to auto-discover new games, while `load: () => import('./myNewGame.js')` keeps every game in its own `2–15 KB` lazy-loaded chunk.
3. **100+ Card Hub Optimization & Leak-Free WebGL:**
   - Instant `<search>` bar + `🌐 Multiplayer` filter pill.
   - `content-visibility: auto` on below-the-fold cards (`idx >= 6`) and `IntersectionObserver` pausing off-screen WebGL loops.
   - Deep GPU texture + material + geometry disposal on every game switch.

---

## ➕ Adding a New Multiplayer 3D Game (2 Files, Zero Server Edits!)

1. Create `src/games/myGame.js` using `createStage` (`src/utils/threeHelpers.js`) and `createMultiplayerRoom` (`src/net/multiplayerClient.js`).
2. Create `src/games/myGame.meta.js` (see `src/games/submarineExplorer.meta.js` as a template).
3. Run `git add . && git commit -m "Add myGame" && git push` — live on `https://gameonasher.com` in ~45 seconds!
