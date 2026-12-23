// Proceso principal de Electron: ventana, bandeja del sistema y puente de eventos hacia la interfaz.
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, shell } from 'electron';
import { translate } from './native-i18n.js';
import { savedLanguage, setLanguage } from '../src/core/language.js';
import { applyPendingMove, authDir, defaultDataDir, deleteAllData, isSyncedFolder, loadConfig, migrateAuth, resolveDataDir, saveConfig, validateTarget, writeAgentFiles } from '../src/core/settings.js';
import { Bridge } from '../src/core/bridge.js';
import { DemoBridge } from '../src/core/demo.js';
import { Archive } from '../src/core/archive.js';
import { countOlder, prune } from '../src/core/retention.js';
import { RELEASES_PAGE, checkForUpdate } from '../src/core/update.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const DEMO = process.argv.includes('--demo');
const NAME = 'Chaski';

app.setName(NAME);
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

const docsPath = () => { try { return app.getPath('documents'); } catch { return path.join(os.homedir(), 'Documents'); } };
// Cómo registrar el servidor MCP: instalada, Chaski.exe en modo Node sobre el .asar; en desarrollo, node + el script.
const mcpInfo = () => (app.isPackaged
  ? { command: process.execPath, env: 'ELECTRON_RUN_AS_NODE=1', script: path.join(process.resourcesPath, 'app.asar', 'src', 'mcp', 'server.js') }
  : { command: 'node', script: path.join(ROOT, 'src', 'mcp', 'server.js') });
const START_HIDDEN = process.argv.includes('--hidden'); // arranque con Windows: directo a la bandeja
const FORCE_SETUP = process.argv.includes('--setup');

// Carpeta de datos: ver settings.js (por defecto Documentos\Chaski; en desarrollo, la carpeta del repo donde ya están los datos).
// Si quedó un cambio de carpeta pendiente, se aplica ahora, antes de abrir el puente.
// La sesión se saca de la carpeta de datos antes de moverla (versiones hasta 0.3.0 la guardaban dentro).
const sessionDir = DEMO || !gotLock ? authDir() : migrateAuth(resolveDataDir({ root: ROOT, packaged: app.isPackaged, documentsPath: docsPath() }));
const moveResult = DEMO || !gotLock ? { moved: false } : applyPendingMove();
const dataDir = DEMO
  ? path.join(app.getPath('temp'), 'chaski-demo')
  : resolveDataDir({ root: ROOT, packaged: app.isPackaged, documentsPath: docsPath() });
// El asistente de primera vez solo corre en la app instalada (o con --setup); en desarrollo ya hay datos en el repo.
const needsSetup = !DEMO && (FORCE_SETUP || (app.isPackaged && !loadConfig().setupDone));

// Arranque con Windows. Sin instalador (desarrollo) registra electron.exe + la carpeta del repo.
function loginItem(on) {
  const o = { openAtLogin: on, args: ['--hidden'] };
  if (!app.isPackaged) { o.path = process.execPath; o.args = [ROOT, '--hidden']; }
  return o;
}
const autostartOn = () => app.getLoginItemSettings(loginItem(true)).openAtLogin;

// Estado que la ventana pide al abrirse (la ventana puede cerrarse y volver a abrirse sin perder lo ya visto).
const snap = { state: { phase: 'starting' }, qr: null, messages: [], files: new Map(), backlog: { active: false, received: 0 }, history: null,
  stats: { day: '', messages: 0, files: 0, bytes: 0, chats: new Set() } };

function rollDay() {
  const day = new Date().toLocaleDateString('sv-SE');
  if (snap.stats.day !== day) snap.stats = { day, messages: 0, files: 0, bytes: 0, chats: new Set() };
}
function statsOut() { const s = snap.stats; return { messages: s.messages, files: s.files, bytes: s.bytes, chats: s.chats.size }; }

function track(e) {
  rollDay();
  if (e.type === 'state') { snap.state = e; if (e.phase !== 'needs-login') snap.qr = null; }
  else if (e.type === 'qr') snap.qr = e.dataUrl;
  else if (e.type === 'message') {
    snap.messages.unshift(e); snap.messages.length = Math.min(snap.messages.length, 200);
    snap.stats.messages++; snap.stats.chats.add(e.chatJid);
  } else if (e.type === 'file') {
    const prev = snap.files.get(e.id);
    snap.files.set(e.id, e);
    if (e.status === 'done' && prev?.status !== 'done') { snap.stats.files++; snap.stats.bytes += e.size || 0; }
    if (snap.files.size > 100) snap.files.delete(snap.files.keys().next().value);
  } else if (e.type === 'backlog') snap.backlog = { active: e.active, received: e.received };
  else if (e.type === 'history') snap.history = e;
}

let win = null; let tray = null; let quitting = false;
// Límite por archivo (MB) y días que se conservan los mensajes (0 = siempre).
const limits = () => { const c = loadConfig(); return { maxFileMb: Number(c.maxFileMb) || 100, retentionDays: Number(c.retentionDays) || 0 }; };
const applyRetention = () => { if (!DEMO && !needsSetup) { try { prune(dataDir, limits().retentionDays); } catch (e) { console.log('retention:', e.message); } } };
const bridge = DEMO ? new DemoBridge({ dataDir }) : new Bridge({ dataDir, authDir: sessionDir, ...limits() });
const archive = new Archive(dataDir);

