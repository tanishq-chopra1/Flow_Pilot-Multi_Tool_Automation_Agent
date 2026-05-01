import { app, BrowserWindow, ipcMain, Menu, dialog, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { ChildProcess, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { Buffer } from 'buffer';
import { createServer, Server as HttpServer } from 'http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { GoogleGenerativeAI, Tool } from '@google/generative-ai';
import { google } from 'googleapis';
import { sendEmail as sendGmailEmail } from '../providers/emailGmail.js';
import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '../../..');
const envPath = path.join(projectRoot, '.env');

console.log('[Main] __dirname:', __dirname);
console.log('[Main] __filename:', __filename);

function updateEnvFile(updates: Record<string, string>) {
  try {
    let content = '';
    if (existsSync(envPath)) {
      content = readFileSync(envPath, 'utf8');
    }

    let lines = content.split('\n');
    for (const [key, value] of Object.entries(updates)) {
      const index = lines.findIndex(line => line.trim().startsWith(`${key}=`));
      const newLine = `${key}=${value}`;
      if (index !== -1) {
        lines[index] = newLine;
      } else {
        lines.push(newLine);
      }
    }

    // Remove any empty lines at the end and write
    writeFileSync(envPath, lines.filter(l => l.trim().length > 0).join('\n') + '\n', 'utf8');
    console.log('[Main] .env file updated with new credentials');
  } catch (error) {
    console.error('[Main] Failed to update .env file:', error);
  }
}


let mainWindow: BrowserWindow | null = null;
let mcpClient: Client | null = null;
let serverProcess: ChildProcess | null = null;
let googleSsoServer: HttpServer | null = null;

// Store conversation history and selected model
const conversationHistory: Array<{ role: string; content: string }> = [];
let selectedModel = 'gemini-2.5-flash';
const supportedModelIds = new Set(['gemini-2.5-flash', 'gemini-2.5-pro']);

function normalizeSelectedModel(modelId?: string) {
  return modelId && supportedModelIds.has(modelId) ? modelId : 'gemini-2.5-flash';
}

type GoogleSsoStatus = {
  state: 'idle' | 'pending' | 'success' | 'error';
  message: string;
  updatedAt: number;
  email?: string;
  refreshToken?: string;
  redirectUri?: string;
  calendarId?: string;
};

let googleSsoStatus: GoogleSsoStatus = {
  state: 'idle',
  message: 'Not started',
  updatedAt: Date.now(),
};

function updateGoogleSsoStatus(partial: Partial<GoogleSsoStatus>) {
  googleSsoStatus = {
    ...googleSsoStatus,
    ...partial,
    updatedAt: Date.now(),
  };
}

function resetGoogleSsoRuntimeState() {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_REFRESH_TOKEN;
  delete process.env.GOOGLE_REDIRECT_URI;

  if (googleSsoServer) {
    try {
      googleSsoServer.close();
    } catch {
      // ignore
    }
    googleSsoServer = null;
  }

  updateGoogleSsoStatus({
    state: 'idle',
    message: 'Google SSO reset. You can reconnect now.',
    email: undefined,
    refreshToken: undefined,
    redirectUri: undefined,
  });
}

function applyRuntimeAuthConfig(config: {
  gmailEmail?: string;
  gmailPassword?: string;
  calendarId?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleRefreshToken?: string;
  googleRedirectUri?: string;
}) {
  const {
    gmailEmail,
    gmailPassword,
    calendarId,
    googleClientId,
    googleClientSecret,
    googleRefreshToken,
    googleRedirectUri,
  } = config;

  const envUpdates: Record<string, string> = {};

  if (gmailEmail) {
    process.env.GMAIL_EMAIL = gmailEmail;
    process.env.SMTP_USER = gmailEmail;
    process.env.SMTP_FROM_EMAIL = gmailEmail;
    envUpdates['GMAIL_EMAIL'] = gmailEmail;
    envUpdates['SMTP_USER'] = gmailEmail;
    envUpdates['SMTP_FROM_EMAIL'] = gmailEmail;
  }

  if (googleClientId) {
    process.env.GOOGLE_CLIENT_ID = googleClientId;
    envUpdates['GOOGLE_CLIENT_ID'] = googleClientId;
    
    // Purge SMTP password if OAuth is being configured to prevent mixed-mode auth failures
    delete process.env.GMAIL_PASSWORD;
    delete process.env.SMTP_PASS;
    envUpdates['GMAIL_PASSWORD'] = '';
    envUpdates['SMTP_PASS'] = '';
  }

  if (googleClientSecret) {
    process.env.GOOGLE_CLIENT_SECRET = googleClientSecret;
    envUpdates['GOOGLE_CLIENT_SECRET'] = googleClientSecret;
  }

  if (googleRefreshToken) {
    process.env.GOOGLE_REFRESH_TOKEN = googleRefreshToken;
    envUpdates['GOOGLE_REFRESH_TOKEN'] = googleRefreshToken;
  }

  if (googleRedirectUri) {
    process.env.GOOGLE_REDIRECT_URI = googleRedirectUri;
    envUpdates['GOOGLE_REDIRECT_URI'] = googleRedirectUri;
  }

  if (gmailPassword && !googleClientId) {
    process.env.GMAIL_PASSWORD = gmailPassword;
    process.env.SMTP_PASS = gmailPassword;
    envUpdates['GMAIL_PASSWORD'] = gmailPassword;
    envUpdates['SMTP_PASS'] = gmailPassword;
  }

  if (calendarId) {
    process.env.GOOGLE_CALENDAR_ID = calendarId;
    envUpdates['GOOGLE_CALENDAR_ID'] = calendarId;
  }

  if (Object.keys(envUpdates).length > 0) {
    updateEnvFile(envUpdates);
  }
}

async function startGoogleSsoFlow(config: {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  calendarId?: string;
}) {
  const clientId = config.clientId?.trim();
  const clientSecret = config.clientSecret?.trim();
  const requestedRedirect = (config.redirectUri || '').trim();
  const legacyRedirect = 'http://127.0.0.1:53682/oauth2callback';
  const redirectUri = (
    (requestedRedirect && requestedRedirect !== legacyRedirect ? requestedRedirect : '') ||
    process.env.GOOGLE_REDIRECT_URI ||
    'http://127.0.0.1:53682/oauth2callback'
  ).trim();

  let callbackUrl: URL;
  try {
    callbackUrl = new URL(redirectUri);
  } catch {
    updateGoogleSsoStatus({
      state: 'error',
      message: 'Invalid redirect URI. Use a valid URL like http://127.0.0.1:53682/oauth2callback',
    });
    return;
  }

  const isLoopback = callbackUrl.hostname === '127.0.0.1' || callbackUrl.hostname === 'localhost';
  if (callbackUrl.protocol !== 'http:' || !isLoopback || !callbackUrl.port) {
    updateGoogleSsoStatus({
      state: 'error',
      message: 'Redirect URI must be a loopback HTTP URL with an explicit port (e.g., http://127.0.0.1:53682/oauth2callback).',
    });
    return;
  }

  if (!clientId || !clientSecret) {
    updateGoogleSsoStatus({
      state: 'error',
      message: 'Google Client ID and Client Secret are required.',
    });
    return;
  }

  if (googleSsoStatus.state === 'pending') {
    return;
  }

  // Clear existing OAuth runtime state before starting a new flow to avoid invalid_grant.
  resetGoogleSsoRuntimeState();

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'openid',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/gmail.send',
      'https://mail.google.com/',  // Add full mail scope for XOAUTH2
      'https://www.googleapis.com/auth/calendar.events',
    ],
  });

  updateGoogleSsoStatus({
    state: 'pending',
    message: `Browser opened for Google sign-in using redirect URI: ${redirectUri}`,
    redirectUri,
    calendarId: config.calendarId,
  });

  const timeoutMs = 180000;
  const timeoutId = setTimeout(() => {
    if (googleSsoStatus.state === 'pending') {
      updateGoogleSsoStatus({
        state: 'error',
        message: 'Google sign-in timed out. Please try again.',
      });
    }
    if (googleSsoServer) {
      googleSsoServer.close();
      googleSsoServer = null;
    }
  }, timeoutMs);

  googleSsoServer = createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || '/', `${callbackUrl.protocol}//${callbackUrl.host}`);

      if (requestUrl.pathname !== callbackUrl.pathname) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }

      const errorParam = requestUrl.searchParams.get('error');
      const code = requestUrl.searchParams.get('code');

      if (errorParam) {
        updateGoogleSsoStatus({
          state: 'error',
          message: `Google sign-in failed: ${errorParam}`,
        });
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<h2>Google sign-in failed. You can close this tab.</h2>');
        return;
      }

      if (!code) {
        updateGoogleSsoStatus({
          state: 'error',
          message: 'No authorization code received from Google.',
        });
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<h2>No authorization code received. You can close this tab.</h2>');
        return;
      }

      const tokenResponse = await oauth2Client.getToken(code);
      const refreshToken = tokenResponse.tokens.refresh_token;

      if (!refreshToken) {
        throw new Error('Google did not return a refresh token. Revoke app access and try again with consent.');
      }

      oauth2Client.setCredentials(tokenResponse.tokens);

      const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2Client });
      const me = await oauth2Api.userinfo.get();
      const email = (me.data.email || '').trim();

      console.log(`[SSO] Successfully authorized user: ${email}`);
      console.log(`[SSO] Refresh token received: ${refreshToken ? 'yes' : 'no'}`);

      applyRuntimeAuthConfig({
        gmailEmail: email || undefined,
        calendarId: config.calendarId,
        googleClientId: clientId,
        googleClientSecret: clientSecret,
        googleRefreshToken: refreshToken,
        googleRedirectUri: redirectUri,
      });

      updateGoogleSsoStatus({
        state: 'success',
        message: 'Google account connected successfully.',
        email: email || undefined,
        refreshToken,
        redirectUri,
        calendarId: config.calendarId,
      });

      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<h2>Google account connected. You can close this tab and return to Flow Pilot.</h2>');
    } catch (error) {
      updateGoogleSsoStatus({
        state: 'error',
        message: formatToolError(error),
      });
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<h2>Google sign-in failed. Please return to Flow Pilot and try again.</h2>');
    } finally {
      clearTimeout(timeoutId);
      if (googleSsoServer) {
        googleSsoServer.close();
        googleSsoServer = null;
      }
    }
  });

  googleSsoServer.listen(Number(callbackUrl.port), callbackUrl.hostname, async () => {
    await shell.openExternal(authUrl);
  });
}

