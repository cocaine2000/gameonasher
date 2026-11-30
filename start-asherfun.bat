@echo off
title Asher.fun - Local & LAN 3D STEM Games Server
set "PATH=C:\Users\srika\AppData\Local\Programs\nodejs\node-v22.14.0-win-x64;%PATH%"
cd /d "%~dp0"
echo Starting Asher.fun local & Wi-Fi multiplayer server...
call npx.cmd vite --host --open
