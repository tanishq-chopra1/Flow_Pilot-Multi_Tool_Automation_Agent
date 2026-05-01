import React, { useState, useRef, useEffect } from 'react';
import './App.css';
import ChatInterface from './components/ChatInterface';
import PDFUploadArea from './components/PDFUploadArea';
import PDFViewer from './components/PDFViewer';
import Settings from './components/Settings';
import ConversationHistory from './components/ConversationHistory';
import SetupWizard from './components/SetupWizard';
import AuthModal from './components/AuthModal';
import { ModelSelector } from './components/ModelSelector';
import { ModelIcon, HistoryIcon, PDFIcon } from './components/Icons';
import logoNoBg from './assets/flowpilot-logo-clean.png';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolsUsed?: string[];
  isLoading?: boolean;
};

type ConversationSession = {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  messages: ChatMessage[];
};

const createWelcomeMessage = (): ChatMessage => ({
  id: crypto.randomUUID(),
  role: 'assistant',
  content: 'Hello! I\'m your personal AI Assistant. I can help you with emails, PDFs, Calendar schedulings, web search, pizza ordering, and more. How can I assist you today?',
  timestamp: new Date(),
});

const createSessionTitle = (messages: ChatMessage[]): string => {
  const firstUser = messages.find((m) => m.role === 'user' && m.content.trim().length > 0);
  if (!firstUser) return 'New Chat';
  const t = firstUser.content.trim();
  return t.length > 45 ? `${t.slice(0, 45)}...` : t;
};

