import React from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolsUsed?: string[];
  isLoading?: boolean;
}

interface MessageListProps {
  messages: Message[];
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, idx) => {
    const boldMatch = part.match(/^\*\*([^*]+)\*\*$/);
    if (boldMatch) {
      return <strong key={`b-${idx}`}>{boldMatch[1]}</strong>;
    }
    return <React.Fragment key={`t-${idx}`}>{part}</React.Fragment>;
  });
}

function renderMessageContent(content: string): React.ReactNode {
  // Split content by code blocks (triple backticks)
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
  const parts: Array<{ type: 'code' | 'text'; content: string; language?: string }> = [];
  
  let lastIndex = 0;
  let match;
  
  while ((match = codeBlockRegex.exec(content)) !== null) {
    // Add text before code block
    if (match.index > lastIndex) {
      const textBefore = content.substring(lastIndex, match.index);
      if (textBefore.trim()) {
        parts.push({ type: 'text', content: textBefore });
      }
    }
    
    // Add code block
    const language = match[1] || 'text';
    const code = match[2];
    parts.push({ type: 'code', content: code, language });
    
    lastIndex = match.index + match[0].length;
  }
  
  // Add remaining text
  if (lastIndex < content.length) {
    const textAfter = content.substring(lastIndex);
    if (textAfter.trim()) {
      parts.push({ type: 'text', content: textAfter });
    }
  }
  
  // If no code blocks found, treat entire content as text
  if (parts.length === 0) {
    parts.push({ type: 'text', content });
  }
  
  return parts.map((part, partIdx) => {
    if (part.type === 'code') {
      return (
        <div key={`code-${partIdx}`} className="message-code-block">
          {part.language && <div className="code-language">{part.language}</div>}
          <pre><code>{part.content.trim()}</code></pre>
        </div>
      );
    }
    
    // Text rendering
    const lines = part.content.split('\n');
    return (
      <div key={`text-${partIdx}`} className="message-text-block">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={`line-${idx}`} className="message-line-spacer" />;
          }

          const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
          if (bulletMatch) {
            return (
              <div key={`line-${idx}`} className="message-bullet-row">
                <span className="message-bullet-dot">•</span>
                <span>{renderInlineFormatting(bulletMatch[1])}</span>
              </div>
            );
          }

          return (
            <div key={`line-${idx}`} className="message-line">
              {renderInlineFormatting(line)}
            </div>
          );
        })}
      </div>
    );
  });
}

const MessageList: React.FC<MessageListProps> = ({ messages }) => {
  return (
    <div className="message-list">
      {messages.map(message => (
        <div key={message.id} id={`message-${message.id}`} className={`message message-${message.role}`}>
          <div className="message-header">
            <span className="message-role">
              {message.role === 'user' ? '👤 You' : '🤖 Assistant'}
            </span>
            <span className="message-time">
              {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className={`message-content ${message.isLoading ? 'loading' : ''}`}>
            {message.isLoading && <span className="loading-spinner">⟳</span>}
            {renderMessageContent(message.content)}
          </div>
          {message.toolsUsed && message.toolsUsed.length > 0 && (
            <div className="message-tools">
              Tools used: {message.toolsUsed.join(', ')}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default MessageList;
