
# Flow Pilot - Multi Tool Automation Agent

A powerful, privacy-focused AI agent built with **Model Context Protocol (MCP)**, Electron, React, and TypeScript. This application integrates with multiple services including Google Calendar, Gmail, web search, PDF analysis, and more—while protecting your sensitive data through intelligent routing to local LLMs.

## 🌟 Key Features

### Core Capabilities
- **Multi-Provider AI**: Works with OpenAI, Claude, Ollama, and other LLM providers
- **Email Management**: Write, read, and send emails through Gmail integration
- **PDF Analysis**: Upload and intelligently query PDF documents
- **Calendar Integration**: Access and schedule Google Calendar events
- **Web Search**: Real-time internet search capabilities
- **Food Ordering**: Integration with Dominos and Papa Johns
- **Interactive Q&A**: Ask clarifying questions and get intelligent responses

### Privacy & Security
- **Privacy Router**: Automatically detects sensitive information (PII, credentials, etc.)
- **Local LLM Support**: Routes private data to local models for processing (never sent externally)
- **Data Redaction**: Automatically redacts sensitive data before external API calls
- **Privacy Warnings**: Alerts when private information is detected
- **Local Storage**: Conversations stored locally with privacy controls

### Developer Experience
- **Cross-Platform**: Electron-based desktop app for Windows, macOS, and Linux
- **Modular Architecture**: Easily swap providers and add new integrations
- **Beautiful UI**: React-based chat interface with modern design
- **TypeScript**: Full type safety for robust development
- **Fast Build**: Vite for lightning-fast development and optimized production builds

## 📋 Prerequisites

- **Node.js** v16 or higher with npm
- **Git** for version control
- API keys for desired providers (OpenAI, Claude, Google, etc.)

### Optional
- **Local LLM**: LM Studio or llama.cpp for privacy-focused processing
- **Python** 3.8+ for certain integrations
- **Docker** for containerized deployment

## 🚀 Quick Start

### 1. Installation

```bash
# Clone the repository
git clone <repository-url>
cd mcp-ai-assistant

# Install dependencies
npm install
```

### 2. Environment Configuration

Create a `.env` file in the root directory:

```bash
# LLM Configuration
OPENAI_API_KEY=your_openai_key_here
ANTHROPIC_API_KEY=your_claude_key_here
LOCAL_OPENAI_BASE=http://localhost:1234/v1
LOCAL_OPENAI_MODEL=local-model

# Google Integration (Optional)
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback

# Server Configuration
PORT=3000
NODE_ENV=development

# Privacy Settings
ENABLE_LOCAL_STORAGE=true
```

**See [API_KEYS_SETUP.md](./API_KEYS_SETUP.md) for detailed setup instructions.**

### 3. Start Development

```bash
# Option 1: Using npm
npm run dev

# Option 2: Using setup script (Windows)
./setup.bat

# Option 3: Using setup script (macOS/Linux)
./setup.sh
```

Access the application at `http://localhost:3000`

### 4. Build for Production

```bash
# Build frontend
npm run build

# Build Electron app
npm run electron-build
```

## 🏗️ Project Architecture

### Tech Stack
- **Frontend**: React, TypeScript, Vite, CSS3
- **Backend**: Node.js, Express, TypeScript
- **Desktop**: Electron with IPC communication
- **LLM Integration**: Model Context Protocol (MCP)
- **PDF Processing**: PDF parsing and analysis
- **Build**: Vite for rapid development

### Project Structure

