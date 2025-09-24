@echo off
echo 🚀 Starting development environment...

echo Starting backend server...
start "Backend Server" cmd /k "python app.py"

echo Waiting for backend to start...
timeout /t 3 /nobreak >nul

echo Starting frontend server...
start "Frontend Server" cmd /k "cd frontend && npm start"

echo ✅ Development environment started!
echo 🌐 Visit http://localhost:3000 to view the application
echo.
echo Press any key to close this window...
pause >nul
