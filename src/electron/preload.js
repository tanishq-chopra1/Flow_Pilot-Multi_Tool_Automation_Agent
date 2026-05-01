const { contextBridge, ipcRenderer } = require('electron');

console.log('[Preload] Script initializing...');

contextBridge.exposeInMainWorld('api', {
  sendMessage: (message, selectedPDFs = []) => ipcRenderer.invoke('send-message', { message, selectedPDFs }),
  getModels: () => ipcRenderer.invoke('get-models'),
  setModel: (modelId) => ipcRenderer.invoke('set-model', modelId),
  setAuthConfig: (config) => ipcRenderer.invoke('set-auth-config', config),
  startGoogleSSO: (config) => ipcRenderer.invoke('start-google-sso', config),
  getGoogleSSOStatus: () => ipcRenderer.invoke('get-google-sso-status'),
  resetGoogleSSO: () => ipcRenderer.invoke('reset-google-sso'),
  uploadPDFs: (files) => ipcRenderer.invoke('upload-pdfs', files),
  askPDF: (question, docIds) => ipcRenderer.invoke('ask-pdf', question, docIds),
  sendEmail: (emailData) => ipcRenderer.invoke('send-email', emailData),
  scheduleEvent: (eventData) => ipcRenderer.invoke('schedule-event', eventData),
  searchWeb: (query) => ipcRenderer.invoke('web-search', query),
  orderPizza: (orderData) => ipcRenderer.invoke('order-pizza', orderData),
  onLoadPDFs: (callback) => {
    ipcRenderer.on('load-pdfs', (_event, files) => callback(files));
  }
});

console.log('[Preload] API successfully exposed');