```
mcp-ai-assistant/
├── src/
│   ├── assistant.ts              # Main AI assistant with MCP routing
│   ├── server.ts                 # Express server and routes
│   ├── privacy.ts                # Privacy guard and data redaction
│   │
│   ├── electron/
│   │   ├── main.ts               # Electron main process
│   │   ├── preload.ts            # IPC preload script
│   │   └── preload.js            # Compiled preload
│   │
│   ├── providers/                # LLM & service integrations
│   │   ├── calendarGoogle.ts     # Google Calendar provider
│   │   ├── emailGmail.ts         # Gmail provider  
│   │   ├── pdfQa.ts              # PDF Q&A provider
│   │   ├── pizzaDominos.ts       # Dominos ordering
│   │   ├── pizzaPapaJohns.ts     # Papa Johns ordering
│   │   ├── webSearch.ts          # Web search provider
│   │   └── webSearch.js          # JavaScript fallback
│   │
│   └── ui/                       # React frontend
│       ├── App.tsx               # Main app component
│       ├── index.tsx             # React entry point
│       ├── index.html            # HTML template
│       └── components/
│           ├── ChatInterface.tsx       # Chat window
│           ├── MessageList.tsx         # Message display
│           ├── MessageInput.tsx        # Input box
│           ├── PDFUploadArea.tsx       # PDF upload
│           ├── PDFViewer.tsx           # PDF viewer
│           ├── Settings.tsx            # Settings panel
│           ├── AuthModal.tsx           # Auth dialog
│           ├── ModelSelector.tsx       # LLM selection
│           ├── SetupWizard.tsx         # Setup wizard
│           ├── ConversationHistory.tsx # Chat history
│           └── Icons.tsx               # UI icons
│
├── public/                       # Static assets
│   ├── index.html
│   └── branding/
│
├── pdfs/                         # PDF storage
├── test/                         # Test files
│
├── Configuration Files
├── package.json                  # Dependencies & scripts
├── tsconfig.json                 # TypeScript config
├── vite.config.ts                # Vite build config
├── .env                          # Environment variables (git-ignored)
├── .gitignore                    # Git ignore rules
│
└── Documentation Files
    ├── README.md                 # This file
    ├── QUICKSTART.md             # Quick reference
    ├── API_KEYS_SETUP.md         # API configuration guide
    ├── ELECTRON_README.md        # Electron setup
    ├── IMPLEMENTATION_SUMMARY.md # Implementation details
    └── FINAL_PROJECT_REPORT.md   # Project report
```

## 🔐 Privacy Protection System

The assistant includes an intelligent privacy router that:

### 1. Detection
- Identifies PII (names, emails, phone numbers)
- Recognizes credentials and secrets
- Flags sensitive business information

### 2. Routing
- **Private Data**: Routes to local LLM (no external API calls)
- **Public Data**: Uses configured public LLM providers
- **Mixed**: Redacts sensitive parts before sending

### 3. Redaction
- Removes or masks sensitive information
- Maintains conversation context
- Warns users of detected private data

### Local LLM Setup for Privacy

To enable full privacy protection, install a local LLM:

