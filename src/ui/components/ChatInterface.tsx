import React, { useState, useRef, useEffect, forwardRef } from 'react';
import MessageList from './MessageList';
import MessageInput from './MessageInput';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolsUsed?: string[];
  isLoading?: boolean;
}

interface ChatInterfaceProps {
  selectedPDFs: string[];
  messages: Message[];
  onMessagesChange: (messages: Message[]) => void;
  onMessageSent: (role: 'user' | 'assistant', content: string, id: string, toolsUsed?: string[]) => void;
  onGmailAccess: () => void;
  onCalendarAccess: () => void;
}

const ChatInterface = forwardRef<
  { scrollToMessage: (messageId: string) => void },
  ChatInterfaceProps
>(({ selectedPDFs, messages, onMessagesChange, onMessageSent, onGmailAccess, onCalendarAccess }, ref) => {
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Expose addMessage method to parent
  React.useImperativeHandle(ref, () => ({
    scrollToMessage: (messageId: string) => {
      const element = document.getElementById(`message-${messageId}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }));

  const handleSendMessage = async (message: string) => {
    setIsLoading(true);

    // Add user message
    const userMessageId = crypto.randomUUID();
    const userMessage: Message = {
      id: userMessageId,
      role: 'user',
      content: message,
      timestamp: new Date(),
    };
    onMessagesChange([...messages, userMessage]);

    // Add loading message
    const assistantMessageId = crypto.randomUUID();
    const loadingMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: 'Thinking...',
      timestamp: new Date(),
      isLoading: true,
    };
    onMessagesChange([...messages, userMessage, loadingMessage]);

    try {
      if (!window.api) {
        throw new Error('IPC API not available - preload script may not have loaded');
      }
      
      const response = await window.api.sendMessage(message, selectedPDFs);

      onMessageSent('user', message, userMessageId);

      if (response.success) {
        onMessageSent('assistant', response.response || '', assistantMessageId, response.tools);
      } else {
        onMessageSent('assistant', `Error: ${response.error || 'Unknown error'}`, assistantMessageId, response.tools);
      }

      // Update assistant message
      onMessagesChange([
        ...messages,
        userMessage,
        {
          ...loadingMessage,
          content: response.success ? (response.response || '') : `Error: ${response.error || 'Unknown error'}`,
          isLoading: false,
          toolsUsed: response.tools,
        }
      ]);
    } catch (error: any) {
      onMessageSent('user', message, userMessageId);
      onMessageSent('assistant', `Error: ${error.message}`, assistantMessageId);
      onMessagesChange([
        ...messages,
        userMessage,
        {
          ...loadingMessage,
          content: `Error: ${error.message}`,
          isLoading: false,
        }
      ]);
    }

    setIsLoading(false);
  };

  return (
    <div className="chat-interface">
      <MessageList messages={messages} />
      <div ref={messagesEndRef} />
      <MessageInput 
        onSend={handleSendMessage} 
        isLoading={isLoading}
        selectedPDFs={selectedPDFs}
      />
    </div>
  );
});

ChatInterface.displayName = 'ChatInterface';

export default ChatInterface;
