// Zenith — ponte entre o jogo e o app instalado (só existe no app, não no navegador).
// O jogo usa isto quando o jogador clica na versão: procurar atualização e mostrar o resultado.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zenithApp', {
  isApp: true,
  appVersion: () => ipcRenderer.invoke('zenith:versao'),
  checkForUpdates: () => ipcRenderer.invoke('zenith:procurar'),
  installUpdate: () => ipcRenderer.invoke('zenith:instalar'),
  setFullscreen: (on) => ipcRenderer.send('zenith:telacheia', !!on),
  onUpdateStatus: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('zenith:estado', (_e, s) => { try { cb(s); } catch {} });
    ipcRenderer.send('zenith:ouvindo');
  },
});