#### Option 1: LM Studio (Easiest)
1. Download from [lmstudio.ai](https://lmstudio.ai/)
2. Load a model (e.g., Mistral 7B)
3. Start the OpenAI-compatible server (default: localhost:1234)
4. Add to `.env`:
   ```
   LOCAL_OPENAI_BASE=http://localhost:1234/v1
   LOCAL_OPENAI_MODEL=mistral-7b
   ```

#### Option 2: llama.cpp
1. Clone and build [ggerganov/llama.cpp](https://github.com/ggerganov/llama.cpp)
2. Download a GGUF model
3. Start with OpenAI API support
4. Configure in `.env` as above

## 📚 Available Commands

```bash
# Development
npm run dev                      # Start dev server with hot reload
npm run build                    # Build frontend for production
npm run preview                  # Preview production build locally

# Electron
npm run electron                 # Launch Electron app in dev
npm run electron-build           # Build Electron app for distribution

# Assistant & Server
npm run start:assistant          # Start CLI assistant
npm start                        # Start backend server

# Quality & Testing
npm run type-check               # Run TypeScript type checking
npm run lint                     # Run linter
npm run test                     # Run tests
npm run test:watch               # Tests in watch mode

# Setup
./setup.bat                      # Windows: Complete setup
./setup.sh                       # macOS/Linux: Complete setup
```

## 🔧 API Keys & Configuration

### Required for Core Features
- **LLM Provider** (choose one):
  - OpenAI (ChatGPT)
  - Anthropic (Claude)
  - Ollama (Local, free)

### Optional Integrations
- **Google Services**: Calendar + Gmail access
- **Pizza Ordering**: Dominos and/or Papa Johns
- **Web Search**: Real-time information

**Full setup guide**: See [API_KEYS_SETUP.md](./API_KEYS_SETUP.md)

## 💻 Requirements Mapping

| Feature | Implementation | MCP Tool |
|---------|---|---|
| **Send Emails** | Gmail API integration | `tools.email.send` |
| **Read PDFs** | PDF parsing library | `tools.pdf.load`, `tools.pdf.ask` |
| **Schedule Meetings** | Google Calendar API | `tools.calendar.schedule` |
| **Web Search** | Search provider | `tools.web.search` |
| **Order Pizza** | Dominos/Papa Johns | `tools.pizza.order` |
| **Clarify Info** | LLM reasoning | Auto-prompt responses |
| **Privacy** | Privacy router | See [privacy.ts](./src/privacy.ts) |

## 🛠️ Development Guide

### Adding a New Provider

1. Create `src/providers/myProvider.ts`
2. Implement the provider interface
3. Define MCP tools
4. Register in `src/assistant.ts`

Example:
```typescript
export class MyProvider implements MCPProvider {
  name = 'my-provider';
  tools = [/* MCP tool definitions */];
  
  async execute(toolName: string, params: any) {
    // Implementation
  }
}
```

### Adding UI Components

1. Create component in `src/ui/components/MyComponent.tsx`
2. Export from component barrel (if exists)
3. Import and use in `App.tsx` or parent components

### Testing

```bash
# Run all tests
npm run test

# Watch mode during development
npm run test:watch

# Test specific file
npm run test -- MyComponent.test.tsx
```

## 🔒 Security Best Practices

- ✅ API keys stored in `.env` (never committed)
- ✅ Environment-specific configurations
- ✅ HTTPS in production deployments
- ✅ Private data routed to local LLM
- ✅ Sensitive data redacted before external calls
- ✅ `.gitignore` prevents credential leaks

## 📦 Deployment

### Web Deployment (Express Server)

```bash
# Build frontend
npm run build

# Deploy dist/ folder to hosting service
# Backend runs with: npm start
```

### Desktop Distribution (Electron)

```bash
# Build cross-platform installers
npm run electron-build

# Check out/ directory for installers
ls out/
```

### Docker Deployment

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY dist ./dist
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "dist/server.js"]
```

Build and run:
```bash
docker build -t mcp-assistant .
docker run -p 3000:3000 --env-file .env mcp-assistant
```

## 🐛 Troubleshooting

### Port Already in Use
```bash
# Change port in .env or run:
PORT=3001 npm run dev
```

### API Key Issues
- Verify all keys are in `.env`
- Check permissions on each API service
- See [API_KEYS_SETUP.md](./API_KEYS_SETUP.md) for setup steps

### Module Not Found
```bash
rm -rf node_modules package-lock.json
npm install
```

### Build Errors
```bash
# Clear build cache
rm -rf dist build out
npm run build
```

### Electron Won't Start
- Check Node.js version (v16+ required)
- Try: `npm run electron-build` then manually run the app

## 📖 Additional Documentation

- [QUICKSTART.md](./QUICKSTART.md) - Quick reference guide
- [API_KEYS_SETUP.md](./API_KEYS_SETUP.md) - Complete API setup instructions
- [ELECTRON_README.md](./ELECTRON_README.md) - Electron configuration
- [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md) - Architecture details
- [FINAL_PROJECT_REPORT.md](./FINAL_PROJECT_REPORT.md) - Project report
- [FLOW_PILOT_GUIDE.md](./FLOW_PILOT_GUIDE.md) - Advanced features

## 🤝 Contributing

We welcome contributions! Please:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Code Standards
- TypeScript for type safety
- ESLint and Prettier for formatting
- Descriptive commit messages
- Tests for new features

## 📝 License

MIT License - See LICENSE file for details

## 👥 Team

**AI Assistant Development Team** - TAMU Sem 3 Project

## 🙏 Acknowledgments

- [Electron](https://www.electronjs.org/) - Cross-platform desktop apps
- [React](https://react.dev/) - UI library
- [Vite](https://vitejs.dev/) - Next-gen build tool
- [Model Context Protocol](https://modelcontextprotocol.io/) - MCP standard
- [OpenAI](https://openai.com/) & [Anthropic](https://www.anthropic.com/) - AI models
- [Ollama](https://ollama.ai/) - Local LLM support

## 📞 Support & Feedback

- 📖 Check documentation files
- 🐛 Open an issue on GitHub
- 💬 Start a discussion for questions
- 📧 Contact the development team

---

**Built with ❤️ for privacy-conscious AI users**

# PDF Folder

## How to Use

1. **Drop your PDF files here**
2. **That's it!**

Then in your assistant, just say:
```
Load the report.pdf file
```

or

```
Read my resume.pdf and tell me what's in it
```

The assistant will automatically find and load PDFs from this folder!

## Examples

If you have files:
- `pdfs/resume.pdf`
- `pdfs/contract.pdf`
- `pdfs/report.pdf`

Just tell the assistant:
- "Load resume.pdf"
- "Read the contract"  
- "What's in report.pdf?"

## Notes

- PDF files must be text-based (not scanned images)
- You can load multiple PDFs
- Files stay loaded only during current session

