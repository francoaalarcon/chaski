// Núcleo del puente: se vincula a WhatsApp como dispositivo vinculado (solo lectura), archiva mensajes y archivos
// en disco y emite eventos en tiempo real para la interfaz. No depende de ningún servidor externo.
//
// Eventos (todos por el canal 'event', con { type, ... }):
//   state    { phase, detail?, offlineSince? }  phases: starting | locked | needs-login | connecting | online | reconnecting | logged-out
//   qr       { dataUrl }                         código QR para vincular
//   message  { id, chat, chatJid, isGroup, sender, kind, text, ts, backlog, fromMe }
//   file     { id, name, kind, chat, size, status, error? }   status: queued | downloading | done | error | skipped
//   backlog  { active, received }                mensajes pendientes que llegan al reconectar
//   history  { progress, count, done }           sincronización de historial al vincular (WhatsApp informa %)
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import pino from 'pino';
import { cutoffFor } from './retention.js';
import QRCode from 'qrcode';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  getContentType,
  normalizeMessageContent,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';

const LOCK_PORT = 47831; // candado local: dos instancias con la misma sesión se expulsan entre sí
const BACKLOG_IDLE_MS = 20_000; // sin mensajes durante este tiempo = se acabó lo pendiente
const DOWNLOAD_SLOTS = 3;
const MIME_EXT = { 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'application/pdf': 'pdf' };
// Lo recibido de otra persona se marca «de Internet», como hace un navegador: Windows avisa antes de ejecutarlo.
export function markFromInternet(file) {
  if (process.platform !== 'win32') return;
  try { fs.writeFileSync(`${file}:Zone.Identifier`, '[ZoneTransfer]\r\nZoneId=3\r\n'); } catch { /* disco sin NTFS */ }
}
const safe = (t) => String(t).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);

export class Bridge extends EventEmitter {
  #dir; #auth; #archiveDir; #mediaDir; #file; #maxMb; #days;
  #sock = null; #lock = null; #stopped = false; #connected = false; #purged = false;
  #archived = new Set(); #lastTs = 0;
  #groupNames = new Map(); #contactNames = new Map();
  #backlog = { active: false, received: 0, timer: null };
  #dlQueue = []; #dlActive = 0;
  #logger = pino({ level: 'warn' });

