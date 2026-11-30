// Ponte mínima entre as páginas e a casca Electron.
// A tela cheia é da janela (não da página), então continua ao trocar do portal para um jogo.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vintage', {
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
});
