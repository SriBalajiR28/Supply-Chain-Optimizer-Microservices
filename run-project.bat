@echo off
setlocal

title AI-Driven Supply Chain Optimizer - MERN Launcher (Eclipse Mode)
set "ROOT_DIR=%~dp0"

echo ============================================================================
echo   AI-Driven Supply Chain Optimizer - MERN Services Launcher
echo   (Run the 4 Spring Boot Java projects in Eclipse)
echo ============================================================================
echo.

echo [1/4] Stopping any previous MERN instances on ports 8084, 8085, 5173...
powershell -NoProfile -Command "$ports = @(8084,8085,5173); $pids = Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if ($pids) { foreach ($id in $pids) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }; Write-Host '   + Cleared previous MERN service processes.' } else { Write-Host '   + MERN ports (8084, 8085, 5173) are free.' }"

echo.
echo [2/4] Checking .env configuration files...
if not exist "%ROOT_DIR%order-service\.env" (
    copy /Y "%ROOT_DIR%order-service\.env.example" "%ROOT_DIR%order-service\.env" >nul
    echo   + Created order-service\.env from .env.example
)
if not exist "%ROOT_DIR%ai-service\.env" (
    copy /Y "%ROOT_DIR%ai-service\.env.example" "%ROOT_DIR%ai-service\.env" >nul
    echo   + Created ai-service\.env from .env.example
)
if not exist "%ROOT_DIR%frontend\.env" (
    copy /Y "%ROOT_DIR%frontend\.env.example" "%ROOT_DIR%frontend\.env" >nul
    echo   + Created frontend\.env from .env.example
)

echo.
echo [3/4] Checking Node.js dependencies (npm install if needed)...
if not exist "%ROOT_DIR%order-service\node_modules\express" (
    echo   + Installing order-service packages...
    pushd "%ROOT_DIR%order-service"
    call npm install
    popd
)
if not exist "%ROOT_DIR%ai-service\node_modules\express" (
    echo   + Installing ai-service packages...
    pushd "%ROOT_DIR%ai-service"
    call npm install
    popd
)
if not exist "%ROOT_DIR%frontend\node_modules\react-dom" (
    echo   + Installing frontend packages...
    pushd "%ROOT_DIR%frontend"
    call npm install
    popd
)

echo.
echo [4/4] Checking Eclipse Discovery Server (Eureka on port 8761)...
powershell -NoProfile -Command "try { $res = Invoke-WebRequest -Uri 'http://localhost:8761/actuator/health' -UseBasicParsing -TimeoutSec 2; if ($res.StatusCode -eq 200) { Write-Host '   + Eclipse Discovery Server (8761) is UP.' } } catch { Write-Host '   * Reminder: Start discovery-server (8761) first in Eclipse so services can register.' }"

echo.
echo Launching Order Service (8084), AI Service (8085), and Frontend (5173)...
start "Order Service (8084)" /D "%ROOT_DIR%order-service" cmd /k "npm start"
start "AI Service (8085)" /D "%ROOT_DIR%ai-service" cmd /k "npm start"
start "Frontend UI (5173)" /D "%ROOT_DIR%frontend" cmd /k "npm run dev"

echo.
echo ============================================================================
echo   MERN Services Launched:
echo     - Order Service (Node/Express) : http://localhost:8084
echo     - AI Service (Node/Gemini)     : http://localhost:8085
echo     - Frontend UI (React/Vite)     : http://localhost:5173
echo.
echo   Eclipse Start Order (Run As -^> Java Application):
echo     1. discovery-server  (Port 8761)  ^<-- START THIS FIRST
echo     2. user-service      (Port 8081)
echo     3. inventory-service (Port 8083)
echo     4. api-gateway       (Port 8082)  ^<-- START THIS LAST
echo.
echo   Note: Ensure MongoDB is running on mongodb://localhost:27017
echo ============================================================================
pause