  constructor({ dataDir, authDir = path.join(dataDir, 'auth'), maxFileMb = 100, retentionDays = 0 }) {
    super();
    this.#dir = dataDir;
    this.#auth = authDir;
    this.#archiveDir = path.join(dataDir, 'archive');
    this.#mediaDir = path.join(this.#archiveDir, 'media');
    this.#file = path.join(this.#archiveDir, 'messages.jsonl');
    this.#maxMb = maxFileMb;
    this.#days = retentionDays;
    fs.mkdirSync(this.#mediaDir, { recursive: true });
  }

  #emit(e) { this.emit('event', e); }
  #state(phase, extra = {}) { this.#emit({ type: 'state', phase, ...extra }); }

  get dataDir() { return this.#dir; }
  setOptions({ maxFileMb, retentionDays }) { this.#maxMb = maxFileMb; this.#days = retentionDays; }

  async start() {
    this.#state('starting');
    if (!(await this.#takeLock())) {
      this.#state('locked', { detail: 'Another WhatsApp bridge is already open on this PC. Close it and open Chaski again.' });
      return;
    }
    this.#loadArchive();
    await this.#connect();
  }

  async stop() {
    this.#stopped = true;
    clearTimeout(this.#backlog.timer);
    try { this.#sock?.end(undefined); } catch { /* ya cerrado */ }
    this.#lock?.close();
  }

  // Antes de «borrar todo»: desvincula el dispositivo (si hay conexión) y deja de escribir en disco.
  async unlink() {
    this.#stopped = true; this.#purged = true; this.#dlQueue = [];
    if (this.#connected) {
      try { await Promise.race([this.#sock.logout(), new Promise((r) => setTimeout(r, 5000))]); } catch { /* sin conexión: queda para el celular */ }
    }
    await this.stop();
  }

  #takeLock() {
    return new Promise((resolve) => {
      const srv = net.createServer();
      srv.once('error', () => resolve(false));
      srv.listen(LOCK_PORT, '127.0.0.1', () => { this.#lock = srv; resolve(true); });
    });
  }

  #loadArchive() {
    try {
      for (const line of fs.readFileSync(this.#file, 'utf8').split('\n')) {
        if (!line) continue;
        try { const r = JSON.parse(line); this.#archived.add(r.id); if (r.ts > this.#lastTs) this.#lastTs = r.ts; } catch { /* línea dañada */ }
      }
    } catch { /* aún no existe */ }
  }

  async #connect() {
    if (this.#stopped) return;
    const { state, saveCreds } = await useMultiFileAuthState(this.#auth);
    let version;
    try { ({ version } = await fetchLatestBaileysVersion()); } catch { /* versión por defecto */ }

    const sock = makeWASocket({
      version,
      auth: state,
      logger: this.#logger,
      browser: Browsers.windows('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false, // el celular sigue recibiendo sus notificaciones
    });
    this.#sock = sock;
    const registered = !!state.creds.registered;
    if (registered) this.#state('connecting', { offlineSince: this.#lastTs || null });

    sock.ev.on('creds.update', () => { if (!this.#purged) saveCreds(); });
    sock.ev.on('contacts.upsert', (l) => this.#noteContacts(l));
    sock.ev.on('contacts.update', (l) => this.#noteContacts(l));

    sock.ev.on('messaging-history.set', ({ contacts, messages, progress, isLatest }) => {
      this.#noteContacts(contacts);
      for (const m of messages || []) this.#ingest(m, { backlog: false, history: true });
      if (typeof progress === 'number' || isLatest) this.#emit({ type: 'history', progress: progress ?? null, count: messages?.length || 0, done: !!isLatest });
    });

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr, receivedPendingNotifications }) => {
      if (qr) {
        this.#state('needs-login');
        this.#emit({ type: 'qr', dataUrl: await QRCode.toDataURL(qr, { width: 360, margin: 1 }) });
      }
      if (receivedPendingNotifications) this.#endBacklog();
      if (connection === 'open') {
        this.#connected = true;
        this.#state('online', { offlineSince: this.#lastTs || null });
        this.#startBacklog();
        this.#loadGroups();
      }
      if (connection === 'close') {
        this.#connected = false;
        const code = lastDisconnect?.error?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
          this.#state('logged-out', { detail: 'The session was closed from the phone. Link again.' });
          fs.rmSync(this.#auth, { recursive: true, force: true }); // credenciales ya inválidas
          setTimeout(() => this.#connect().catch(() => {}), 1500);
        } else if (!this.#stopped) {
          this.#state('reconnecting', { detail: `Code ${code ?? '?'}` });
          setTimeout(() => this.#connect().catch(() => {}), 5000);
        }
      }
    });

    sock.ev.on('messages.upsert', ({ messages }) => {
      for (const msg of messages) this.#ingest(msg, { backlog: this.#backlog.active });
    });
  }

  // ---------- Pendientes que llegan al reconectar ----------
  #startBacklog() {
    this.#backlog.active = true; this.#backlog.received = 0;
    this.#emit({ type: 'backlog', active: true, received: 0 });
    this.#bumpBacklogTimer();
  }
  #bumpBacklogTimer() {
    clearTimeout(this.#backlog.timer);
    this.#backlog.timer = setTimeout(() => this.#endBacklog(), BACKLOG_IDLE_MS);
  }
  #endBacklog() {
    if (!this.#backlog.active) return;
    this.#backlog.active = false;
    clearTimeout(this.#backlog.timer);
    this.#emit({ type: 'backlog', active: false, received: this.#backlog.received });
  }

  // ---------- Nombres ----------
  #noteContacts(list) {
    for (const c of list || []) {
      const jid = c.phoneNumber && String(c.phoneNumber).includes('@') ? c.phoneNumber : c.id;
      // El nombre de la agenda manda; el que cada persona se pone solo rellena cuando no hay otro.
      const name = c.name || c.notify || c.verifiedName;
      if (jid && jid.endsWith('@s.whatsapp.net') && name && (c.name || !this.#contactNames.has(jid))) this.#contactNames.set(jid, name);
    }
  }
  async #loadGroups() {
    try {
      const groups = await this.#sock.groupFetchAllParticipating();
      for (const g of Object.values(groups)) this.#groupNames.set(g.id, g.subject);
      this.#writeDirectory();
    } catch { /* se reintenta al reconectar */ }
  }
  async #chatName(jid) {
    if (!jid.endsWith('@g.us')) return this.#contactNames.get(jid) || '';
    if (this.#groupNames.has(jid)) return this.#groupNames.get(jid);
    try { const m = await this.#sock.groupMetadata(jid); this.#groupNames.set(jid, m.subject); return m.subject; } catch { return ''; }
  }
  #writeDirectory() {
    const dir = {};
    for (const [jid, name] of this.#groupNames) dir[jid] = name;
    for (const [jid, name] of this.#contactNames) dir[jid] = name;
    try { fs.writeFileSync(path.join(this.#archiveDir, 'directory.json'), JSON.stringify(dir)); } catch { /* disco ocupado */ }
  }

  // ---------- Mensaje -> archivo + evento ----------
  #describe(msg) {
    const raw = msg.key.remoteJid;
    const jid = raw && raw.endsWith('@lid') && msg.key.remoteJidAlt ? msg.key.remoteJidAlt : raw;
    if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter') || jid.endsWith('@broadcast')) return null;
    const content = normalizeMessageContent(msg.message);
    if (!content) return null;
    const type = getContentType(content);
    const map = {
      conversation: ['text', content.conversation],
      extendedTextMessage: ['text', content.extendedTextMessage?.text],
      imageMessage: ['image', content.imageMessage?.caption],
      audioMessage: ['audio', ''],
      videoMessage: ['video', content.videoMessage?.caption],
      documentMessage: ['document', content.documentMessage?.caption],
    };
    if (!map[type]) return null; // reacciones, stickers, protocolo, encuestas…
    const isGroup = jid.endsWith('@g.us');
    const fromMe = !!msg.key.fromMe;
    const sender = isGroup ? (msg.key.participantAlt || msg.key.participant || '') : (fromMe ? '' : jid);
    if (msg.pushName && sender && !this.#contactNames.has(sender)) this.#contactNames.set(sender, msg.pushName);
    return {
      id: msg.key.id, jid, isGroup, fromMe, kind: map[type][0], text: map[type][1] || '', content, type,
      sender, senderName: fromMe ? 'Me' : (msg.pushName || this.#contactNames.get(sender) || ''),
      ts: Number(msg.messageTimestamp?.toString?.() ?? msg.messageTimestamp) || Math.floor(Date.now() / 1000),
    };
  }

  #ingest(msg, { backlog = false, history = false } = {}) {
    this.#archiveOne(msg, { backlog, history }).catch(() => {});
  }

  async #archiveOne(msg, { backlog, history }) {
    const m = this.#describe(msg);
    if (this.#purged || !m || this.#archived.has(m.id) || m.ts < cutoffFor(this.#days)) return;
    this.#archived.add(m.id);
    if (m.ts > this.#lastTs) this.#lastTs = m.ts;
    if (backlog) { this.#backlog.received++; this.#bumpBacklogTimer(); this.#emit({ type: 'backlog', active: true, received: this.#backlog.received }); }

    const chat = (await this.#chatName(m.jid)) || this.#contactNames.get(m.jid) || m.jid.split('@')[0];
    const rec = {
      id: m.id, chat_jid: m.jid, chat_name: chat, from_me: m.fromMe, sender_jid: m.sender, sender_name: m.senderName,
      kind: m.kind, text: m.text, ts: m.ts, at: new Date(m.ts * 1000).toISOString(),
    };
    const node = m.content[m.type] || {};
    const isMedia = ['image', 'audio', 'video', 'document'].includes(m.kind);
    if (isMedia) {
      rec.mime = String(node.mimetype || '').split(';')[0];
      rec.size = Number(node.fileLength?.toString?.() ?? node.fileLength) || 0;
      if (m.kind === 'document') rec.filename = node.fileName || '';
      if (m.kind === 'audio') rec.voice = !!node.ptt;
      if (m.kind === 'video' || m.kind === 'audio') rec.seconds = Number(node.seconds) || 0;
    }

    if (!history) {
      this.#emit({ type: 'message', id: m.id, chat, chatJid: m.jid, isGroup: m.isGroup, sender: m.senderName || m.sender.split('@')[0], kind: m.kind, text: m.text, ts: m.ts, backlog, fromMe: m.fromMe });
    }

    if (isMedia) {
      const fname = rec.filename || `${m.kind}-${m.id.slice(0, 8)}.${MIME_EXT[rec.mime] || rec.mime.split('/')[1] || 'bin'}`;
      if (rec.size > this.#maxMb * 1048576) {
        rec.file_error = `not downloaded: ${(rec.size / 1048576).toFixed(0)} MB (limit ${this.#maxMb})`;
        this.#emit({ type: 'file', id: m.id, name: fname, kind: m.kind, chat, size: rec.size, status: 'skipped', error: rec.file_error });
      } else {
        this.#emit({ type: 'file', id: m.id, name: fname, kind: m.kind, chat, size: rec.size, status: 'queued' });
        await this.#download(msg, m, rec, fname, chat);
      }
    }
    if (this.#purged) return;
    fs.appendFileSync(this.#file, JSON.stringify(rec) + '\n');
  }

  // Descargas con un máximo de DOWNLOAD_SLOTS a la vez (al reconectar pueden llegar cientos de archivos de golpe).
  #download(msg, m, rec, fname, chat) {
    return new Promise((resolve) => {
      this.#dlQueue.push(async () => {
        this.#emit({ type: 'file', id: m.id, name: fname, kind: m.kind, chat, size: rec.size, status: 'downloading' });
        try {
          const buffer = await downloadMediaMessage(msg, 'buffer', {}, { logger: this.#logger, reuploadRequest: this.#sock.updateMediaMessage });
          const ext = (rec.filename && path.extname(rec.filename).slice(1)) || MIME_EXT[rec.mime] || rec.mime.split('/')[1] || 'bin';
          if (this.#purged) return resolve();
          const dir = path.join(this.#mediaDir, safe(m.jid));
          fs.mkdirSync(dir, { recursive: true });
          const name = `${safe(m.id)}.${safe(ext)}`;
          fs.writeFileSync(path.join(dir, name), buffer);
          markFromInternet(path.join(dir, name));
          rec.file = path.join('media', safe(m.jid), name).replace(/\\/g, '/');
          rec.size = buffer.length;
          this.#emit({ type: 'file', id: m.id, name: fname, kind: m.kind, chat, size: rec.size, status: 'done' });
        } catch (e) {
          rec.file_error = `download failed: ${e.message}`;
          this.#emit({ type: 'file', id: m.id, name: fname, kind: m.kind, chat, size: rec.size, status: 'error', error: e.message });
        }
        resolve();
      });
      this.#pump();
    });
  }
  #pump() {
    while (this.#dlActive < DOWNLOAD_SLOTS && this.#dlQueue.length) {
      const job = this.#dlQueue.shift();
      this.#dlActive++;
      job().finally(() => { this.#dlActive--; this.#pump(); });
    }
  }
}