bridge.on('event', (e) => {
  track(e);
  if (e.type === 'state' && e.phase === 'needs-login') showWindow(); // aunque arranque oculto: sin vincular no se guarda nada
  if (win && !win.isDestroyed()) win.webContents.send('chaski:event', e, statsOut());
  updateTray();
});

// Bandeja y confirmaciones: en el idioma de Windows (ver native-i18n.js).
let language = DEMO ? null : savedLanguage(); // el elegido; si no hay, el de Windows
const tr = (en, vars) => translate(language || app.getLocale(), en, vars);
function trayLabel() {
  const p = snap.state.phase;
  const map = { online: tr('Connected'), connecting: tr('Connecting…'), reconnecting: tr('Reconnecting…'),
    'needs-login': tr('Waiting to link'), locked: tr('Another bridge is open'), 'logged-out': tr('Session closed'), starting: tr('Starting…') };
  return `${NAME} — ${map[p] || p}`;
}
function updateTray() { tray?.setToolTip(trayLabel()); }

function createWindow() {
  win = new BrowserWindow({
    width: 1120, height: 760, minWidth: 860, minHeight: 560, show: false,
    backgroundColor: '#0f1413', title: NAME, autoHideMenuBar: true,
    icon: path.join(ROOT, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(HERE, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => { if (!START_HIDDEN || needsSetup) win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (ev) => ev.preventDefault());
  win.on('close', (ev) => { if (!quitting) { ev.preventDefault(); win.hide(); } }); // cerrar = a la bandeja; el archivo sigue creciendo
  win.loadFile(path.join(HERE, 'renderer', 'index.html'));
}

function showWindow() { if (!win || win.isDestroyed()) createWindow(); else { win.show(); win.focus(); } }

app.on('second-instance', showWindow);

let newVersion = null;
async function lookForUpdate() {
  const cfg = loadConfig();
  if (DEMO || needsSetup || cfg.checkUpdates === false) return;
  newVersion = await checkForUpdate(app.getVersion());
  if (newVersion && win && !win.isDestroyed()) win.webContents.send('chaski:event', { type: 'update', version: newVersion }, statsOut());
}

function currentSettings() {
  const cfg = loadConfig();
  return { needsSetup, defaultDir: defaultDataDir(docsPath()), autostart: DEMO ? false : autostartOn(), synced: isSyncedFolder(dataDir), agentSkill: cfg.agentSkill !== false, checkUpdates: cfg.checkUpdates !== false, moveError: moveResult.error || cfg.moveError || null, ...limits() };
}

// Guarda los ajustes. Autostart y aviso a agentes se aplican al instante; cambiar de carpeta reinicia Chaski (mueve los datos al arrancar).
async function saveSettings({ dataDir: target, autostart, agentSkill, checkUpdates, maxFileMb, retentionDays }) {
  const check = validateTarget(target, dataDir);
  if (!check.ok) return { ok: false, code: check.code };
  const size = [10, 50, 100, 500, 1000].includes(maxFileMb) ? maxFileMb : 100;
  const days = [0, 30, 90, 180, 365].includes(retentionDays) ? retentionDays : 0;
  // Acortar el plazo borra mensajes: se confirma antes, diciendo cuántos.
  const before = limits().retentionDays;
  const stricter = days > 0 && (before === 0 || days < before);
  const affected = stricter ? countOlder(check.adopt ? path.resolve(target) : dataDir, days) : 0;
  if (affected) {
    const r = await dialog.showMessageBox(win, { type: 'warning', noLink: true, defaultId: 0, cancelId: 0,
      buttons: [tr('Cancel'), tr('Delete old messages')], message: tr('Delete old messages?'),
      detail: tr('{n} messages older than {days} days and their files will be deleted. It cannot be undone.', { n: affected, days }) });
    if (r.response !== 1) return { ok: false, code: 'cancelled' };
  }
  try {
    app.setLoginItemSettings(loginItem(autostart));
    const next = { setupDone: true, agentSkill, checkUpdates, maxFileMb: size, retentionDays: days, moveError: null };
    const changed = !check.same;
    if (changed && check.move) next.pendingMove = { from: dataDir, to: path.resolve(target) };
    else if (changed) next.dataDir = path.resolve(target);
    else next.dataDir = dataDir;
    saveConfig(next);
    // Los archivos para agentes apuntan a la carpeta nueva desde ya, aunque el movimiento ocurra al reiniciar.
    writeAgentFiles(path.resolve(target), { skill: agentSkill, mcp: mcpInfo() });
    const restart = changed || needsSetup;
    bridge.setOptions({ maxFileMb: size, retentionDays: days });
    if (!restart) applyRetention();
    if (restart) setTimeout(async () => { quitting = true; try { await bridge.stop(); } catch { /* ya parado */ } app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--setup') }); app.exit(0); }, 400);
    return { ok: true, restart, move: !!check.move };
  } catch (e) { return { ok: false, code: 'failed', detail: e.message }; }
}

// «Borrar todo»: confirmación nativa, desvincular, borrar y reiniciar como recién instalada.
async function deleteAll() {
  if (DEMO) return { ok: false };
  const r = await dialog.showMessageBox(win, {
    type: 'warning', noLink: true, defaultId: 0, cancelId: 0,
    buttons: [tr('Cancel'), tr('Delete everything')],
    message: tr('Delete all Chaski data?'),
    detail: tr('This deletes the messages and files saved in {dir}, the linked session and your settings. It cannot be undone. Chats on your phone are not affected.', { dir: dataDir }),
  });
  if (r.response !== 1) return { ok: false };
  try {
    quitting = true;
    await bridge.unlink();
    app.setLoginItemSettings(loginItem(false));
    deleteAllData(dataDir);
    await win.webContents.session.clearStorageData();
    setTimeout(() => { app.relaunch(); app.exit(0); }, 400);
    return { ok: true };
  } catch (e) {
    await dialog.showMessageBox(win, { type: 'error', message: tr('Could not delete everything. Quit Chaski and check the data folder.'), detail: e.message });
    app.relaunch(); app.exit(0);
    return { ok: false };
  }
}

function buildMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tr('Open panel'), click: showWindow },
    { label: tr('Open data folder'), click: () => shell.openPath(dataDir) },
    { label: tr('Start with Windows'), type: 'checkbox', checked: !DEMO && autostartOn(), enabled: !DEMO && !needsSetup, click: (i) => app.setLoginItemSettings(loginItem(i.checked)) },
    { type: 'separator' },
    { label: tr('Quit'), click: () => { quitting = true; app.quit(); } },
  ]));
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  ipcMain.handle('chaski:snapshot', () => {
    rollDay();
    return { settings: currentSettings(), state: snap.state, qr: snap.qr, messages: snap.messages, files: [...snap.files.values()].reverse(), backlog: snap.backlog, history: snap.history, stats: statsOut(), dataDir: DEMO ? 'C:\\Chaski' : dataDir, demo: DEMO, name: NAME, update: newVersion, language };
  });
  ipcMain.handle('chaski:open-data', () => shell.openPath(dataDir));
  ipcMain.handle('chaski:pick-folder', async () => {
    const r = await dialog.showOpenDialog(win, { defaultPath: dataDir, properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : { path: r.filePaths[0], synced: isSyncedFolder(r.filePaths[0]) };
  });
  ipcMain.handle('chaski:save-settings', (_ev, v) => saveSettings({ dataDir: v.dataDir, autostart: !!v.autostart, agentSkill: !!v.agentSkill, checkUpdates: !!v.checkUpdates, maxFileMb: Number(v.maxFileMb), retentionDays: Number(v.retentionDays) }));
  // Secciones Chats y Archivos: solo lectura sobre el archivo local.
  ipcMain.handle('chaski:chats', (_ev, q) => archive.chats(String(q || '')).slice(0, 500));
  ipcMain.handle('chaski:chat', (_ev, id) => archive.read(String(id), { limit: 200 }));
  ipcMain.handle('chaski:search', (_ev, q) => archive.search(String(q || ''), { limit: 100 }));
  ipcMain.handle('chaski:files', (_ev, v) => archive.files({ query: String(v?.query || ''), kind: String(v?.kind || '') }));
  // Se muestra en la carpeta, nunca se abre: lo recibido puede ser un programa.
  ipcMain.handle('chaski:show-file', (_ev, id) => { const f = archive.filePath(String(id)); if (f) shell.showItemInFolder(f); });
  ipcMain.handle('chaski:open-release', () => shell.openExternal(RELEASES_PAGE));

  ipcMain.handle('chaski:delete-all', deleteAll);
  ipcMain.handle('chaski:set-language', (_ev, l) => { if (DEMO) return; setLanguage(l); language = savedLanguage(); buildMenu(); updateTray(); });

  tray = new Tray(nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 16, height: 16 }));
  buildMenu();
  tray.on('click', showWindow);
  updateTray();

  applyRetention(); setInterval(applyRetention, 24 * 3600 * 1000);
  createWindow();
  lookForUpdate(); setInterval(lookForUpdate, 24 * 3600 * 1000);
  if (process.env.CHASKI_SHOT_DIR && !app.isPackaged) { quitting = true; const { runShots } = await import('./dev-shots.js'); runShots(win, process.env.CHASKI_SHOT_DIR, app); }
  if (!needsSetup && !DEMO && loadConfig().setupDone) { try { writeAgentFiles(dataDir, { skill: loadConfig().agentSkill !== false, mcp: mcpInfo() }); } catch { /* disco de solo lectura */ } }
  if (!needsSetup) bridge.start().catch((e) => bridge.emit('event', { type: 'state', phase: 'locked', detail: `No se pudo iniciar: ${e.message}` }));
});

app.on('before-quit', () => { quitting = true; bridge.stop(); });
app.on('window-all-closed', () => { /* sigue en la bandeja */ });