function ensureSmtpDefaultsForGmail() {
  const hasGmailIdentity = !!(process.env.GMAIL_EMAIL || process.env.SMTP_USER || process.env.SMTP_FROM_EMAIL);
  const hostLooksPlaceholder = !process.env.SMTP_HOST || process.env.SMTP_HOST.includes('example.com');

  if (hasGmailIdentity && hostLooksPlaceholder) {
    process.env.SMTP_HOST = 'smtp.gmail.com';
  }

  if (hasGmailIdentity && (!process.env.SMTP_PORT || process.env.SMTP_PORT === '0')) {
    process.env.SMTP_PORT = '465';
  }
}

function formatToolError(error: unknown): string {
  const msg = (error as Error)?.message || String(error || 'Unknown error');
  const lower = msg.toLowerCase();

  if (lower.includes('oauth') || lower.includes('invalid_grant') || lower.includes('access blocked') || lower.includes('redirect_uri_mismatch')) {
    return `Google SSO authentication failed: ${msg}. Open Settings > Connect Google (SSO), verify redirect URI/client credentials, then reconnect. If you already authorized, remove the app from your Google account permissions and connect again to refresh consent tokens.`;
  }

  if (lower.includes('invalid login') || lower.includes('badcredentials') || lower.includes('535-5.7.8')) {
    return 'Gmail authentication failed. Please open Settings, re-enter your Gmail address and a valid Gmail App Password (16 characters), and ensure 2-Step Verification is enabled on your Google account.';
  }

  if (lower.includes('enotfound') && lower.includes('smtp')) {
    return 'Could not reach SMTP server. Please verify your network and Gmail SMTP settings in Settings.';
  }

  return msg;
}

