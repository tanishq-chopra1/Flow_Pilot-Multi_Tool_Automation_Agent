#!/bin/bash

# Flow Pilot - Setup Script

echo ""
echo "============================================"
echo "  Flow Pilot - Setup"
echo "============================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed!"
    echo "Please install Node.js 18+ from https://nodejs.org/"
    exit 1
fi

echo "✓ Node.js found:"
node --version

echo ""
echo "Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install dependencies"
    exit 1
fi

echo ""
echo "✓ Dependencies installed successfully!"

echo ""
echo "Checking .env file..."
if [ ! -f ".env" ]; then
    echo "Creating .env template..."
    cat > .env << 'EOF'
# Google AI - Get from https://makersuite.google.com
GOOGLE_AI_API_KEY=your-api-key-here

# Gmail Configuration
GMAIL_USER=your-email@gmail.com
GMAIL_PASSWORD=your-app-password

# Google Calendar
GOOGLE_CALENDAR_ID=your-calendar-id
GOOGLE_CALENDAR_API_KEY=your-api-key

# Optional: Local LLM for private data
# LOCAL_OPENAI_BASE=http://localhost:1234/v1
# LOCAL_OPENAI_MODEL=local-llama

NODE_ENV=development
EOF
    
    echo ""
    echo "⚠️  .env file created with placeholders!"
    echo "Please edit .env and add your actual API keys."
    echo ""
else
    echo "✓ .env file exists"
fi

echo ""
echo "============================================"
echo "  Setup Complete!"
echo "============================================"
echo ""
echo "Before running the app, make sure to:"
echo "1. Add API keys to .env file"
echo "2. Check ELECTRON_README.md for configuration"
echo ""
echo "To start the development app with hot reload:"
echo "  npm run dev"
echo ""
echo "To build for production:"
echo "  npm run dist"
echo ""
