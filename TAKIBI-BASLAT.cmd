@echo off
setlocal
cd /d "%~dp0"
echo NAKLIYE - ARKA PLAN TAKIBI
echo TAKIP ICIN BU PENCEREYI KAPATMADAN SIMGE DURUMUNA KUCULTUN.
node scripts/serve.mjs
if errorlevel 1 pause