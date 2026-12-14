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

rem Install missing web stack runtimes on a new Windows PC when possible.
set "HAS_WINGET="
where winget >nul 2>&1
if not errorlevel 1 set "HAS_WINGET=1"

where node >nul 2>&1
if errorlevel 1 (
  if not defined HAS_WINGET goto :winget_missing
  echo Node.js LTS is missing. Installing it with Windows Package Manager...
  winget install --exact --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if errorlevel 1 goto :prerequisite_failed
  call :refresh_path
)
where node >nul 2>&1
if errorlevel 1 goto :node_missing_after_install
where npm >nul 2>&1
if errorlevel 1 goto :node_missing_after_install
for /f "tokens=1 delims=v." %%V in ('node --version') do set "NODE_MAJOR=%%V"
if %NODE_MAJOR% LSS 22 (
  if not defined HAS_WINGET goto :node_version_too_old
  echo Node.js 22 or newer is required. Updating Node.js LTS...
  winget upgrade --exact --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if errorlevel 1 winget install --exact --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if errorlevel 1 goto :prerequisite_failed
  call :refresh_path
  call :verify_node_version
  if errorlevel 1 goto :node_version_too_old
)

set "PYTHON_CMD="
where py >nul 2>&1
if not errorlevel 1 (
  py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>&1
  if not errorlevel 1 set "PYTHON_CMD=py -3"
)
if not defined PYTHON_CMD (
  where python >nul 2>&1
  if not errorlevel 1 (
    python -c "import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>&1
    if not errorlevel 1 set "PYTHON_CMD=python"
  )
)
if not defined PYTHON_CMD (
  if not defined HAS_WINGET goto :winget_missing
  echo Python 3.12 is missing. Installing it with Windows Package Manager...
  winget install --exact --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
  if errorlevel 1 goto :prerequisite_failed
  call :refresh_path
  where py >nul 2>&1
  if not errorlevel 1 (
    py -3.12 -c "import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>&1
    if not errorlevel 1 set "PYTHON_CMD=py -3.12"
  )
  if not defined PYTHON_CMD (
    where python >nul 2>&1
    if not errorlevel 1 (
      python -c "import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>&1
      if not errorlevel 1 set "PYTHON_CMD=python"
    )
  )
)
if not defined PYTHON_CMD goto :python_missing_after_install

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
  call npm ci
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

:winget_missing
echo ERROR: Windows Package Manager (winget) is not available.
echo Install or update App Installer from Microsoft Store, then run START_WINDOWS.bat again.
start "" "ms-windows-store://pdp/?ProductId=9NBLGGH4NNS1"
pause
exit /b 1

:node_missing_after_install
echo ERROR: Node.js or npm is still unavailable after installation.
echo Restart Windows or install Node.js LTS manually, then run this launcher again.
pause
exit /b 1

:node_version_too_old
echo ERROR: The installed Node.js is still older than version 22 after the update attempt.
echo Update Node.js LTS manually, then run this launcher again.
pause
exit /b 1

:verify_node_version
for /f "tokens=1 delims=v." %%V in ('node --version') do if %%V LSS 22 exit /b 1
exit /b 0

:python_missing_after_install
echo ERROR: Python 3.11 or newer is still unavailable after installation.
echo Restart Windows or install Python 3.12 manually, then run this launcher again.
pause
exit /b 1

:prerequisite_failed
echo.
echo ERROR: A required runtime could not be installed.
echo Check your internet connection and approve any Windows installer prompt, then try again.
pause
exit /b 1

:refresh_path
for /f "usebackq delims=" %%P in (`powershell.exe -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%P;%PATH%"
exit /b

:setup_failed
echo.
echo Setup did not finish. Read the error above; no accounts or existing database data were deleted.
pause
exit /b 1
