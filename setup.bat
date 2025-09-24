@echo off
echo 🚀 Setting up GPT Fine-Tuning Platform...

echo 📋 Checking environment dependencies...
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python is not installed or not added to PATH
    pause
    exit /b 1
)

node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed or not added to PATH
    pause
    exit /b 1
)

npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npm is not installed or not added to PATH
    pause
    exit /b 1
)

echo ✅ Environment check passed

echo ⚙️ Setting up environment variables...
if not exist .env (
    copy env.example .env
    echo 📝 Created .env file, please edit it and add your OpenAI API key
) else (
    echo ✅ .env file already exists
)

echo 📦 Installing backend dependencies...
pip install -r requirements.txt

echo 📦 Installing frontend dependencies...
cd frontend
npm install
cd ..

echo.
echo 🎉 Setup completed!
echo.
echo 📖 Next steps:
echo 1. Edit .env file and add your OPENAI_API_KEY
echo 2. Start backend: python app.py
echo 3. Start frontend: cd frontend ^&^& npm start
echo 4. Visit http://localhost:3000
echo.
echo 🐳 Or use Docker:
echo docker-compose up -d
echo.
pause