function cleanAssistantText(text: string): string {
  const trimmed = text.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith('“') && trimmed.endsWith('”'))) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function requiresLiveWebData(query: string): boolean {
  // Include biographical queries about public/political figures
  const politicalFigures = /trump|biden|harris|obama|putin|xi jinping|elon musk|meta|platform|company|celebrity/i;
  if (politicalFigures.test(query)) {
    return true;
  }
  return /\b(latest|today|current|now|live|breaking|price|stock|weather|news|score|recent|update)\b/i.test(query);
}

function looksUncertainAnswer(answer: string): boolean {
  return /\b(i don't know|not sure|cannot determine|can't determine|insufficient information|no information available)\b/i.test(answer);
}

async function runGeminiFactAnswer(query: string): Promise<{ text: string; model: string } | null> {
  if (!process.env.GOOGLE_AI_API_KEY) {
    return null;
  }

  const client = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  const modelsToTry = Array.from(new Set([normalizeSelectedModel(selectedModel), 'gemini-2.5-flash', 'gemini-2.5-pro']));

  const prompt = [
    'You are a factual assistant.',
    'If the question can be answered from stable general knowledge, provide a clear and moderately detailed answer in 4-8 sentences.',
    'If the question likely requires current/live web data, or you are uncertain, reply with exactly: NEED_WEB_SEARCH',
    'Do not use markdown bullet markers like * or - in your answer.',
    `Question: ${query}`,
  ].join('\n\n');

  for (const modelName of modelsToTry) {
    try {
      const model = client.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = cleanAssistantText(result.response.text() || '');
      if (text) {
        return { text, model: modelName };
      }
    } catch {
      // Try next model
    }
  }

  return null;
}

async function synthesizeWebResultsAnswer(query: string, results: any[]): Promise<string | null> {
  if (!process.env.GOOGLE_AI_API_KEY || !results.length) {
    return null;
  }

  const sources = results
    .slice(0, 6)
    .map((r: any, i: number) => `Source ${i + 1}: ${r?.title || 'Untitled'}\nURL: ${r?.url || 'N/A'}\nSnippet: ${r?.snippet || ''}`)
    .join('\n\n');

  const prompt = [
    'You are a web-grounded assistant.',
    'Create one coherent, detailed answer using the provided web snippets as evidence.',
    'Be practical and include steps/examples when the question is procedural.',
    'Do not dump source snippets verbatim and do not use markdown bullet markers like * or -.',
    'End with one short source line in this format: Source: <title> (<url>) using the best source.',
    `Question: ${query}`,
    sources,
  ].join('\n\n');

  const client = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  const modelsToTry = [selectedModel, 'gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];

  for (const modelName of modelsToTry) {
    try {
      const model = client.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = cleanAssistantText(result.response.text() || '');
      if (text && !looksUncertainAnswer(text)) {
        return text;
      }
    } catch {
      // Try next model
    }
  }

  return null;
}

function buildSingleWebAnswer(results: any[]): string {
  if (!results || results.length === 0) {
    return 'I could not find a reliable web answer for that query.';
  }

  const primary = results[0];
  const backupSnippets = results
    .slice(1, 4)
    .map((r: any) => (r?.snippet || '').trim())
    .filter((s: string) => s.length > 0);

  const primarySnippet = (primary?.snippet || '').trim();
  const title = (primary?.title || 'Web Result').trim();
  const url = (primary?.url || '').trim();

  // Keep one cohesive answer body instead of listing many sources.
  let body = primarySnippet;
  if (body.length < 120 && backupSnippets.length > 0) {
    body = `${body} ${backupSnippets.join(' ')}`.trim();
  }

  const answer = body || `Based on web results, ${title}.`;
  return `${answer}\n\nSource: ${title}${url ? ` (${url})` : ''}`;
}

const toolSchemas = [
  {
    functionDeclarations: [
      {
        name: 'tools_email_send',
        description: 'Send an email for the user. Always include recipient, subject, and message body.',
        parameters: {
          type: 'object',
          properties: {
            to: { type: 'string' },
            subject: { type: 'string' },
            text: { type: 'string' },
            html: { type: 'string' }
          },
          required: ['to', 'subject', 'text']
        }
      },
      {
        name: 'tools_pdf_loadFromFolder',
        description: 'Load a PDF from the pdfs/ folder by filename',
        parameters: {
          type: 'object',
          properties: {
            filename: { type: 'string' }
          },
          required: ['filename']
        }
      },
      {
        name: 'tools_pdf_load',
        description: 'Load a PDF document for later querying',
        parameters: {
          type: 'object',
          properties: {
            docId: { type: 'string' },
            base64: { type: 'string' }
          },
          required: ['docId', 'base64']
        }
      },
      {
        name: 'tools_pdf_ask',
        description: 'Answer questions about loaded PDF documents',
        parameters: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            docIds: { type: 'array', items: { type: 'string' } }
          },
          required: ['question', 'docIds']
        }
      },
      {
        name: 'tools_calendar_schedule',
        description: 'Schedule a calendar event',
        parameters: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            description: { type: 'string' },
            startISO: { type: 'string' },
            endISO: { type: 'string' },
            attendees: { type: 'array', items: { type: 'string' } }
          },
          required: ['summary', 'startISO', 'endISO']
        }
      },
      {
        name: 'tools_web_search',
        description: 'Search the web for information',
        parameters: {
          type: 'object',
          properties: {
            q: { type: 'string' }
          },
          required: ['q']
        }
      },
      {
        name: 'tools_pizza_order',
        description: 'Order pizza from Domino\'s',
        parameters: {
          type: 'object',
          properties: {
            orderMode: { type: 'string' },
            size: { type: 'string' },
            crust: { type: 'string' },
            toppings: { type: 'array', items: { type: 'string' } },
            quantity: { type: 'number' },
            name: { type: 'string' },
            email: { type: 'string' },
            phone: { type: 'string' },
            address: { type: 'string' },
            notes: { type: 'string' },
            cardNumber: { type: 'string' },
            cardExpiration: { type: 'string' },
            cardCVV: { type: 'string' },
            billingZip: { type: 'string' }
          },
          required: ['orderMode', 'size', 'crust', 'toppings', 'quantity', 'name', 'email', 'phone', 'address']
        }
      }
    ]
  }
] as Tool[];

