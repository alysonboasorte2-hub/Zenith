// Zenith — app de desktop (Electron)
// Abre o jogo numa janela própria e procura atualizações nos Releases do GitHub.
const { app, BrowserWindow, dialog, shell, session, screen, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Preferência de tela cheia (lembrada entre aberturas). Começa em tela cheia.
const PREFS = () => path.join(app.getPath('userData'), 'janela.json');
function readPrefs() { try { return JSON.parse(fs.readFileSync(PREFS(), 'utf8')); } catch { return {}; } }
function savePrefs(p) { try { fs.writeFileSync(PREFS(), JSON.stringify(p)); } catch {} }

let win = null;
// Tela cheia: é a da própria janela (nativa), não a do navegador. Assim o Esc
// não tira da tela cheia (vai direto para o jogo, que pausa) e nada pisca.
// O app pinta o palco do jogo ocupando a janela inteira (classe zapp-full).
const FULL_CSS = `
html.zapp-full, html.zapp-full body { overflow: hidden !important; background: #000 !important; }
html.zapp-full #stage { position: fixed !important; inset: 0 !important; z-index: 2147483000;
  width: 100vw !important; height: 100vh !important; background: #000 !important;
  display: flex !important; align-items: center !important; justify-content: center !important; overflow: hidden !important; }
html.zapp-full #stage #game { width: min(100vw, calc(100vh * 16 / 9)) !important; max-width: none !important;
  margin: 0 !important; border: 0 !important; border-radius: 0 !important; }
`;
const rememberFull = (on) => savePrefs({ ...readPrefs(), fullscreen: on });
function paintFull() {
  if (!win || win.isDestroyed()) return;
  const on = win.isFullScreen();
  win.webContents.executeJavaScript(
    `document.documentElement.classList.toggle('zapp-full',${on});dispatchEvent(new Event('resize'))`
  ).catch(() => {});
}
function setGameFull(on) {
  if (!win || win.isDestroyed()) return;
  on = !!on;
  rememberFull(on);
  if (win.isFullScreen() !== on) win.setFullScreen(on);
  if (!on && !win.isMaximized()) win.maximize();
  paintFull();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
}

function createWindow() {
  const prefs = readPrefs();
  const fullscreen = prefs.fullscreen !== false;
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    fullscreen,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: '#0b0910',
    title: 'Zenith',
    icon: path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  win.removeMenu();
  win.once('ready-to-show', () => { if (!fullscreen) win.maximize(); win.show(); });

  // F11 ou Alt+Enter alternam; o jogo pede pela opção "Modo de tela"
  // (zenithApp.setFullscreen). A escolha fica salva.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (!input.isAutoRepeat) setGameFull(!win.isFullScreen());
    }
  });
  win.webContents.on('dom-ready', () => { win.webContents.insertCSS(FULL_CSS).catch(() => {}); paintFull(); });
  win.on('enter-full-screen', paintFull);
  win.on('leave-full-screen', () => { paintFull(); if (!win.isMaximized()) win.maximize(); });

  // Links externos abrem no navegador, nunca dentro do jogo.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:')) { event.preventDefault(); shell.openExternal(url); }
  });

  win.loadFile(path.join(__dirname, '..', 'dist-web', 'index.html'));
}

function setupPermissions() {
  // O jogo só pede o microfone (opcional, e ele mesmo avisa antes). Nada mais é liberado.
  const allowed = new Set(['media']); // tela cheia é a da janela, não a do navegador
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    if (permission === 'media') {
      const types = (details && details.mediaTypes) || [];
      return callback(!types.includes('video'));
    }
    callback(allowed.has(permission));
  });
}

// Atualizações: procura sozinho ao abrir, e o jogo também pode pedir (clicar na versão).
// Estado: 'current' | 'downloading' | 'downloaded' | 'error' | 'dev'.
let updater = null;
let upd = { state: 'idle' };
let gameListens = false; // se o jogo mostra o estado, o app não abre a caixa própria

function sendState(extra) {
  upd = { ...upd, ...extra, current: app.getVersion() };
  if (win && !win.isDestroyed()) win.webContents.send('zenith:estado', upd);
}

async function checkUpdates() {
  const current = app.getVersion();
  if (!updater) return { state: 'dev', current };
  if (upd.state === 'downloading' || upd.state === 'downloaded') return { ...upd, current };
  try {
    const r = await updater.checkForUpdates();
    const latest = r && r.updateInfo && r.updateInfo.version;
    if (r && r.isUpdateAvailable === false) return { state: 'current', current, latest };
    if (latest && latest !== current) { sendState({ state: 'downloading', latest, percent: 0 }); return { ...upd }; }
    return { state: 'current', current, latest };
  } catch (err) {
    return { state: 'error', current, message: (err && err.message) || 'sem conexão' };
  }
}

function setupIpc() {
  ipcMain.handle('zenith:versao', () => app.getVersion());
  ipcMain.handle('zenith:procurar', () => checkUpdates());
  ipcMain.handle('zenith:instalar', () => {
    if (updater && upd.state === 'downloaded') setImmediate(() => updater.quitAndInstall());
    return upd.state === 'downloaded';
  });
  ipcMain.on('zenith:telacheia', (_e, on) => setGameFull(!!on));
  ipcMain.on('zenith:ouvindo', () => { gameListens = true; if (upd.state !== 'idle') sendState({}); });
}

function setupAutoUpdate() {
  if (!app.isPackaged) return; // só no jogo instalado
  try { ({ autoUpdater: updater } = require('electron-updater')); } catch { updater = null; return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.on('error', (err) => {
    console.warn('Atualização:', err && err.message);
    if (upd.state === 'downloading') sendState({ state: 'error', message: (err && err.message) || 'falhou' });
  });
  updater.on('update-available', (info) => sendState({ state: 'downloading', latest: info.version, percent: 0 }));
  updater.on('download-progress', (p) => sendState({ state: 'downloading', percent: Math.round(p.percent || 0) }));
  updater.on('update-downloaded', async (info) => {
    sendState({ state: 'downloaded', latest: info.version, percent: 100 });
    if (gameListens) return; // o jogo mostra o botão "Reiniciar e atualizar"
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Zenith',
      message: `A versão ${info.version} do Zenith já foi baixada.`,
      detail: 'Reiniciar agora para atualizar? Se preferir, ela será instalada quando você fechar o jogo.',
      buttons: ['Reiniciar agora', 'Depois'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) setImmediate(() => updater.quitAndInstall());
  });
  updater.checkForUpdates().catch(() => {}); // sem internet: segue o jogo normalmente
}

// Mesmo ID do instalador: a barra de tarefas agrupa e mostra o ícone do Zenith.
if (process.platform === 'win32') app.setAppUserModelId('com.cachecolgames.zenith');

app.whenReady().then(() => {
  setupPermissions();
  setupIpc();
  createWindow();
  setupAutoUpdate();
});

app.on('window-all-closed', () => app.quit());
