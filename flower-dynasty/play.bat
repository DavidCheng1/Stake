@echo off
rem Opens the Flower Dynasty prototype in the browser. Close this window to stop it.
cd /d "%~dp0..\flower-dynasty-web"
start "" http://localhost:8137/
python "%~dp0serve.py"
