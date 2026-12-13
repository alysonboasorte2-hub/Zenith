// Zenith — app de desktop (Electron)
// Abre o jogo numa janela própria e procura atualizações nos Releases do GitHub.
const { app, BrowserWindow, dialog, shell, session, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Preferência de tela cheia (lembrada entre aberturas). Começa em tela cheia.
const PREFS = () => path.join(app.getPath('userData'), 'janela.json');
function readPrefs() { try { return JSON.parse(fs.readFileSync(PREFS(), 'utf8')); } catch { return {}; } }
function savePrefs(p) { try { fs.writeFileSync(PREFS(), JSON.stringify(p)); } catch {} }

let win = null;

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
    },
  });
  win.removeMenu();
  win.once('ready-to-show', () => { if (!fullscreen) win.maximize(); win.show(); });

  // A tela cheia é a do próprio jogo (o palco do jogo ocupa o monitor todo).
  // F11 ou Alt+Enter alternam; a escolha fica salva.
  let htmlFull = false;
  const enterGameFull = () => win.webContents.executeJavaScript(
    "(()=>{const s=document.getElementById('stage');" +
    "if(s&&document.fullscreenElement!==s)return s.requestFullscreen({navigationUI:'hide'}).catch(()=>{})})()",
    true).catch(() => {});
  const exitGameFull = () => win.webContents.executeJavaScript(
    'document.fullscreenElement&&document.exitFullscreen().catch(()=>{})').catch(() => {});
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (htmlFull) exitGameFull(); else enterGameFull();
    }
  });
  const remember = (on) => savePrefs({ ...readPrefs(), fullscreen: on });
  win.webContents.on('did-finish-load', () => { if (fullscreen) enterGameFull(); });
  win.on('enter-html-full-screen', () => { htmlFull = true; remember(true); });
  win.on('leave-html-full-screen', () => {
    htmlFull = false; remember(false);
    if (win.isFullScreen()) win.setFullScreen(false);
    if (!win.isMaximized()) win.maximize();
  });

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
  const allowed = new Set(['media', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    if (permission === 'media') {
      const types = (details && details.mediaTypes) || [];
      return callback(!types.includes('video'));
    }
    callback(allowed.has(permission));
  });
}

function setupAutoUpdate() {
  if (!app.isPackaged) return; // só no jogo instalado
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (err) => console.warn('Atualização:', err && err.message));
  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Zenith',
      message: `A versão ${info.version} do Zenith já foi baixada.`,
      detail: 'Reiniciar agora para atualizar? Se preferir, ela será instalada quando você fechar o jogo.',
      buttons: ['Reiniciar agora', 'Depois'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  });
  autoUpdater.checkForUpdates().catch(() => {}); // sem internet: segue o jogo normalmente
}

// Mesmo ID do instalador: a barra de tarefas agrupa e mostra o ícone do Zenith.
if (process.platform === 'win32') app.setAppUserModelId('com.cachecolgames.zenith');

app.whenReady().then(() => {
  setupPermissions();
  createWindow();
  setupAutoUpdate();
});

app.on('window-all-closed', () => app.quit());
