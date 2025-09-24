@echo off
echo Starting GPT Fine-Tuning Platform...

echo Installing Python dependencies...
pip install flask flask-cors openai python-dotenv requests flask-limiter

echo Starting backend server...
start "Backend" cmd /k "python app.py"

timeout /t 5 /nobreak

echo Starting frontend server...
start "Frontend" cmd /k "cd frontend && npm start"

echo.
echo Services are starting...
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Wait a few moments for services to fully start, then visit:
echo http://localhost:3000
echo.
pause