function isSimpleWebQuery(query: string): boolean {
  const normalized = query.trim();
  const webKeywords = /^(what is|who is|where is|when is|how much|price of|current|today|yesterday|news|weather|latest|recent|search for|find|lookup|info about|define|meaning of|how to|can you explain)/i;
  const complexKeywords = /analyze|summarize|write|create|generate|explain deeply|discuss|compare|contrast|opinion|argument|compose|draft|review/i;

  if (complexKeywords.test(normalized)) {
    return false;
  }

  return webKeywords.test(normalized);
}

interface ParsedQuery {
  type: 'email' | 'code' | 'web' | 'pdf' | 'calendar' | 'general';
  complexity: 'simple' | 'complex';
  params: {
    recipient?: string;
    subject?: string;
    body?: string;
    codeLanguage?: string;
    codeType?: 'simple-builtin' | 'algorithm' | 'complex';
    webIntent?: boolean;
    pdfDocs?: string[];
  };
  confidence: number;
}

function parseQuery(message: string, selectedPDFs: string[] = []): ParsedQuery {
  const normalized = message.toLowerCase().trim();
  let type: 'email' | 'code' | 'web' | 'pdf' | 'calendar' | 'general' = 'general';
  let complexity: 'simple' | 'complex' = 'complex';
  const params: any = {};
  let confidence = 0.5;

  // EMAIL DETECTION
  if (/\b(send|write|compose|draft)\b.*\b(email|mail)\b/i.test(message)) {
    type = 'email';
    confidence = 0.9;
    const toMatch = message.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const subjectMatch = message.match(/subject\s*["']([^"']+)["']|subject\s*[:=]\s*([^,;]+)/i);
    const messageMatch = message.match(/message\s*["']([^"']+)["']|message\s*[:=]\s*(.+)$/i);
    
    params.recipient = toMatch?.[0];
    params.subject = subjectMatch?.[1] || subjectMatch?.[2];
    params.body = messageMatch?.[1] || messageMatch?.[2];
    
    // Email is simple if all fields present, complex if missing any
    complexity = (params.recipient && params.subject && params.body) ? 'simple' : 'complex';
    return { type, complexity, params, confidence };
  }

  // CODE REQUEST DETECTION
  if (/\b(write|generate|code|program|function|script|python|javascript|java)\b/i.test(message)) {
    type = 'code';
    confidence = 0.85;
    
    // Detect code language
    if (/python/i.test(normalized)) params.codeLanguage = 'python';
    else if (/javascript|js/i.test(normalized)) params.codeLanguage = 'javascript';
    else if (/java/i.test(normalized) && !/javascript/i.test(normalized)) params.codeLanguage = 'java';
    else if (/c\+\+|cpp/i.test(normalized)) params.codeLanguage = 'cpp';
    else params.codeLanguage = 'python'; // default
    
    // Detect code complexity
    const simpleBuiltins = /\b(max|min|sum|find|print|sort|reverse|count|average|length|size|check if|contains)\b.*\b(list|array|string|numbers?|element)\b/i;
    const complexAlgorithms = /\b(subarray|subsequence|dynamic programming|dp|backtrack|graph|tree|dfs|bfs|dijkstra|floyd|kruskal|topological|kadane|merge sort|quick sort|heap sort|trie|segment tree|fenwick|suffix|lis|lcs|edit distance|knapsack)\b/i;
    
    if (complexAlgorithms.test(normalized)) {
      complexity = 'complex';
      params.codeType = 'algorithm';
    } else if (simpleBuiltins.test(normalized)) {
      complexity = 'simple';
      params.codeType = 'simple-builtin';
    } else {
      params.codeType = 'complex';
    }
    return { type, complexity, params, confidence };
  }

  // PDF DETECTION
  if (selectedPDFs.length > 0) {
    const pdfKeywords = /\b(pdf|document|file|attached|attachment|report|summary of this|what is it about|what is the pdf talking about|summarize this|explain this|what|who|where|when|how|which|project|topic|work on|mentioned|discussed|according to)\b/i;
    if (pdfKeywords.test(normalized)) {
      type = 'pdf';
      complexity = 'complex'; // PDF queries usually need context
      params.pdfDocs = selectedPDFs;
      confidence = 0.8;
      return { type, complexity, params, confidence };
    }
  }

  // CALENDAR DETECTION
  if (/\b(schedule|book|create)\b.*\b(meeting|event|calendar)\b/i.test(message)) {
    type = 'calendar';
    complexity = 'complex';
    confidence = 0.9;
    return { type, complexity, params, confidence };
  }

  // WEB SEARCH DETECTION
  if (isSimpleWebQuery(message)) {
    type = 'web';
    complexity = 'simple';
    params.webIntent = /search web|web search|look up online|latest news|current news|today's news|weather|stock price|live score|breaking/i.test(message);
    confidence = 0.85;
    return { type, complexity, params, confidence };
  }

  // Default: general query
  return { type: 'general', complexity: 'complex', params: {}, confidence };
}

function hasExplicitWebIntent(query: string): boolean {
  const normalized = query.trim().toLowerCase();
  return /search web|web search|look up online|latest news|current news|today's news|weather|stock price|live score|breaking/.test(normalized);
}

