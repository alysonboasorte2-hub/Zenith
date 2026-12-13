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
let htmlFull = false;
let pageLoaded = false;
let pendingFull = null;
let gameChoseFull = false; // o jogo já disse o modo de tela nesta carga
let wantFull = true; // o que o jogador escolheu (F11, Alt+Enter, opção do jogo)
const rememberFull = (on) => savePrefs({ ...readPrefs(), fullscreen: on });
function setGameFull(on) {
  if (!win || win.isDestroyed()) return;
  wantFull = !!on;
  const js = on
    ? "(()=>{const s=document.getElementById('stage');" +
      "if(s&&document.fullscreenElement!==s)return s.requestFullscreen({navigationUI:'hide'}).catch(()=>{})})()"
    : 'document.fullscreenElement&&document.exitFullscreen().catch(()=>{})';
  win.webContents.executeJavaScript(js, true).catch(() => {});
  if (!on) { // a janela pode ter aberto em tela cheia antes de o jogo escolher
    rememberFull(false);
    if (win.isFullScreen()) win.setFullScreen(false);
    if (!win.isMaximized()) win.maximize();
  }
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

  // A tela cheia é a do próprio jogo (o palco do jogo ocupa o monitor todo).
  // Começa em tela cheia. F11 ou Alt+Enter alternam; o jogo também pede pela
  // opção "Modo de tela" (zenithApp.setFullscreen). A escolha fica salva.
  // Esc não tira da tela cheia: vai para o jogo, que pausa (veja leave-html-full-screen).
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (!input.isAutoRepeat) setGameFull(!(htmlFull || win.isFullScreen()));
    }
  });
  win.webContents.on('did-start-loading', () => { gameChoseFull = false; pageLoaded = false; pendingFull = null; });
  // Vale a opção "Modo de tela" do jogo; se ele não disser, a última escolha salva.
  win.webContents.on('did-finish-load', () => {
    pageLoaded = true;
    if (pendingFull !== null) setGameFull(pendingFull);
    else if (fullscreen && !gameChoseFull) setGameFull(true);
    pendingFull = null;
  });
  win.on('enter-html-full-screen', () => { htmlFull = true; wantFull = true; rememberFull(true); });
  win.on('leave-html-full-screen', () => {
    htmlFull = false;
    // O Chromium sai da tela cheia com Esc antes de o app ver a tecla. Se o jogador
    // não pediu para sair, volta para a tela cheia e entrega o Esc ao jogo (pausa).
    setTimeout(() => {
      if (!win || win.isDestroyed() || htmlFull) return;
      if (wantFull) {
        setGameFull(true);
        win.webContents.executeJavaScript(
          "(()=>{const el=document.activeElement||document.body;for(const t of ['keydown','keyup'])" +
          "el.dispatchEvent(new KeyboardEvent(t,{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true}))})()"
        ).catch(() => {});
        return;
      }
      rememberFull(false);
      if (win.isFullScreen()) win.setFullScreen(false);
      if (!win.isMaximized()) win.maximize();
    }, 150);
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
  ipcMain.on('zenith:telacheia', (_e, on) => {
    gameChoseFull = true;
    if (!pageLoaded) { pendingFull = !!on; if (!on) setGameFull(false); return; } // entra ao terminar de carregar
    setGameFull(!!on);
  });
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
