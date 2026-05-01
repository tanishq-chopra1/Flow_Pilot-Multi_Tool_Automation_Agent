const { contextBridge, ipcRenderer } = require('electron');

console.log('[Preload] Initializing ...');

contextBridge.exposeInMainWorld('api', {
  sendMessage: (msg: any) => ipcRenderer.invoke('send-message', msg),
  uploadPDFs: (files: any) => ipcRenderer.invoke('upload-pdfs', files),
  askPDF: (q: any, d: any) => ipcRenderer.invoke('ask-pdf', q, d),
  sendEmail: (e: any) => ipcRenderer.invoke('send-email', e),
  scheduleEvent: (e: any) => ipcRenderer.invoke('schedule-event', e),
  searchWeb: (q: any) => ipcRenderer.invoke('web-search', q),
  orderPizza: (o: any) => ipcRenderer.invoke('order-pizza', o),
  onLoadPDFs: (cb: any) => {
    ipcRenderer.on('load-pdfs', (_e: any, f: any) => cb(f));
  }
});

console.log('[Preload] Ready');
