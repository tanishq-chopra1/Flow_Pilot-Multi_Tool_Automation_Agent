import React from 'react';
import { CloseIcon } from './Icons';

interface HistoryItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolsUsed?: string[];
}

interface ConversationSession {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  messages: HistoryItem[];
}

interface ConversationHistoryProps {
  sessions: ConversationSession[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
}

const ConversationHistory: React.FC<ConversationHistoryProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession
}) => {
  const sessionsByDate = sessions.reduce((acc, session) => {
    const dateKey = session.updatedAt.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(session);
    return acc;
  }, {} as Record<string, ConversationSession[]>);

  const sortedDateEntries = Object.entries(sessionsByDate).sort((a, b) => {
    const aLatest = Math.max(...a[1].map((s) => s.updatedAt.getTime()));
    const bLatest = Math.max(...b[1].map((s) => s.updatedAt.getTime()));
    return bLatest - aLatest;
  });

  return (
    <div className="conversation-history">
      <h3>Conversation History</h3>
      <button type="button" className="history-new-chat" onClick={onNewSession}>
        + New Chat
      </button>

      {sessions.length === 0 ? (
        <p className="empty-history">No conversations yet</p>
      ) : (
        <div className="history-list">
          {sortedDateEntries.map(([date, dateSessions]) => (
            <div key={date} className="history-date-group">
              <div className="history-date-label">{date}</div>
              {dateSessions
                .slice()
                .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
                .map((session) => {
                const lastMessage = session.messages[session.messages.length - 1];
                const preview = (lastMessage?.content || 'No messages yet').slice(0, 90);

                return (
                  <div key={session.id} className={`history-row ${activeSessionId === session.id ? 'active' : ''}`}>
                    <button
                      type="button"
                      className={`history-item history-session ${activeSessionId === session.id ? 'active' : ''}`}
                      onClick={() => onSelectSession(session.id)}
                    >
                      <div className="history-content">
                        <p className="history-text">{session.title}</p>
                        <small className="history-subtext">{preview}{preview.length >= 90 ? '...' : ''}</small>
                        <small className="history-time">
                          Created: {session.createdAt.toLocaleDateString([], { month: 'short', day: 'numeric' })} {session.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {session.messages.length} msgs
                        </small>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="history-delete-btn"
                      title="Delete chat"
                      aria-label="Delete chat"
                      onClick={() => onDeleteSession(session.id)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConversationHistory;
