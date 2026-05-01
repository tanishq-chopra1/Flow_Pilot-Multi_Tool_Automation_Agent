import React, { useState } from 'react';
import './AuthModal.css';

interface AuthModalProps {
  feature: 'gmail' | 'calendar';
  onSetupClick: () => void;
  onDismiss: () => void;
}

const AuthModal: React.FC<AuthModalProps> = ({ feature, onSetupClick, onDismiss }) => {
  const featureConfig = {
    gmail: {
      icon: '📧',
      title: 'Gmail Setup Required',
      message: 'To send emails, you need to set up your Gmail account.',
      button: 'Add Gmail Account',
    },
    calendar: {
      icon: '📅',
      title: 'Google Calendar Setup Required',
      message: 'To schedule meetings, you need to set up your Google Calendar.',
      button: 'Add Calendar',
    },
  };

  const config = featureConfig[feature];

  return (
    <div className="auth-modal-overlay" onClick={onDismiss}>
      <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onDismiss}>✕</button>
        
        <div className="modal-icon">{config.icon}</div>
        
        <h2>{config.title}</h2>
        <p>{config.message}</p>
        
        <div className="modal-actions">
          <button className="btn-primary" onClick={onSetupClick}>
            {config.button}
          </button>
          <button className="btn-secondary" onClick={onDismiss}>
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
