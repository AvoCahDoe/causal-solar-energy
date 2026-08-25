@echo off
cd /d %~dp0backend
call .venv\Scripts\activate.bat
set PROJECT_ROOT=%~dp0
set PORT=8001
uvicorn app.main:app --host 0.0.0.0 --port %PORT%
