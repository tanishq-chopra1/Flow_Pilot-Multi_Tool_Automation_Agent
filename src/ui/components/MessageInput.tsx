import React, { useState, useRef } from 'react';

interface MessageInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  selectedPDFs: string[];
}

const MessageInput: React.FC<MessageInputProps> = ({ onSend, isLoading, selectedPDFs }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSend(input.trim());
      setInput('');
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  };

  return (
    <form className="message-input-form" onSubmit={handleSubmit}>
      <div className="input-wrapper">
        <textarea
          ref={inputRef}
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={
            selectedPDFs.length > 0
              ? `Ask about your PDFs... (${selectedPDFs.length} selected)`
              : 'Type your message... (Shift+Enter for new line)'
          }
          disabled={isLoading}
          className="message-input"
          rows={1}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="send-button"
          title="Send message (Enter)"
        >
          {isLoading ? '⟳' : '➤'}
        </button>
      </div>
      <div className="input-hints">
        <small>💡 Tips: Type naturally, use @ to mention features, ask questions about PDFs</small>
      </div>
    </form>
  );
};

export default MessageInput;