function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [showPDFPanel, setShowPDFPanel] = useState(false);
  const [uploadedPDFs, setUploadedPDFs] = useState<Array<{ name: string; docId: string }>>([]);
  const [selectedPDFs, setSelectedPDFs] = useState<string[]>([]);
  const [conversationSessions, setConversationSessions] = useState<ConversationSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [showHistory, setShowHistory] = useState(false);
  const [setupCompleted, setSetupCompleted] = useState(false);
  const [hasGmailConfig, setHasGmailConfig] = useState(false);
  const [hasCalendarConfig, setHasCalendarConfig] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState<'gmail' | 'calendar' | null>(null);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const chatRef = useRef<{ scrollToMessage: (messageId: string) => void }>(null);

  // Check setup status on mount
  useEffect(() => {
    const isSetupCompleted = localStorage.getItem('flowPilot_setupCompleted') === 'true';
    const gmailEmail = localStorage.getItem('flowPilot_gmailEmail');
    const gmailPassword = localStorage.getItem('flowPilot_gmailPassword');
    const calendarId = localStorage.getItem('flowPilot_calendarId');
    const googleClientId = localStorage.getItem('flowPilot_googleClientId');
    const googleClientSecret = localStorage.getItem('flowPilot_googleClientSecret');
    const googleRefreshToken = localStorage.getItem('flowPilot_googleRefreshToken');
    const googleRedirectUri = localStorage.getItem('flowPilot_googleRedirectUri');
    const hasGmail = gmailEmail !== null;
    const hasCalendar = calendarId !== null;
    const savedSessions = localStorage.getItem('flowPilot_conversationSessions');
    const savedActiveSessionId = localStorage.getItem('flowPilot_activeSessionId');
    
    setSetupCompleted(isSetupCompleted);
    setHasGmailConfig(hasGmail);
    setHasCalendarConfig(hasCalendar);

    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions) as Array<ConversationSession & {
          createdAt: string;
          updatedAt: string;
          messages: Array<ChatMessage & { timestamp: string }>;
        }>;

        const sessions = parsed.map((session) => ({
          ...session,
          createdAt: new Date(session.createdAt),
          updatedAt: new Date(session.updatedAt),
          messages: (session.messages || []).map((m) => ({
            ...m,
            timestamp: new Date(m.timestamp),
          })),
        }));

        setConversationSessions(sessions);

        const active = sessions.find((s) => s.id === savedActiveSessionId) || sessions[0];
        if (active) {
          setActiveSessionId(active.id);
          setChatMessages(active.messages.length ? active.messages : [createWelcomeMessage()]);
        }
      } catch {
        localStorage.removeItem('flowPilot_conversationSessions');
      }
    } else {
      const legacyHistory = localStorage.getItem('flowPilot_conversationHistory');
      if (legacyHistory) {
        try {
          const parsed = JSON.parse(legacyHistory) as Array<ChatMessage & { timestamp: string }>;
          const legacyMessages = parsed.map((item) => ({
            ...item,
            timestamp: new Date(item.timestamp)
          }));

          const now = new Date();
          const migrated: ConversationSession = {
            id: crypto.randomUUID(),
            title: createSessionTitle(legacyMessages),
            createdAt: now,
            updatedAt: now,
            messages: legacyMessages.length ? legacyMessages : [createWelcomeMessage()],
          };

          setConversationSessions([migrated]);
          setActiveSessionId(migrated.id);
          setChatMessages(migrated.messages);
          localStorage.removeItem('flowPilot_conversationHistory');
        } catch {
          localStorage.removeItem('flowPilot_conversationHistory');
        }
      }
    }

    // Load theme preference
    const savedTheme = (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
    setTheme(savedTheme);

    // Push local auth settings into Electron runtime so providers can use them.
    (window as any).api?.setAuthConfig?.({
      gmailEmail: gmailEmail || undefined,
      gmailPassword: gmailPassword || undefined,
      calendarId: calendarId || undefined,
      googleClientId: googleClientId || undefined,
      googleClientSecret: googleClientSecret || undefined,
      googleRefreshToken: googleRefreshToken || undefined,
      googleRedirectUri: googleRedirectUri || undefined,
    });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (conversationSessions.length > 0) {
      localStorage.setItem('flowPilot_conversationSessions', JSON.stringify(conversationSessions));
    } else {
      localStorage.removeItem('flowPilot_conversationSessions');
    }
  }, [conversationSessions]);

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem('flowPilot_activeSessionId', activeSessionId);
    } else {
      localStorage.removeItem('flowPilot_activeSessionId');
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (!activeSessionId) return;

    setConversationSessions((prev) =>
      prev.map((session) =>
        session.id === activeSessionId
          ? {
              ...session,
              messages: chatMessages,
              title: createSessionTitle(chatMessages),
              updatedAt: new Date(),
            }
          : session
      )
    );
  }, [chatMessages, activeSessionId]);

  useEffect(() => {
    if (!activeSessionId && setupCompleted) {
      const now = new Date();
      const newSession: ConversationSession = {
        id: crypto.randomUUID(),
        title: 'New Chat',
        createdAt: now,
        updatedAt: now,
        messages: [createWelcomeMessage()],
      };
      setConversationSessions([newSession]);
      setActiveSessionId(newSession.id);
      setChatMessages(newSession.messages);
    }
  }, [activeSessionId, setupCompleted]);

  const handleSetupComplete = (config: { apiKey: string; gmailEmail?: string; gmailPassword?: string; calendarId?: string }) => {
    setSetupCompleted(true);
    if (config.gmailEmail) setHasGmailConfig(true);
    if (config.calendarId) setHasCalendarConfig(true);
    localStorage.setItem('flowPilot_apiKey', config.apiKey);

    (window as any).api?.setAuthConfig?.({
      gmailEmail: config.gmailEmail,
      gmailPassword: config.gmailPassword,
      calendarId: config.calendarId,
    });
  };

  const handleGmailAccess = () => {
    if (!hasGmailConfig) {
      setShowAuthModal('gmail');
    }
  };

  const handleCalendarAccess = () => {
    if (!hasCalendarConfig) {
      setShowAuthModal('calendar');
    }
  };

  const handleAuthSetupFromModal = () => {
    setShowAuthModal(null);
    // User can add auth details through Settings
  };

  const handlePDFsUploaded = (pdfs: Array<{ name: string; docId: string }>) => {
    setUploadedPDFs(prev => {
      const combined = [...prev, ...pdfs];
      if (combined.length > 5) {
        alert('Maximum 5 PDFs allowed. Removed oldest PDFs.');
        return combined.slice(-5);
      }
      return combined;
    });
    setShowPDFPanel(true);
  };

  const removePDF = (docId: string) => {
    setUploadedPDFs(prev => prev.filter(p => p.docId !== docId));
    setSelectedPDFs(prev => prev.filter(id => id !== docId));
  };

  const togglePDFSelection = (docId: string) => {
    setSelectedPDFs(prev =>
      prev.includes(docId)
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  const addToHistory = () => {
    // Session state is synchronized from chatMessages.
  };

  const handleSessionSelect = (sessionId: string) => {
    const session = conversationSessions.find((s) => s.id === sessionId);
    if (!session) return;
    setActiveSessionId(sessionId);
    setChatMessages(session.messages.length ? session.messages : [createWelcomeMessage()]);
  };

  const handleNewSession = () => {
    const now = new Date();
    const newSession: ConversationSession = {
      id: crypto.randomUUID(),
      title: 'New Chat',
      createdAt: now,
      updatedAt: now,
      messages: [createWelcomeMessage()],
    };

    setConversationSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setChatMessages(newSession.messages);
  };

  const handleDeleteSession = (sessionId: string) => {
    const confirmed = window.confirm('Delete this chat session? This cannot be undone.');
    if (!confirmed) return;

    setConversationSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== sessionId);

      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          const next = remaining[0];
          setActiveSessionId(next.id);
          setChatMessages(next.messages.length ? next.messages : [createWelcomeMessage()]);
        } else {
          const now = new Date();
          const newSession: ConversationSession = {
            id: crypto.randomUUID(),
            title: 'New Chat',
            createdAt: now,
            updatedAt: now,
            messages: [createWelcomeMessage()],
          };
          setActiveSessionId(newSession.id);
          setChatMessages(newSession.messages);
          return [newSession];
        }
      }

      return remaining;
    });
  };

  // Show setup wizard if not completed
  if (!setupCompleted) {
    return <SetupWizard onSetupComplete={handleSetupComplete} />;
  }

  return (
    <div className={`app theme-${theme}`}>
      <header className="app-header">
        <div className="header-logo">
          <img src={logoNoBg} alt="Flow Pilot" className="brand-logo-img" />
        </div>
        <div className="header-controls">
          <button 
            className="btn-icon"
            onClick={() => setShowModelSelector(true)}
            title="Select AI Model"
          >
            <ModelIcon size={20} />
          </button>
          <button 
            className={`btn-icon ${showHistory ? 'active' : ''}`}
            onClick={() => setShowHistory(!showHistory)}
            title="Conversation history"
          >
            <HistoryIcon size={20} />
          </button>
          <button 
            className={`btn-icon ${showPDFPanel ? 'active' : ''}`}
            onClick={() => setShowPDFPanel(!showPDFPanel)}
            title="PDF management"
          >
            <PDFIcon size={20} />
          </button>
          <Settings 
            theme={theme} 
            onThemeChange={setTheme}
            hasGmailConfig={hasGmailConfig}
            hasCalendarConfig={hasCalendarConfig}
            onGmailConfigChange={setHasGmailConfig}
            onCalendarConfigChange={setHasCalendarConfig}
          />
        </div>
      </header>

      <div className="app-container">
        {showHistory && (
          <aside className="sidebar history-sidebar">
            <ConversationHistory
              sessions={conversationSessions}
              activeSessionId={activeSessionId}
              onSelectSession={handleSessionSelect}
              onNewSession={handleNewSession}
              onDeleteSession={handleDeleteSession}
            />
          </aside>
        )}

        <main className="main-content">
          <ChatInterface
            ref={chatRef}
            selectedPDFs={selectedPDFs}
            messages={chatMessages}
            onMessagesChange={setChatMessages}
            onMessageSent={addToHistory}
            onGmailAccess={handleGmailAccess}
            onCalendarAccess={handleCalendarAccess}
          />
        </main>

        {showPDFPanel && (
          <aside className="sidebar pdf-sidebar">
            <div className="pdf-panel">
              <h3>PDF Documents</h3>
              <PDFUploadArea onPDFsUploaded={handlePDFsUploaded} />
              
              {uploadedPDFs.length > 0 && (
                <div className="pdf-list">
                  <h4>Loaded PDFs ({uploadedPDFs.length}/5)</h4>
                  {uploadedPDFs.map(pdf => (
                    <div key={pdf.docId} className="pdf-item">
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedPDFs.includes(pdf.docId)}
                          onChange={() => togglePDFSelection(pdf.docId)}
                        />
                        <span>{pdf.name}</span>
                      </label>
                      <button 
                        className="btn-remove"
                        onClick={() => removePDF(pdf.docId)}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedPDFs.length > 0 && (
              <PDFViewer docIds={selectedPDFs} />
            )}
          </aside>
        )}

        {/* Auth Modal */}
        {showAuthModal && (
          <AuthModal
            feature={showAuthModal}
            onSetupClick={handleAuthSetupFromModal}
            onDismiss={() => setShowAuthModal(null)}
          />
        )}
      </div>

      {/* Model Selector Modal */}
      <ModelSelector 
        isOpen={showModelSelector}
        onClose={() => setShowModelSelector(false)}
        onModelSelected={() => setShowModelSelector(false)}
      />
    </div>
  );
}

export default App;
