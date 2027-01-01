@echo off
cd /d "%~dp0"
if not exist models\qwen.gguf (echo Install the verified demo model using setup-model.ps1 first. & pause & exit /b 1)
if not exist node_modules\node-llama-cpp (echo Run npm ci first. & pause & exit /b 1)
echo Open http://127.0.0.1:6130/ after the three URLs appear. Keep this window open.
node server.js
pause
