# 🧊 asher.fun — Local 3D STEM Games & Multiplayer Playground

An interactive, local **neal.fun**-inspired 3D STEM games, multiplayer rover arena, physics sandboxes, and brain-puzzles portal built with **Three.js**, **Cannon-es**, **WebSockets (`ws`)**, **Web Audio synthesizer**, and **Vite**.

## 🚀 How to Run Locally (and Over Home Wi-Fi!)

### Option 1: Double-Click Launcher (Windows)
Double-click **`start-asherfun.bat`** in this folder. It configures Node.js, starts the local + LAN multiplayer server (`--host`), and opens the site in your browser.

### Option 2: Terminal Command
```powershell
$env:Path = "C:\Users\srika\AppData\Local\Programs\nodejs\node-v22.14.0-win-x64;" + $env:Path
npm run dev
```

---

## 🎮 Included 3D Games & STEM Sandboxes (7 Playable Games)

1. **🌕 Lunar Bot Wars 3D (`src/games/lunarBotWars.js`)** — *1/6g Moon Gravity, Chassis Engineering & Multiplayer Combat*
   - **Open Moon Terrain ($g = 1.625\,\text{m/s}^2 \approx \frac{1}{6}g_{\text{Earth}}$):** Sculpted lunar craters, regolith hills, repair pads, and Earth rising over the horizon.
   - **Personal Rover Ownership & Custom Stats:** Each player names their Pilot & Bot, picks hull paint, and tunes **Range**, **Weight**, **Height**, and **Balance** (within a 26-point engineering budget).
   - **Combat Triangle & Balance Type:**
     - **🧲 Grab beats 🛡️ Defence** (rips shields & hurls defenders sky-high in 1/6g)
     - **🔥 Offence beats 🧲 Grab** (slices & interrupts grapple lunges)
     - **🛡️ Defence beats 🔥 Offence** (reflects attacks with a counter-shockwave)
     - **⚖️ Balance Type:** Equal parts Offence ($1/3$), Defence ($1/3$), and Grab ($1/3$) — zero type weaknesses and high gyroscopic stability.
   - **3 Play Modes:**
     - **Lv 1 — 🌐 Live Moon Arena (LAN / Multi-Tab):** Real-time WebSocket multiplayer (`/ws-lunar` in `vite.config.js`). Open multiple tabs or connect from other laptops/tablets on the same Wi-Fi!
     - **Lv 2 — 🎮 2-Player Keyboard Duel:** P1 (`WASD + Space + 1/2/3`) vs P2 (`Arrows + Enter + J/K/L`) on one screen.
     - **Lv 3 — 🏆 4-Bot Lunar Championship:** Free-for-all against 3 specialist AI rivals.
2. **☄️ Planet Smasher 3D (`src/games/planetSmasher.js`)** — *Astrophysics & Gravity Slingshots + Asteroid Impact Sandbox*
3. **🏰 Siege Lab 3D (`src/games/siegeLab.js`)** — *3D Rigid-Body Physics across Earth, Mars, Moon & Jupiter*
4. **🔦 Laser Prism 3D (`src/games/laserPrism.js`)** — *Optics, Reflection & Additive RGB Light Mixing*
5. **🤖 Rover Bot: Mars Coder (`src/games/roverBot.js`)** — *Robotics & Algorithmic Subroutines*
6. **🧊 Holo-Cube Architect (`src/games/holoCube.js`)** — *3D Spatial Reasoning & Orthographic CAD Projections*
7. **🌉 Bridge Stress 3D (`src/games/bridgeStress.js`)** — *Structural Engineering & Truss Tension/Compression*
