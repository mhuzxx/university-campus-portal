@echo off
setlocal
cd /d "%~dp0"

rem Child modes run the API and Vite in their own visible windows.
if /i "%~1"=="backend" goto :run_backend
if /i "%~1"=="frontend" goto :run_frontend

title University Campus Launcher
echo ======================================================
echo   UNIVERSITY CAMPUS - Backend + Frontend Launcher
echo ======================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js is not installed. Install Node.js LTS and try again.
  pause
  exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm was not found. Reinstall Node.js LTS and try again.
  pause
  exit /b 1
)

where py >nul 2>&1
if errorlevel 1 (
  where python >nul 2>&1
  if errorlevel 1 (
    echo ERROR: Python 3.11 or newer is required for the backend.
    pause
    exit /b 1
  )
  set "PYTHON_CMD=python"
) else (
  set "PYTHON_CMD=py -3"
)

if not exist "backend\.venv\Scripts\python.exe" (
  echo Creating the backend's local Python environment...
  %PYTHON_CMD% -m venv "backend\.venv"
  if errorlevel 1 goto :setup_failed
)

"backend\.venv\Scripts\python.exe" -c "import django, rest_framework, joblib, nltk, sklearn" >nul 2>&1
if errorlevel 1 (
  echo Installing backend packages. This is needed only on first setup or after a missing package.
  "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
  if errorlevel 1 goto :setup_failed
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Installing frontend packages. This is needed only on first setup.
  call npm install
  if errorlevel 1 goto :setup_failed
)

echo Applying database migrations...
"backend\.venv\Scripts\python.exe" "backend\manage.py" migrate --noinput
if errorlevel 1 goto :setup_failed

echo Ensuring baseline complaint queues exist...
"backend\.venv\Scripts\python.exe" "backend\manage.py" seed_reference_data
if errorlevel 1 goto :setup_failed

echo Ensuring a first local administrator is available...
"backend\.venv\Scripts\python.exe" "backend\manage.py" ensure_local_admin
if errorlevel 1 goto :setup_failed

rem Check the API health endpoint first; netstat parsing can miss a valid listener.
powershell.exe -NoProfile -Command "try { $r=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health/' -TimeoutSec 3; if ($r.service -eq 'university-api') { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 goto :backend_ready

powershell.exe -NoProfile -Command "$c=New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1',8000); exit 0 } catch { exit 1 } finally { $c.Dispose() }" >nul 2>&1
if not errorlevel 1 goto :backend_port_in_use

echo Starting Django API in a separate window...
start "University Campus - Backend API" "%ComSpec%" /k ""%~f0" backend"
powershell.exe -NoProfile -Command "$deadline=[DateTime]::Now.AddSeconds(40); while ([DateTime]::Now -lt $deadline) { try { $r=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health/' -TimeoutSec 2; if ($r.service -eq 'university-api') { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 1" >nul 2>&1
if errorlevel 1 goto :backend_failed

:backend_ready
set "WEB_PORT=5173"
:choose_web_port
powershell.exe -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%WEB_PORT%/' -TimeoutSec 2; if ($r.StatusCode -eq 200 -and $r.Content.Contains('University | Student Portal')) { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 goto :frontend_ready
powershell.exe -NoProfile -Command "$c=New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1',%WEB_PORT%); exit 0 } catch { exit 1 } finally { $c.Dispose() }" >nul 2>&1
if errorlevel 1 goto :start_frontend
set /a WEB_PORT+=1
if %WEB_PORT% GTR 5200 goto :no_web_port
goto :choose_web_port

:start_frontend
echo Starting React frontend on port %WEB_PORT%...
start "University Campus - Frontend" "%ComSpec%" /k ""%~f0" frontend %WEB_PORT%"
powershell.exe -NoProfile -Command "$deadline=[DateTime]::Now.AddSeconds(25); while ([DateTime]::Now -lt $deadline) { try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%WEB_PORT%/' -TimeoutSec 2; if ($r.StatusCode -eq 200 -and $r.Content.Contains('University | Student Portal')) { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 1" >nul 2>&1
if errorlevel 1 goto :frontend_failed

:frontend_ready
echo.
echo Backend and frontend are starting or already running.
echo Opening http://127.0.0.1:%WEB_PORT%/
echo Keep both server windows open while using the website.
start "" "http://127.0.0.1:%WEB_PORT%/"
exit /b 0

:no_web_port
echo ERROR: No available website port between 5173 and 5200.
pause
exit /b 1

:backend_port_in_use
echo ERROR: Port 8000 is occupied by a service other than the University Campus API.
echo Close that program, then run this launcher again.
pause
exit /b 1

:backend_failed
echo ERROR: The University Campus API did not become ready on port 8000.
echo Check the University Campus - Backend API window for the cause.
pause
exit /b 1

:frontend_failed
echo ERROR: React did not respond on port %WEB_PORT%.
echo Check the University Campus - Frontend window.
pause
exit /b 1

:run_backend
cd /d "%~dp0backend"
powershell.exe -NoProfile -Command "try { $r=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health/' -TimeoutSec 2; if ($r.service -eq 'university-api') { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 (
  echo The University Campus API is already healthy on port 8000.
  exit /b 0
)
powershell.exe -NoProfile -Command "$c=New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1',8000); exit 0 } catch { exit 1 } finally { $c.Dispose() }" >nul 2>&1
if not errorlevel 1 (
  echo ERROR: Port 8000 is occupied by a service other than the University Campus API.
  exit /b 1
)
"%~dp0backend\.venv\Scripts\python.exe" manage.py runserver 127.0.0.1:8000 --noreload
exit /b

:run_frontend
cd /d "%~dp0"
powershell.exe -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%~2/' -TimeoutSec 2; if ($r.StatusCode -eq 200 -and $r.Content.Contains('University | Student Portal')) { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 (
  echo The University Campus website is already healthy on port %~2.
  exit /b 0
)
call npm run dev -- --host 127.0.0.1 --port %~2 --strictPort
exit /b

:setup_failed
echo.
echo Setup did not finish. Read the error above; no accounts or existing database data were deleted.
pause
exit /b 1