async function executeFunctionCall(functionName: string, toolParams: any, selectedPDFs: string[]) {
  const toolNameMap: Record<string, string> = {
    tools_email_send: 'tools.email.send',
    tools_pdf_loadFromFolder: 'tools.pdf.loadFromFolder',
    tools_pdf_load: 'tools.pdf.load',
    tools_pdf_ask: 'tools.pdf.ask',
    tools_calendar_schedule: 'tools.calendar.schedule',
    tools_web_search: 'tools.web.search',
    tools_pizza_order: 'tools.pizza.order'
  };

  if (functionName === 'tools_email_send') {
    // Validate required email fields BEFORE sending
    if (!toolParams.to || !toolParams.to.trim()) {
      throw new Error('Email recipient (to) is required. Please specify who to send the email to.');
    }
    if (!toolParams.subject || !toolParams.subject.trim()) {
      throw new Error('Email subject is required. Please provide a subject line.');
    }
    if (!toolParams.text || !toolParams.text.trim()) {
      throw new Error('Email body (message text) is required. Please provide the message content.');
    }

    if (process.env.GMAIL_EMAIL && !process.env.SMTP_FROM_EMAIL) {
      process.env.SMTP_FROM_EMAIL = process.env.GMAIL_EMAIL;
    }
    if (process.env.GMAIL_EMAIL && !process.env.SMTP_USER) {
      process.env.SMTP_USER = process.env.GMAIL_EMAIL;
    }
    if (process.env.GMAIL_PASSWORD && !process.env.SMTP_PASS) {
      process.env.SMTP_PASS = process.env.GMAIL_PASSWORD;
    }
    ensureSmtpDefaultsForGmail();

    return await sendGmailEmail({
      to: toolParams.to,
      subject: toolParams.subject,
      text: toolParams.text,
      html: toolParams.html
    });
  }

  if (!mcpClient) {
    throw new Error('MCP client not connected');
  }

  if (functionName === 'tools_pdf_ask' && (!toolParams.docIds || toolParams.docIds.length === 0) && selectedPDFs.length > 0) {
    toolParams = { ...toolParams, docIds: selectedPDFs };
  }

  const toolName = toolNameMap[functionName];
  if (!toolName) {
    throw new Error(`Unknown tool: ${functionName}`);
  }

  return await mcpClient.callTool({
    name: toolName,
    arguments: toolParams
  });
}

async function runGeminiWithTools(message: string, selectedPDFs: string[], conversationHistory?: Array<{role: string, content: string}>) {
  if (!process.env.GOOGLE_AI_API_KEY) {
    throw new Error('GOOGLE_AI_API_KEY not configured. Please check your .env file.');
  }

  const client = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  const systemPrompt = `You are a helpful AI assistant. Today is ${new Date().toLocaleDateString()}.
Be concise and helpful.
Use available tools when appropriate.

CODE REQUESTS - COMPREHENSIVE GUIDELINES:
- SIMPLE requests (find max/min/sum in list): Recommend or provide Python built-in functions (max(), min(), sum())
  Example: "find max in [1,2,3]" → suggest max() function first
- COMPLEX requests (algorithms like max subarray sum, dynamic programming, graph traversal): Provide full implementation
- KEY DISTINCTION: "find max sum" is ambiguous - clarify if they mean:
  1. "max value in array" → use max()
  2. "maximum subarray sum" → use Kadane's algorithm
- When a request mentions "subarray", "contiguous", "subsequence", or specific algorithm names → treat as complex
- Provide code examples with clear explanations of what each approach does

EMAIL RULES (CRITICAL):
- NEVER send an email without ALL three required fields: recipient (to), subject line, and message body
- If the user provides incomplete information, ALWAYS ask for the missing details
- Do NOT use defaults or make assumptions
- ALWAYS confirm the complete email details with the user before sending
- Show the recipient, subject, and message body for confirmation

For PDF questions, use tools_pdf_ask and leverage any loaded document context from the app.`;

  // Build conversation history for Gemini
  const history = [{ role: 'user', parts: [{ text: systemPrompt }] }];
  if (conversationHistory) {
    // Convert our conversation history format to Gemini format
    for (const msg of conversationHistory.slice(-10)) { // Keep last 10 messages for context
      if (msg.role === 'user') {
        history.push({ role: 'user', parts: [{ text: msg.content }] });
      } else if (msg.role === 'assistant') {
        history.push({ role: 'model', parts: [{ text: msg.content }] });
      }
    }
  }

  const modelsToTry = [selectedModel, 'gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
  let lastError: Error | null = null;

  const collectTextFromParts = (parts: any[] = []): string => {
    return parts
      .filter((part: any) => typeof part?.text === 'string' && part.text.trim().length > 0)
      .map((part: any) => part.text)
      .join('\n')
      .trim();
  };

  for (const modelName of modelsToTry) {
    try {
      console.log('[Message] Trying model:', modelName);
      const model = client.getGenerativeModel({ model: modelName });
      const chat = model.startChat({
        history: history,
        tools: toolSchemas,
        generationConfig: { temperature: 0.4 }
      });

      let result = await chat.sendMessage(message);
      const usedTools = new Set<string>([`gemini:${modelName}`]);

      for (let round = 0; round < 3; round += 1) {
        const candidate = result.response?.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const functionCall = parts.find((part: any) => part.functionCall)?.functionCall;

        if (!functionCall) {
          const text = collectTextFromParts(parts) || result.response.text();
          return { text: cleanAssistantText(text), tools: Array.from(usedTools) };
        }

        let toolParams: any = {};
        if (typeof functionCall.args === 'string') {
          toolParams = JSON.parse(functionCall.args);
        } else if (functionCall.args && typeof functionCall.args === 'object') {
          toolParams = functionCall.args;
        }

        const toolResult = await executeFunctionCall(functionCall.name, toolParams, selectedPDFs);
        usedTools.add(functionCall.name.replace(/_/g, '.'));
        result = await chat.sendMessage([
          {
            functionResponse: {
              name: functionCall.name,
              response: toolResult
            }
          }
        ]);
      }

      return { text: cleanAssistantText(result.response.text()), tools: Array.from(usedTools) };
    } catch (error) {
      lastError = error as Error;
      console.log('[Message] Model', modelName, 'failed:', (error as Error).message);
    }
  }

  throw lastError || new Error('All models failed to generate a response');
}

async function startMCPServer() {
  if (serverProcess) {
    console.log('Restarting existing MCP server...');
    serverProcess.kill();
    serverProcess = null;
  }

  return new Promise<ChildProcess>((resolve, reject) => {
    const projectRoot = path.join(__dirname, '../../..');
    const compiledServerPath = path.join(projectRoot, 'dist/src/server.js');
    const sourceServerPath = path.join(projectRoot, 'src/server.ts');

    const useCompiledServer = existsSync(compiledServerPath);
    const command = useCompiledServer ? 'node' : 'npx';
    const args = useCompiledServer ? [compiledServerPath] : ['tsx', sourceServerPath];

    const serverPath = useCompiledServer ? compiledServerPath : sourceServerPath;
    console.log('Starting MCP server at:', serverPath);

    serverProcess = spawn(command, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env },
      cwd: projectRoot,
    });

    serverProcess.stderr?.on('data', (data) => {
      console.error('Server stderr:', data.toString());
    });

    setTimeout(() => resolve(serverProcess!), 800);
  });
}

