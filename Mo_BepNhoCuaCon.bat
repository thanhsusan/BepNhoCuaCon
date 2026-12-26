@echo off
setlocal
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

if not exist "dist\index.html" (
  echo [Bep Nho Cua Con] Dang build lan dau...
  call npm run build
  if errorlevel 1 (
    echo [Loi] Khong the build ung dung.
    pause
    exit /b 1
  )
)

echo ========================================================
echo   BEP NHO CUA CON - DANG CHAY CUC BO
echo   Mo tren trinh duyet: http://localhost:5188
echo ========================================================

start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5188"
call npx vite preview --host --port 5188
pause
