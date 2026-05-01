# API Keys Setup Guide

This guide walks you through setting up all the required API keys for Flow Pilot - Multi Tool Automation Agent.

## Quick Reference

| Service | Where to Get | Free? | Required? |
|---------|-------------|-------|-----------|
| Google Generative AI | [makersuite.google.com](https://makersuite.google.com) | ✅ Yes | ✅ Yes |
| Gmail App Password | [myaccount.google.com](https://myaccount.google.com/apppasswords) | ✅ Yes | ❌ Optional |
| Google Calendar | [console.cloud.google.com](https://console.cloud.google.com) | ❌ Paid | ❌ Optional |
| Local LLM | [lmstudio.ai](https://lmstudio.ai) | ✅ Yes | ❌ Optional |

---

## 1. Google Generative AI (Gemini) - **REQUIRED**

### Steps:
1. Go to [Google AI Studio](https://makersuite.google.com)
2. Click "Get API Key" button
3. Click "Create API Key"
4. Copy the generated key
5. Paste into `.env`:
   ```env
   GOOGLE_AI_API_KEY=paste-your-key-here
   ```

### Notes:
- Free tier provides 60 requests per minute
- Sufficient for most use cases
- No credit card required for free tier

---

## 2. Gmail Integration (Optional)

### Steps:
1. Enable 2-Step Verification on your Google Account
   - Go to [myaccount.google.com/security](https://myaccount.google.com/security)
   - Click "2-Step Verification"
   - Follow the setup process

2. Generate App Password
   - Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
   - Select "Mail" and "Windows Computer"
   - Google generates a 16-character password
   - Copy this password

3. Update `.env`:
   ```env
   GMAIL_USER=your-email@gmail.com
   GMAIL_PASSWORD=xxxx-xxxx-xxxx-xxxx
   ```

### Notes:
- App passwords are safer than using your main password
- Only works with Gmail accounts with 2FA enabled
- Cannot use regular Gmail password

---

## 3. Google Calendar (Optional)

### Steps:
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable Google Calendar API
4. Create OAuth 2.0 credentials (Installed Application)
5. Get your Calendar ID:
   - Go to [Google Calendar Settings](https://calendar.google.com/calendar/u/0/r/settings)
   - Click your calendar name
   - Find "Calendar ID" (format: abc123@group.calendar.google.com)

6. Update `.env`:
   ```env
   GOOGLE_CALENDAR_ID=your-calendar-id@group.calendar.google.com
   GOOGLE_CALENDAR_API_KEY=your-api-key
   ```

### Notes:
- Requires billing account setup (though first $200/month free)
- Calendar API is included in free quota
- Only enable what you need

---

## 4. Pizza Ordering (Optional - Domino's)

No API key needed! The app automatically:
- Finds nearest Domino's location
- Performs order management
- Provides simple and full ordering modes

---

## 5. Local LLM Setup (Optional - For Privacy)

For enhanced privacy, run a local AI model on your machine.

### Setup Instructions:

#### Option A: LM Studio (Recommended)
1. Download [LM Studio](https://lmstudio.ai)
2. Install and open
3. Download a model (e.g., Mistral 7B)
4. Click "Start Server" - it will run on `localhost:1234`
5. Update `.env`:
   ```env
   LOCAL_OPENAI_BASE=http://localhost:1234/v1
   LOCAL_OPENAI_MODEL=mistral-7b
   ```

#### Option B: Ollama
1. Download [Ollama](https://ollama.ai)
2. Run: `ollama run mistral`
3. Ollama server runs on ` http://localhost:11434`
4. Update `.env`:
   ```env
   LOCAL_OPENAI_BASE=http://localhost:11434
   LOCAL_OPENAI_MODEL=mistral
   ```

#### Option C: llama.cpp
1. Build or download [llama.cpp](https://github.com/ggerganov/llama.cpp)
2. Download a model file
3. Run server mode
4. Configure `.env` with your server URL

### Benefits:
- ✅ Process sensitive documents completely locally
- ✅ No data sent to external servers
- ✅ Works offline
- ❌ Slower than cloud AI
- ❌ Requires more system resources

---

## .env Template

Copy this template and fill in your keys:

```env
# ============================================
# REQUIRED
# ============================================

# Google Generative AI (get from https://makersuite.google.com)
GOOGLE_AI_API_KEY=your-key-here

# ============================================
# OPTIONAL - Email & Calendar Features
# ============================================

# Gmail Configuration (setup: https://myaccount.google.com/apppasswords)
GMAIL_USER=your-email@gmail.com
GMAIL_PASSWORD=xxxx-xxxx-xxxx-xxxx

# Google Calendar (setup: https://console.cloud.google.com)
GOOGLE_CALENDAR_ID=your-calendar-id@group.calendar.google.com
GOOGLE_CALENDAR_API_KEY=your-api-key

# ============================================
# OPTIONAL - Privacy & Local Processing
# ============================================

# Local LLM for private data processing
# Leave commented if not using local LLM
# LOCAL_OPENAI_BASE=http://localhost:1234/v1
# LOCAL_OPENAI_MODEL=mistral-7b

# ============================================
# ENVIRONMENT
# ============================================

NODE_ENV=development
```

---

## Verification

To verify your setup:

1. Open the app
2. Go to Settings (⚙️)
3. Check which features are available
4. Try each feature to test connectivity

### Testing Each Feature:

**Google AI:**
- Send a simple message
- Check console for responses

**Gmail:**
- Ask to "send an email to test@example.com"
- Check for error messages

**Google Calendar:**
- Ask to "schedule a meeting tomorrow at 2pm"
- Verify event appears in calendar

**Web Search:**
- Ask "search for python tutorials"
- Verify results appear

**Pizza:**
- Ask to "order a pizza"
- Follow the prompts

---

## Troubleshooting

### "API Key invalid"
- ✓ Copy key exactly (no extra spaces)
- ✓ Ensure key isn't already used elsewhere
- ✓ Generate a new key if needed

### "Gmail authentication failed"
- ✓ Verify 2FA is enabled
- ✓ Use App Password, not main password
- ✓ Check email address spelling

### "Calendar not creating events"
- ✓ Verify Calendar ID format (ends with @group.calendar.google.com)
- ✓ Check API is enabled in Cloud Console
- ✓ Verify Calendar API quota

### "Local LLM not connecting"
- ✓ Ensure LM Studio server is running
- ✓ Check port 1234 isn't blocked
- ✓ Verify model is downloaded in LM Studio

---

## Security Best Practices

⚠️ **IMPORTANT**

1. **Never commit `.env` to version control**
   ```bash
   # Add to .gitignore
   echo ".env" >> .gitignore
   ```

2. **Never share API keys in chat or messages**

3. **Rotate keys periodically**
   - Regenerate API keys every 3-6 months

4. **Use app-specific passwords for Gmail**
   - Never use your main Google password

5. **Keep dependencies updated**
   ```bash
   npm audit
   npm audit fix
   npm update
   ```

6. **Use local LLM for sensitive documents**
   - Enables completely private processing

---

## Getting Help

If you're stuck:
1. Check the ELECTRON_README.md
2. Review error messages in console (F12)
3. Verify all API keys are correct
4. Try disabling features one by one
5. Check that internet connection is active

---

## Costs

- Google AI: **Free** (60 req/min)
- Gmail: **Free** (with existing account)
- Calendar: **Free** (with existing account)
- Local LLM: **Free** (open source)
- **Total: Most features are completely FREE!**

The only potential paid service is Google Cloud's Calendar API if you heavily exceed free quotas (which is unlikely for personal use).

---

Happy chatting! 🚀