async function setupMCPClient() {
  try {
    if (mcpClient) {
      try { await mcpClient.close(); } catch { /* ignore */ }
      mcpClient = null;
    }

    console.log('Connecting to MCP server...');
    
    mcpClient = new Client({
      name: 'electron-ui',
      version: '1.0.0',
    });

    await startMCPServer();

    const projectRoot = path.join(__dirname, '../../..');
    const compiledServerPath = path.join(projectRoot, 'dist/src/server.js');
    const useCompiledServer = existsSync(compiledServerPath);

    const transport = new StdioClientTransport({
      command: useCompiledServer ? 'node' : 'npx',
      args: useCompiledServer ? [compiledServerPath] : ['tsx', path.join(projectRoot, 'src/server.ts')],
    });

    await mcpClient.connect(transport);
    console.log('Connected to MCP server');
    return true;
  } catch (error) {
    console.error('Failed to connect to MCP server:', error);
    return false;
  }
}

function createWindow() {
  let preloadPath = path.join(__dirname, 'preload.js');
  
  // In development, preload might be elsewhere
  if (!existsSync(preloadPath)) {
    console.warn(`Preload not found at ${preloadPath}, checking alternative paths...`);
    const altPath = path.join(__dirname, '..', 'electron', 'preload.js');
    if (existsSync(altPath)) {
      preloadPath = altPath;
      console.log(`Found preload at alternate path: ${preloadPath}`);
    } else {
      console.error(`Preload script not found. Expected at: ${preloadPath}`);
    }
  } else {
    console.log(`Preload found at: ${preloadPath}`);
  }
  
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: preloadPath,
      sandbox: true,
    },
  });

  const projectRoot = path.join(__dirname, '../../..');
  const rendererIndexPath = path.join(projectRoot, 'dist/renderer/index.html');
  const devServerUrl = 'http://localhost:3001';
  const hasBuiltRenderer = existsSync(rendererIndexPath);

  if (hasBuiltRenderer) {
    console.log('Loading built renderer at:', rendererIndexPath);
    mainWindow.loadFile(rendererIndexPath);
  } else {
    console.log('Built renderer not found, falling back to dev server:', devServerUrl);
    mainWindow.loadURL(devServerUrl);
  }

  const isUsingDevServer = !hasBuiltRenderer;

  // Set CSP header for the active loading mode
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'",
          isUsingDevServer
            ? "script-src 'self' 'unsafe-inline' http://localhost:3001"
            : "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: https:",
          isUsingDevServer
            ? "connect-src 'self' http://localhost:3001 ws://localhost:3001 ws://localhost:3000 http://localhost:3000"
            : "connect-src 'self'",
          'font-src \'self\''
        ].join(';')
      }
    });
  });

  // Always open dev tools for debugging
  mainWindow.webContents.openDevTools();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers

// Get available models and their pricing
ipcMain.handle('get-models', async () => {
  try {
    if (!process.env.GOOGLE_AI_API_KEY) {
      return {
        success: false,
        error: 'GOOGLE_AI_API_KEY not configured'
      };
    }

    const client = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
    
    // Fetch available models from Google API
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + process.env.GOOGLE_AI_API_KEY);
    const data = await response.json() as any;

    // Filter and map models with pricing info
    const models = (data.models || [])
      .filter((m: any) => m.name && m.name.includes('gemini'))
      .map((m: any) => ({
      id: m.name.split('/').pop(),
      name: m.displayName,
      description: m.description,
      inputTokenPrice: m.inputTokenPrice || 0,  // Price per 1M tokens
      outputTokenPrice: m.outputTokenPrice || 0,
      supportedGenerationMethods: m.supportedGenerationMethods,
      maxTokens: m.outputTokenLimit
      }))
      .filter((m: any) => supportedModelIds.has(m.id));

    // Add pricing info if not available from API
    const modelsWithPricing = models.map((m: any) => {
      const pricing: { [key: string]: { input: number; output: number } } = {
        'gemini-2.5-flash': { input: 0.075, output: 0.3 },
        'gemini-2.5-pro': { input: 1.5, output: 6.0 },
        'gemini-pro': { input: 0.5, output: 1.0 }
      };
      
      const price = pricing[m.id];
      if (price) {
        m.inputTokenPrice = price.input;
        m.outputTokenPrice = price.output;
      }
      return m;
    });

    const modelIds = modelsWithPricing.map((m: any) => m.id);
    selectedModel = normalizeSelectedModel(selectedModel);

    console.log('[Models] Found', modelsWithPricing.length, 'available models');
    return {
      success: true,
      models: modelsWithPricing,
      selectedModel
    };
  } catch (error) {
    console.error('Get models error:', error);
    
    // Fallback: return known models
    const fallbackModels = [
      {
        id: 'gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        description: 'Fast and efficient model for most tasks.',
        inputTokenPrice: 0.075,
        outputTokenPrice: 0.3,
        maxTokens: 1000000
      },
      {
        id: 'gemini-2.5-pro',
        name: 'Gemini 2.5 Pro',
        description: 'Advanced model for complex tasks. Uses more credits.',
        inputTokenPrice: 1.5,
        outputTokenPrice: 6.0,
        maxTokens: 2000000
      }
    ];

    return {
      success: true,
      models: fallbackModels,
      selectedModel: normalizeSelectedModel(selectedModel),
      note: 'Using fallback model list'
    };
  }
});

