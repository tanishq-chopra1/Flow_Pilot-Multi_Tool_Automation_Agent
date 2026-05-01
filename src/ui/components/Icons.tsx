import React from 'react';

export const LogoIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gradientBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0099ff" />
        <stop offset="100%" stopColor="#0055cc" />
      </linearGradient>
      <linearGradient id="gradientCyan" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#00d4ff" />
        <stop offset="100%" stopColor="#00a3cc" />
      </linearGradient>
    </defs>
    
    {/* Rocket */}
    <path d="M256 80L220 140L280 120L256 80Z" fill="url(#gradientBlue)" />
    <path d="M256 80L292 140L232 120L256 80Z" fill="url(#gradientBlue)" />
    
    {/* Rocket Body */}
    <path d="M240 140L200 280L256 300L312 280L272 140Z" fill="url(#gradientCyan)" opacity="0.8" />
    
    {/* Connecting Lines */}
    <circle cx="120" cy="220" r="18" fill="url(#gradientBlue)" />
    <circle cx="180" cy="280" r="12" fill="#00d4ff" />
    <circle cx="320" cy="220" r="15" fill="#0099ff" />
    <circle cx="380" cy="280" r="10" fill="#00a3cc" />
    
    {/* Connecting arcs */}
    <path d="M140 220 Q200 200 240 160" stroke="url(#gradientBlue)" strokeWidth="8" fill="none" strokeLinecap="round" />
    <path d="M360 220 Q300 200 280 160" stroke="url(#gradientCyan)" strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.8" />
    <path d="M180 280 Q220 320 256 360" stroke="url(#gradientBlue)" strokeWidth="6" fill="none" strokeLinecap="round" />
    
    {/* Sparkles */}
    <circle cx="180" cy="180" r="3" fill="#00d4ff" opacity="0.6" />
    <circle cx="340" cy="160" r="3" fill="#0099ff" opacity="0.6" />
  </svg>
);

export const SettingsIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    <path d="M12 2v4M12 16v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M2 12h4M16 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" 
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const ModelIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="8" cy="6" r="2" stroke="currentColor" strokeWidth="2" />
    <circle cx="16" cy="6" r="2" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="14" r="2" stroke="currentColor" strokeWidth="2" />
    <path d="M8 8L12 12M16 8L12 12M12 12L8 18M12 12L16 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const HistoryIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    <path d="M12 5v7l5 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M20.5 8.5L18 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const PDFIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <polyline points="13 2 13 9 20 9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <text x="8" y="16" fontSize="6" fontWeight="bold" fill="currentColor">PDF</text>
  </svg>
);

export const CloseIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const DeleteIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6M5 6l1 14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-14" 
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CheckIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
