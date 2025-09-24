#!/bin/bash

echo "🚀 Setting up GPT Fine-Tuning Platform..."

# Check required tools
echo "📋 Checking environment dependencies..."
command -v python3 >/dev/null 2>&1 || { echo "❌ Python3 not installed"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "❌ Node.js not installed"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm not installed"; exit 1; }

echo "✅ Environment check passed"

# Setup environment variables
echo "⚙️ Setting up environment variables..."
if [ ! -f .env ]; then
    cp env.example .env
    echo "📝 Created .env file, please edit it and add your OpenAI API key"
else
    echo "✅ .env file already exists"
fi

# Install backend dependencies
echo "📦 Installing backend dependencies..."
pip3 install -r requirements.txt

# Install frontend dependencies
echo "📦 Installing frontend dependencies..."
cd frontend
npm install
cd ..

echo "🎉 Setup completed!"
echo ""
echo "📖 Next steps:"
echo "1. Edit .env file and add your OPENAI_API_KEY"
echo "2. Start backend: python3 app.py"
echo "3. Start frontend: cd frontend && npm start"
echo "4. Visit http://localhost:3000"
echo ""
echo "🐳 Or use Docker:"
echo "docker-compose up -d"