// Set selected model
ipcMain.handle('set-model', async (event, modelId: string) => {
  try {
    selectedModel = normalizeSelectedModel(modelId);
    console.log('[Models] Selected model:', selectedModel);
    return {
      success: true,
      selectedModel
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('set-auth-config', async (event, config: {
  gmailEmail?: string;
  gmailPassword?: string;
  calendarId?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleRefreshToken?: string;
  googleRedirectUri?: string;
}) => {
  try {
    applyRuntimeAuthConfig(config || {});
    // Re-setup MCP client and server to refresh environment variables in child process
    await setupMCPClient();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('start-google-sso', async (event, config: {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  calendarId?: string;
}) => {
  try {
    void startGoogleSsoFlow(config || { clientId: '', clientSecret: '' });
    return {
      success: true,
      message: 'Google sign-in launched in your browser.'
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message,
    };
  }
});

ipcMain.handle('get-google-sso-status', async () => {
  return {
    success: true,
    status: googleSsoStatus,
  };
});

ipcMain.handle('reset-google-sso', async () => {
  try {
    resetGoogleSsoRuntimeState();
    return {
      success: true,
      message: 'Google SSO runtime state cleared.',
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message,
    };
  }
});

ipcMain.handle('send-message', async (event, payload: { message: string; selectedPDFs?: string[] } | string) => {
  try {
    const request = typeof payload === 'string' ? { message: payload, selectedPDFs: [] as string[] } : payload;
    const message = request.message;
    const selectedPDFs = request.selectedPDFs || [];

    conversationHistory.push({ role: 'user', content: message });

    // UNIFIED QUERY PARSING - Single pass analysis
    const parsed = parseQuery(message, selectedPDFs);
    console.log(`[Query Parser] Type: ${parsed.type}, Complexity: ${parsed.complexity}, Confidence: ${parsed.confidence}`);

    // ROUTE BASED ON PARSED QUERY TYPE
    
    // EMAIL HANDLING
    if (parsed.type === 'email') {
      if (parsed.complexity === 'simple' && parsed.params.recipient && parsed.params.subject && parsed.params.body) {
        // All fields present - send directly
        if (process.env.GMAIL_EMAIL && !process.env.SMTP_FROM_EMAIL) process.env.SMTP_FROM_EMAIL = process.env.GMAIL_EMAIL;
        if (process.env.GMAIL_EMAIL && !process.env.SMTP_USER) process.env.SMTP_USER = process.env.GMAIL_EMAIL;
        if (process.env.GMAIL_PASSWORD && !process.env.SMTP_PASS) process.env.SMTP_PASS = process.env.GMAIL_PASSWORD;
        ensureSmtpDefaultsForGmail();

        await sendGmailEmail({
          to: parsed.params.recipient,
          subject: parsed.params.subject,
          text: parsed.params.body,
        });

        const ok = `Email sent to ${parsed.params.recipient} with subject "${parsed.params.subject}".`;
        conversationHistory.push({ role: 'assistant', content: ok });
        return { success: true, response: ok, tools: ['email-send'], tool: 'email-send' };
      } else {
        // Missing fields - use Gemini to ask
        const geminiEmail = await runGeminiWithTools(message, selectedPDFs, conversationHistory);
        conversationHistory.push({ role: 'assistant', content: geminiEmail.text });
        return {
          success: true,
          response: geminiEmail.text,
          tools: geminiEmail.tools,
          tool: geminiEmail.tools[0] || 'gemini'
        };
      }
    }

    // CODE HANDLING - Let Gemini handle all code requests (simple and complex)
    if (parsed.type === 'code') {
      console.log(`[Code Request] Complexity: ${parsed.complexity}, Type: ${parsed.params.codeType}`);
      const geminiCode = await runGeminiWithTools(message, selectedPDFs, conversationHistory);
      conversationHistory.push({ role: 'assistant', content: geminiCode.text });
      return {
        success: true,
        response: geminiCode.text,
        tools: geminiCode.tools,
        tool: geminiCode.tools[0] || 'gemini'
      };
    }

    // PDF HANDLING
    if (parsed.type === 'pdf') {
      console.log('[Message] Using PDF question answering for query:', message);
      if (!mcpClient) {
        throw new Error('MCP client not connected');
      }

      const result = await mcpClient.callTool({
        name: 'tools.pdf.ask',
        arguments: {
          question: message,
          docIds: selectedPDFs
        }
      });

      const payloadText = (result as any).content?.[0]?.text || '';
      let pdfParsed: any = null;
      try {
        pdfParsed = JSON.parse(payloadText);
      } catch {
        pdfParsed = null;
      }

      const text = pdfParsed?.answer || payloadText || 'No PDF answer available.';
      const cleanText = cleanAssistantText(text);

      conversationHistory.push({ role: 'assistant', content: cleanText });
      return {
        success: true,
        response: cleanText,
        tools: ['pdf-ask'],
        tool: 'pdf-ask'
      };
    }

    // CALENDAR HANDLING
    if (parsed.type === 'calendar') {
      const geminiCalendar = await runGeminiWithTools(message, selectedPDFs, conversationHistory);
      conversationHistory.push({ role: 'assistant', content: geminiCalendar.text });
      return {
        success: true,
        response: geminiCalendar.text,
        tools: geminiCalendar.tools,
        tool: geminiCalendar.tools[0] || 'gemini'
      };
    }

    // WEB SEARCH HANDLING
    if (parsed.type === 'web') {
      console.log('[Message] Using web search for query:', message);

      const forceWebSearch = parsed.params.webIntent || requiresLiveWebData(message);
      if (!forceWebSearch) {
        const factAnswer = await runGeminiFactAnswer(message);
        if (factAnswer && !/^NEED_WEB_SEARCH\s*$/i.test(factAnswer.text) && !looksUncertainAnswer(factAnswer.text)) {
          conversationHistory.push({ role: 'assistant', content: factAnswer.text });
          return {
            success: true,
            response: factAnswer.text,
            tools: [`gemini:${factAnswer.model}`],
            tool: `gemini:${factAnswer.model}`
          };
        }
      }

      if (!mcpClient) {
        throw new Error('MCP client not connected');
      }

      const result = await mcpClient.callTool({
        name: 'tools.web.search',
        arguments: { q: message }
      });

      const payloadText = (result as any).content?.[0]?.text || '';
      let webParsed: any = null;
      try {
        webParsed = JSON.parse(payloadText);
      } catch {
        webParsed = null;
      }

      const results = Array.isArray(webParsed?.results) ? webParsed.results : [];
      const synthesized = await synthesizeWebResultsAnswer(message, results);
      const text = synthesized || (results.length > 0
        ? buildSingleWebAnswer(results)
        : (payloadText || 'No web results found.'));
      const cleanText = cleanAssistantText(text);

      conversationHistory.push({ role: 'assistant', content: cleanText });
      return {
        success: true,
        response: cleanText,
        tools: synthesized ? ['web-search', 'gemini-web-synthesis'] : ['web-search'],
        tool: 'web-search'
      };
    }

    // GENERAL/FALLBACK - Use Gemini
    console.log('[Message] Processing query with Gemini tool-calling:', message);
    const geminiResult = await runGeminiWithTools(message, selectedPDFs, conversationHistory);

    conversationHistory.push({ role: 'assistant', content: geminiResult.text });

    return {
      success: true,
      response: geminiResult.text,
      tools: geminiResult.tools,
      tool: geminiResult.tools[0] || 'gemini'
    };
  } catch (error) {
    console.error('Send message error:', error);
    return {
      success: false,
      error: formatToolError(error)
    };
  }
});

ipcMain.handle('upload-pdfs', async (event, files: Array<{ name: string; data: string }>) => {
  try {
    if (files.length > 5) {
      throw new Error('Maximum 5 PDFs allowed');
    }

    const uploadedPdfs = [];
    for (const file of files) {
      if (!mcpClient) {
        throw new Error('MCP client not connected');
      }

      // Call the PDF ingestion tool
      const result = await mcpClient.callTool({
        name: 'tools.pdf.load',
        arguments: {
          docId: file.name.replace('.pdf', ''),
          base64: file.data
        }
      });

      uploadedPdfs.push({
        name: file.name,
        docId: file.name.replace('.pdf', ''),
        status: 'loaded'
      });
    }

    return {
      success: true,
      pdfs: uploadedPdfs
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('ask-pdf', async (event, question: string, docIds: string[]) => {
  try {
    if (!mcpClient) {
      throw new Error('MCP client not connected');
    }

    const result = await mcpClient.callTool({
      name: 'tools.pdf.ask',
      arguments: {
        question,
        docIds
      }
    });

    return {
      success: true,
      answer: (result as any).content?.[0]?.text || 'No answer available'
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('send-email', async (event, emailData) => {
  try {
    const { to, subject, message, text, html } = emailData;
    const bodyText = message || text || '';

    if (!to || !subject || (!bodyText && !html)) {
      throw new Error('Missing to, subject, or message/text');
    }

    // Support both the provider's SMTP/OAuth env vars and the legacy Gmail names
    if (process.env.GMAIL_EMAIL && !process.env.SMTP_FROM_EMAIL) {
      process.env.SMTP_FROM_EMAIL = process.env.GMAIL_EMAIL;
    }
    if (process.env.GMAIL_EMAIL && !process.env.SMTP_USER) {
      process.env.SMTP_USER = process.env.GMAIL_EMAIL;
    }
    if (process.env.GMAIL_PASSWORD && !process.env.SMTP_PASS) {
      process.env.SMTP_PASS = process.env.GMAIL_PASSWORD;
    }
    ensureSmtpDefaultsForGmail();

    const result = await sendGmailEmail({
      to,
      subject,
      text: bodyText,
      html
    });

    return {
      success: true,
      method: 'gmail',
      messageId: result.messageId
    };
  } catch (error) {
    console.error('[Email] Send error:', error);
    return {
      success: false,
      error: formatToolError(error)
    };
  }
});

ipcMain.handle('schedule-event', async (event, eventData) => {
  try {
    if (!mcpClient) {
      throw new Error('MCP client not connected');
    }

    await mcpClient.callTool({
      name: 'tools.calendar.schedule',
      arguments: eventData
    });

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('web-search', async (event, query: string) => {
  try {
    if (!mcpClient) {
      throw new Error('MCP client not connected');
    }

    const result = await mcpClient.callTool({
      name: 'tools.web.search',
      arguments: { q: query }
    });

    return {
      success: true,
      results: (result as any).content
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

ipcMain.handle('order-pizza', async (event, orderData) => {
  try {
    if (!mcpClient) {
      throw new Error('MCP client not connected');
    }

    const result = await mcpClient.callTool({
      name: 'tools.pizza.order',
      arguments: orderData
    });

    return {
      success: true,
      result: (result as any).content?.[0]?.text
    };
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    };
  }
});

app.on('ready', async () => {
  // Setup MCP client first
  const connected = await setupMCPClient();
  if (!connected) {
    console.error('Failed to setup MCP client');
  }

  createWindow();

  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
  
  if (serverProcess) {
    serverProcess.kill();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
