@echo off
REM Flow Pilot - Windows Setup Script

echo.
echo ============================================
echo   Flow Pilot - Windows Setup
echo ============================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)

echo ✓ Node.js found: 
node --version

echo.
echo Installing dependencies...
call npm install

if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)

echo.
echo ✓ Dependencies installed successfully!

echo.
echo Checking .env file...
if not exist ".env" (
    echo Creating .env template...
    (
        echo.
        echo # Google AI - Get from https://makersuite.google.com
        echo GOOGLE_AI_API_KEY=your-api-key-here
        echo.
        echo # Gmail Configuration
        echo GMAIL_USER=your-email@gmail.com
        echo GMAIL_PASSWORD=your-app-password
        echo.
        echo # Google Calendar
        echo GOOGLE_CALENDAR_ID=your-calendar-id
        echo GOOGLE_CALENDAR_API_KEY=your-api-key
        echo.
        echo # Optional: Local LLM for private data
        echo # LOCAL_OPENAI_BASE=http://localhost:1234/v1
        echo # LOCAL_OPENAI_MODEL=local-llama
        echo.
        echo NODE_ENV=development
    ) > .env
    
    echo.
    echo ⚠️  .env file created with placeholders!
    echo Please edit .env and add your actual API keys.
    echo.
    echo Documentation: https://www.notion.so/api-keys
    echo.
    pause
) else (
    echo ✓ .env file exists
)

echo.
echo ============================================
echo   Setup Complete!
echo ============================================
echo.
echo Before running the app, make sure to:
echo 1. Add API keys to .env file
echo 2. Check ELECTRON_README.md for configuration
echo.
echo To start the development app with hot reload:
echo   npm run dev
echo.
echo To build for production:
echo   npm run dist
echo.
pause
