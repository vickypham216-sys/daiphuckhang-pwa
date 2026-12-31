@echo off
cd /d "%~dp0"
"..\..\buildenv\Scripts\python.exe" bot.py
if errorlevel 1 pause
