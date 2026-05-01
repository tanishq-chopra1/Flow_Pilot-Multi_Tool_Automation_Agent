import React, { useState } from 'react';
import './SetupWizard.css';

interface SetupWizardProps {
  onSetupComplete: (config: {
    apiKey: string;
    gmailEmail?: string;
    gmailPassword?: string;
    calendarId?: string;
  }) => void;
}

const SetupWizard: React.FC<SetupWizardProps> = ({ onSetupComplete }) => {
  const [step, setStep] = useState<'api-key' | 'auth-options' | 'gmail' | 'calendar'>('api-key');
  const [apiKey, setApiKey] = useState('');
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailPassword, setGmailPassword] = useState('');
  const [calendarId, setCalendarId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validateApiKey = (key: string): boolean => {
    return key.trim().length > 10; // Basic validation
  };

  const validateEmail = (email: string): boolean => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleApiKeyContinue = () => {
    setError('');
    if (!validateApiKey(apiKey)) {
      setError('Please enter a valid API key. Get one from: https://makersuite.google.com');
      return;
    }
    // Save API key to localStorage
    localStorage.setItem('flowPilot_apiKey', apiKey);
    localStorage.setItem('flowPilot_setupStarted', 'true');
    setStep('auth-options');
  };

  const handleSkipAuth = () => {
    localStorage.setItem('flowPilot_setupCompleted', 'true');
    onSetupComplete({ apiKey });
  };

  const handleGmailSubmit = () => {
    setError('');
    if (gmailEmail && !validateEmail(gmailEmail)) {
      setError('Please enter a valid email address');
      return;
    }
    
    if (gmailEmail && gmailPassword) {
      localStorage.setItem('flowPilot_gmailEmail', gmailEmail);
      localStorage.setItem('flowPilot_gmailPassword', gmailPassword);
    }

    localStorage.setItem('flowPilot_setupCompleted', 'true');
    onSetupComplete({
      apiKey,
      gmailEmail: gmailEmail || undefined,
      gmailPassword: gmailPassword || undefined,
    });
  };

  const handleCalendarSubmit = () => {
    setError('');
    if (calendarId && calendarId.length < 10) {
      setError('Please enter a valid calendar ID');
      return;
    }

    if (calendarId) {
      localStorage.setItem('flowPilot_calendarId', calendarId);
    }

    localStorage.setItem('flowPilot_setupCompleted', 'true');
    onSetupComplete({
      apiKey,
      gmailEmail,
      gmailPassword,
      calendarId: calendarId || undefined,
    });
  };

  const goToGmail = () => {
    setError('');
    setStep('gmail');
  };

  const goToCalendar = () => {
    setError('');
    setStep('calendar');
  };

  return (
    <div className="setup-wizard-overlay">
      <div className="setup-wizard">
        {/* Header */}
        <div className="setup-header">
          <h1>🚀 Welcome to Flow Pilot</h1>
          <p>Let's get you set up in a few steps</p>
        </div>

        {/* API Key Step */}
        {step === 'api-key' && (
          <div className="setup-step">
            <div className="step-indicator">Step 1 of 2</div>
            <h2>Enter Your Google AI API Key</h2>
            <p className="step-description">
              You need a Google Generative AI (Gemini) API key to use Flow Pilot.
            </p>

            <div className="setup-form">
              <label>
                API Key <span className="required">*</span>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter your API key from makersuite.google.com"
                  autoFocus
                />
              </label>

              <div className="info-box">
                <p>
                  <strong>Need an API key?</strong>
                </p>
                <ol>
                  <li>Go to <a href="https://makersuite.google.com" target="_blank" rel="noopener noreferrer">
                    makersuite.google.com
                  </a></li>
                  <li>Click "Get API Key"</li>
                  <li>Click "Create API Key"</li>
                  <li>Copy and paste it here</li>
                </ol>
              </div>

              {error && <div className="error-message">❌ {error}</div>}

              <button
                className="btn-primary btn-full"
                onClick={handleApiKeyContinue}
                disabled={!apiKey.trim()}
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* Auth Options Step */}
        {step === 'auth-options' && (
          <div className="setup-step">
            <div className="step-indicator">Step 2 of 2</div>
            <h2>Connect Your Accounts (Optional)</h2>
            <p className="step-description">
              You can skip this for now and add these later from settings.
            </p>

            <div className="auth-options">
              <button className="auth-option" onClick={goToGmail}>
                <div className="auth-icon">📧</div>
                <div className="auth-details">
                  <h3>Gmail</h3>
                  <p>Send emails and manage your inbox</p>
                </div>
                <span className="auth-arrow">→</span>
              </button>

              <button className="auth-option" onClick={goToCalendar}>
                <div className="auth-icon">📅</div>
                <div className="auth-details">
                  <h3>Google Calendar</h3>
                  <p>Schedule meetings and events</p>
                </div>
                <span className="auth-arrow">→</span>
              </button>
            </div>

            <button className="btn-secondary btn-full" onClick={handleSkipAuth}>
              Skip and Start Using Flow Pilot →
            </button>
          </div>
        )}

        {/* Gmail Setup Step */}
        {step === 'gmail' && (
          <div className="setup-step">
            <button className="btn-back" onClick={() => setStep('auth-options')}>
              ← Back
            </button>
            <h2>📧 Setup Gmail</h2>
            <p className="step-description">
              Enter your Gmail credentials to send emails.
            </p>

            <div className="setup-form">
              <label>
                Email Address
                <input
                  type="email"
                  value={gmailEmail}
                  onChange={(e) => {
                    setGmailEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="your-email@gmail.com"
                />
              </label>

              <label>
                App Password
                <div className="password-input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={gmailPassword}
                    onChange={(e) => {
                      setGmailPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="16-character app password"
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? '👁️' : '🔒'}
                  </button>
                </div>
              </label>

              <div className="info-box">
                <p><strong>How to get an App Password:</strong></p>
                <ol>
                  <li>Go to <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer">
                    myaccount.google.com/security
                  </a></li>
                  <li>Enable 2-Step Verification if needed</li>
                  <li>Go to App passwords</li>
                  <li>Select Mail and Windows Computer</li>
                  <li>Copy the 16-character password</li>
                </ol>
              </div>

              {error && <div className="error-message">❌ {error}</div>}

              <button className="btn-primary btn-full" onClick={handleGmailSubmit}>
                Save & Continue →
              </button>

              <button className="btn-link" onClick={handleSkipAuth}>
                Skip Gmail setup
              </button>
            </div>
          </div>
        )}

        {/* Calendar Setup Step */}
        {step === 'calendar' && (
          <div className="setup-step">
            <button className="btn-back" onClick={() => setStep('auth-options')}>
              ← Back
            </button>
            <h2>📅 Setup Google Calendar</h2>
            <p className="step-description">
              Enter your calendar ID to schedule meetings.
            </p>

            <div className="setup-form">
              <label>
                Calendar ID
                <input
                  type="text"
                  value={calendarId}
                  onChange={(e) => {
                    setCalendarId(e.target.value);
                    setError('');
                  }}
                  placeholder="your-calendar@group.calendar.google.com"
                />
              </label>

              <div className="info-box">
                <p><strong>Where to find your Calendar ID:</strong></p>
                <ol>
                  <li>Go to <a href="https://calendar.google.com" target="_blank" rel="noopener noreferrer">
                    Google Calendar
                  </a></li>
                  <li>Click your calendar name</li>
                  <li>Click Settings</li>
                  <li>Find "Calendar ID" - it looks like: email@group.calendar.google.com</li>
                  <li>Copy and paste it here</li>
                </ol>
              </div>

              {error && <div className="error-message">❌ {error}</div>}

              <button className="btn-primary btn-full" onClick={handleCalendarSubmit}>
                Save & Start Using Flow Pilot →
              </button>

              <button className="btn-link" onClick={handleSkipAuth}>
                Skip Calendar setup
              </button>
            </div>
          </div>
        )}

        {/* Progress Indicator */}
        <div className="setup-progress">
          <div className={`progress-dot ${step === 'api-key' ? 'active' : ''}`}></div>
          <div className={`progress-dot ${['auth-options', 'gmail', 'calendar'].includes(step) ? 'active' : ''}`}></div>
        </div>
      </div>
    </div>
  );
};

export default SetupWizard;
