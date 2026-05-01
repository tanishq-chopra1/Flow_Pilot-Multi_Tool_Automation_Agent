import React, { useEffect, useState } from 'react';
import { SettingsIcon } from './Icons';

interface SettingsProps {
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark') => void;
  hasGmailConfig?: boolean;
  hasCalendarConfig?: boolean;
  onGmailConfigChange?: (has: boolean) => void;
  onCalendarConfigChange?: (has: boolean) => void;
}

const Settings: React.FC<SettingsProps> = ({ 
  theme, 
  onThemeChange,
  hasGmailConfig = false,
  hasCalendarConfig = false,
  onGmailConfigChange,
  onCalendarConfigChange
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showGmailForm, setShowGmailForm] = useState(false);
  const [showCalendarForm, setShowCalendarForm] = useState(false);
  const [showSsoForm, setShowSsoForm] = useState(false);

  // Use local state for form inputs to ensure they are always editable.
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailPassword, setGmailPassword] = useState('');
  const [calendarId, setCalendarId] = useState('');
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [googleRedirectUri, setGoogleRedirectUri] = useState('http://localhost:5000/oauth2callback');
  const [ssoStatus, setSsoStatus] = useState('');

  // Load values from localStorage only when the menu is opened or on initial mount.
  const loadSavedSettings = () => {
    setGmailEmail(localStorage.getItem('flowPilot_gmailEmail') || '');
    setGmailPassword(localStorage.getItem('flowPilot_gmailPassword') || '');
    setCalendarId(localStorage.getItem('flowPilot_calendarId') || '');
    setGoogleClientId(localStorage.getItem('flowPilot_googleClientId') || '');
    setGoogleClientSecret(localStorage.getItem('flowPilot_googleClientSecret') || '');
    setGoogleRedirectUri(localStorage.getItem('flowPilot_googleRedirectUri') || 'http://localhost:5000/oauth2callback');
  };

  useEffect(() => {
    loadSavedSettings();
  }, []);

  useEffect(() => {
    if (showMenu) {
      loadSavedSettings();
    }
  }, [showMenu]);

  useEffect(() => {
    let interval: number | undefined;

    if (ssoStatus.includes('Waiting for Google sign-in')) {
      interval = window.setInterval(async () => {
        const res = await (window as any).api?.getGoogleSSOStatus?.();
        if (!res?.success || !res.status) return;

        const status = res.status;
        if (status.state === 'pending') {
          setSsoStatus(status.message || 'Waiting for Google sign-in...');
          return;
        }

        if (status.state === 'success') {
          if (status.email) {
            localStorage.setItem('flowPilot_gmailEmail', status.email);
            setGmailEmail(status.email); // Update local form state immediately
            onGmailConfigChange?.(true);
          }
          if (status.calendarId) {
            localStorage.setItem('flowPilot_calendarId', status.calendarId);
            onCalendarConfigChange?.(true);
          }
          if (status.refreshToken) {
            localStorage.setItem('flowPilot_googleRefreshToken', status.refreshToken);
          }

          localStorage.setItem('flowPilot_googleClientId', googleClientId);
          localStorage.setItem('flowPilot_googleClientSecret', googleClientSecret);
          localStorage.setItem('flowPilot_googleRedirectUri', googleRedirectUri);

          await (window as any).api?.setAuthConfig?.({
            gmailEmail: status.email || undefined,
            calendarId: status.calendarId || calendarId || undefined,
            googleClientId,
            googleClientSecret,
            googleRefreshToken: status.refreshToken || undefined,
            googleRedirectUri,
          });

          setSsoStatus('Google account connected successfully.');
          return;
        }

        if (status.state === 'error') {
          setSsoStatus(status.message || 'Google sign-in failed.');
        }
      }, 2000);
    }

    return () => {
      if (interval) window.clearInterval(interval);
    };
  }, [ssoStatus, googleClientId, googleClientSecret, googleRedirectUri, calendarId, onCalendarConfigChange, onGmailConfigChange]);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    onThemeChange(newTheme);
  };

  const handleGmailSetup = async () => {
    const email = gmailEmail.trim();
    const appPassword = gmailPassword.replace(/\s+/g, '');

    if (!email) {
      window.alert('Please enter your Gmail address.');
      return;
    }

    if (!appPassword || appPassword.length < 16) {
      window.alert('Please enter a valid Gmail app password (usually 16 characters).');
      return;
    }

    localStorage.setItem('flowPilot_gmailEmail', email);
    localStorage.setItem('flowPilot_gmailPassword', appPassword);

    const result = await (window as any).api?.setAuthConfig?.({
      gmailEmail: email,
      gmailPassword: appPassword,
      calendarId: localStorage.getItem('flowPilot_calendarId') || undefined,
    });

    if (result && result.success === false) {
      window.alert(`Failed to apply Gmail config: ${result.error || 'Unknown error'}`);
      return;
    }

    onGmailConfigChange?.(true);
    window.alert('Gmail configuration saved.');
    setShowGmailForm(false);
  };

  const handleCalendarSetup = async () => {
    const id = calendarId.trim();
    if (!id) {
      window.alert('Please enter a Google Calendar ID.');
      return;
    }

    localStorage.setItem('flowPilot_calendarId', id);

    const result = await (window as any).api?.setAuthConfig?.({
      gmailEmail: localStorage.getItem('flowPilot_gmailEmail') || undefined,
      gmailPassword: localStorage.getItem('flowPilot_gmailPassword') || undefined,
      calendarId: id,
    });

    if (result && result.success === false) {
      window.alert(`Failed to apply Calendar config: ${result.error || 'Unknown error'}`);
      return;
    }

    onCalendarConfigChange?.(true);
    window.alert('Calendar configuration saved.');
    setShowCalendarForm(false);
  };

  const handleGoogleSso = async () => {
    const clientId = googleClientId.trim();
    const clientSecret = googleClientSecret.trim();
    const redirectUri = googleRedirectUri.trim() || 'http://localhost:5000/oauth2callback';

    if (!clientId || !clientSecret) {
      window.alert('Please enter Google Client ID and Client Secret.');
      return;
    }

    localStorage.setItem('flowPilot_googleClientId', clientId);
    localStorage.setItem('flowPilot_googleClientSecret', clientSecret);
    localStorage.setItem('flowPilot_googleRedirectUri', redirectUri);

    const result = await (window as any).api?.startGoogleSSO?.({
      clientId,
      clientSecret,
      redirectUri,
      calendarId: calendarId.trim() || undefined,
    });

    if (!result?.success) {
      setSsoStatus(result?.error || 'Failed to start Google sign-in.');
      return;
    }

    setSsoStatus('Waiting for Google sign-in in your browser...');
  };

  const handleResetGoogleSso = async () => {
    const confirmed = window.confirm('Reset Google SSO and clear stored OAuth tokens? You will need to sign in again.');
    if (!confirmed) return;

    localStorage.removeItem('flowPilot_googleClientId');
    localStorage.removeItem('flowPilot_googleClientSecret');
    localStorage.removeItem('flowPilot_googleRefreshToken');
    localStorage.removeItem('flowPilot_googleRedirectUri');

    const result = await (window as any).api?.resetGoogleSSO?.();
    if (!result?.success) {
      setSsoStatus(result?.error || 'Failed to reset Google SSO state.');
      return;
    }

    setGoogleClientId('');
    setGoogleClientSecret('');
    setGoogleRedirectUri('http://localhost:5000/oauth2callback');
    setSsoStatus('Google SSO reset complete. Enter client credentials and reconnect.');
  };

  return (
    <div className="settings-wrapper">
      <button 
        className="btn-icon"
        onClick={() => setShowMenu(!showMenu)}
        title="Settings"
      >
        <SettingsIcon size={20} />
      </button>
      
      {showMenu && (
        <div className="settings-menu">
          <button onClick={toggleTheme} className="settings-item">
            {theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
          
          <hr />
          
          <div className="settings-section">
            <h4>Account Setup</h4>

            <button className="settings-item" onClick={() => setShowSsoForm(prev => !prev)}>
              🔐 Connect Google (SSO)
            </button>

            {showSsoForm && (
              <div className="settings-inline-form">
                <input
                  className="settings-input"
                  type="text"
                  placeholder="Google OAuth Client ID"
                  value={googleClientId}
                  onChange={(e) => setGoogleClientId(e.target.value)}
                />
                <input
                  className="settings-input"
                  type="password"
                  placeholder="Google OAuth Client Secret"
                  value={googleClientSecret}
                  onChange={(e) => setGoogleClientSecret(e.target.value)}
                />
                <input
                  className="settings-input"
                  type="text"
                  placeholder="http://localhost:5000/oauth2callback"
                  value={googleRedirectUri}
                  onChange={(e) => setGoogleRedirectUri(e.target.value)}
                />
                <div className="settings-inline-actions">
                  <button className="settings-save-btn" onClick={handleGoogleSso}>Start Google Sign-In</button>
                  <button className="settings-reset-btn" onClick={handleResetGoogleSso}>Reset Google SSO</button>
                </div>
                {ssoStatus && <small className="settings-status-text">{ssoStatus}</small>}
              </div>
            )}

            <button className="settings-item" onClick={() => setShowGmailForm(prev => !prev)}>
              {hasGmailConfig ? '✓ ' : ''}📧 Gmail {hasGmailConfig ? '(Connected)' : '(Not Setup)'}
            </button>

            {showGmailForm && (
              <div className="settings-inline-form">
                <input
                  className="settings-input"
                  type="email"
                  placeholder="your-email@gmail.com"
                  value={gmailEmail}
                  onChange={(e) => setGmailEmail(e.target.value)}
                />
                <input
                  className="settings-input"
                  type="password"
                  placeholder="Gmail app password"
                  value={gmailPassword}
                  onChange={(e) => setGmailPassword(e.target.value)}
                />
                <button className="settings-save-btn" onClick={handleGmailSetup}>Save Gmail</button>
              </div>
            )}

            <button className="settings-item" onClick={() => setShowCalendarForm(prev => !prev)}>
              {hasCalendarConfig ? '✓ ' : ''}📅 Calendar {hasCalendarConfig ? '(Connected)' : '(Not Setup)'}
            </button>

            {showCalendarForm && (
              <div className="settings-inline-form">
                <input
                  className="settings-input"
                  type="text"
                  placeholder="your-calendar@group.calendar.google.com"
                  value={calendarId}
                  onChange={(e) => setCalendarId(e.target.value)}
                />
                <button className="settings-save-btn" onClick={handleCalendarSetup}>Save Calendar</button>
              </div>
            )}
          </div>

          <hr />
          
          <a href="#about" className="settings-item">
            ℹ️ About
          </a>
        </div>
      )}
    </div>
  );
};

export default Settings;
