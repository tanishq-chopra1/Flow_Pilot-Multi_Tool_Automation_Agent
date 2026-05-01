// Type definitions for the IPC API exposed via preload script

interface Window {
  api: {
    sendMessage: (message: string, selectedPDFs?: string[]) => Promise<{
      success: boolean;
      response?: string;
      tools?: string[];
      error?: string;
    }>;
    getModels: () => Promise<{
      success: boolean;
      models?: Array<{
        id: string;
        name: string;
        description: string;
        inputTokenPrice: number;
        outputTokenPrice: number;
        maxTokens: number;
      }>;
      selectedModel?: string;
      error?: string;
    }>;
    setModel: (modelId: string) => Promise<{
      success: boolean;
      selectedModel?: string;
      error?: string;
    }>;
    setAuthConfig: (config: {
      gmailEmail?: string;
      gmailPassword?: string;
      calendarId?: string;
      googleClientId?: string;
      googleClientSecret?: string;
      googleRefreshToken?: string;
      googleRedirectUri?: string;
    }) => Promise<{
      success: boolean;
      error?: string;
    }>;
    startGoogleSSO: (config: {
      clientId: string;
      clientSecret: string;
      redirectUri?: string;
      calendarId?: string;
    }) => Promise<{
      success: boolean;
      message?: string;
      error?: string;
    }>;
    getGoogleSSOStatus: () => Promise<{
      success: boolean;
      status?: {
        state: 'idle' | 'pending' | 'success' | 'error';
        message: string;
        updatedAt: number;
        email?: string;
        refreshToken?: string;
        redirectUri?: string;
        calendarId?: string;
      };
      error?: string;
    }>;
    resetGoogleSSO: () => Promise<{
      success: boolean;
      message?: string;
      error?: string;
    }>;
    uploadPDFs: (files: Array<{ name: string; data: string }>) => Promise<{
      success: boolean;
      pdfIds?: string[];
      error?: string;
    }>;
    askPDF: (question: string, docIds: string[]) => Promise<{
      success: boolean;
      answer?: string;
      error?: string;
    }>;
    sendEmail: (emailData: {
      to: string;
      subject: string;
      text?: string;
      html?: string;
    }) => Promise<{
      success: boolean;
      result?: string;
      error?: string;
    }>;
    scheduleEvent: (eventData: {
      summary: string;
      startISO: string;
      endISO: string;
      attendees?: string[];
    }) => Promise<{
      success: boolean;
      result?: string;
      error?: string;
    }>;
    searchWeb: (query: string) => Promise<{
      success: boolean;
      results?: string[];
      error?: string;
    }>;
    orderPizza: (orderData: any) => Promise<{
      success: boolean;
      result?: string;
      error?: string;
    }>;
  };
}
