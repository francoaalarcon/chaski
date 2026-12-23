// Puente simulado para probar la interfaz sin conectarse a WhatsApp (npm run app:demo).
// Recorre: QR de vinculación -> conexión -> pendientes que llegan de golpe -> mensajes y archivos en vivo.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import QRCode from 'qrcode';

const CHATS = [
  { name: 'Marketing team', group: true }, { name: 'Family', group: true }, { name: 'Web project — Clients', group: true },
  { name: 'Carla Reed', group: false }, { name: 'Daniel Ross', group: false }, { name: 'Suppliers', group: true },
];
const PEOPLE = ['Carla', 'Daniel', 'Lucy', 'Matt', 'Sophie', 'Andrew'];
const TEXTS = [
  'I just sent the updated quote 👍', 'Can we meet tomorrow at 10?', 'Thanks, it looks great.',
  'Attaching the final design for review', 'Remember to pay the invoice before Friday', 'Good morning everyone!',
  'Does anyone have the folder link?', 'Done, the changes are on the server', 'I will drop by the office tomorrow',
];
const FILES = [
  ['image', 'IMG-2026-quote.jpg', 420_000], ['document', 'Proposal.pdf', 1_850_000], ['audio', 'voice-note.ogg', 88_000],
  ['video', 'progress.mp4', 14_200_000], ['image', 'screenshot.png', 310_000], ['document', 'Invoice-0045.pdf', 240_000],
];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class DemoBridge extends EventEmitter {
  #n = 0; #stopped = false;
  constructor({ dataDir }) {
    super(); this.dir = dataDir;
    fs.mkdirSync(path.join(dataDir, 'archive'), { recursive: true }); // carpeta temporal de la demo
    fs.writeFileSync(path.join(dataDir, 'archive', 'messages.jsonl'), '');
  }
  setOptions() {}
  #save(r) { fs.appendFileSync(path.join(this.dir, 'archive', 'messages.jsonl'), `${JSON.stringify({ from_me: false, sender_jid: 'demo', text: '', at: new Date(r.ts * 1000).toISOString(), ...r })}\n`); }
  get dataDir() { return this.dir; }
  #e(e) { this.emit('event', e); }
  async stop() { this.#stopped = true; }

  #msg(backlog) {
    const chat = rnd(CHATS); const who = rnd(PEOPLE); this.#n++;
    const ts = Math.floor(Date.now() / 1000) - (backlog ? Math.floor(Math.random() * 86400 * 2) : 0);
    const text = rnd(TEXTS);
    this.#save({ id: `demo-${this.#n}`, chat_jid: chat.name, chat_name: chat.name, sender_name: chat.group ? who : chat.name, kind: 'text', text, ts });
    this.#e({ type: 'message', id: `demo-${this.#n}`, chat: chat.name, chatJid: chat.name, isGroup: chat.group, sender: chat.group ? who : chat.name, kind: 'text', text, ts, backlog, fromMe: false });
  }

  async #file(backlog) {
    const [kind, name, size] = rnd(FILES); const chat = rnd(CHATS); const id = `demo-f${++this.#n}`;
    const base = { type: 'file', id, name, kind, chat: chat.name, size };
    this.#e({ type: 'message', id: `demo-m${this.#n}`, chat: chat.name, chatJid: chat.name, isGroup: chat.group, sender: rnd(PEOPLE), kind, text: '', ts: Math.floor(Date.now() / 1000), backlog, fromMe: false });
    this.#save({ id: `demo-m${this.#n}`, chat_jid: chat.name, chat_name: chat.name, sender_name: chat.name, kind, filename: name, file: `media/demo/${name}`, size, ts: Math.floor(Date.now() / 1000) });
    this.#e({ ...base, status: 'queued' });
    await wait(300 + Math.random() * 600);
    this.#e({ ...base, status: 'downloading' });
    await wait(900 + Math.random() * 2200);
    this.#e({ ...base, status: Math.random() < 0.08 ? 'error' : 'done', error: 'offline' });
  }

  async start() {
    this.#e({ type: 'state', phase: 'starting' });
    await wait(800);
    this.#e({ type: 'state', phase: 'needs-login' });
    this.#e({ type: 'qr', dataUrl: await QRCode.toDataURL('CHASKI-DEMO-NO-FUNCIONA', { width: 360, margin: 1 }) });
    await wait(6000);
    this.#e({ type: 'state', phase: 'connecting', offlineSince: Math.floor(Date.now() / 1000) - 3 * 86400 });
    await wait(1500);
    this.#e({ type: 'state', phase: 'online', offlineSince: Math.floor(Date.now() / 1000) - 3 * 86400 });
    this.#e({ type: 'backlog', active: true, received: 0 });
    for (let i = 1; i <= 46 && !this.#stopped; i++) {
      this.#msg(true);
      if (i % 6 === 0) this.#file(true);
      this.#e({ type: 'backlog', active: true, received: i });
      await wait(120);
    }
    await wait(1500);
    this.#e({ type: 'backlog', active: false, received: 46 });
    while (!this.#stopped) {
      await wait(1500 + Math.random() * 3500);
      if (Math.random() < 0.3) this.#file(false); else this.#msg(false);
    }
  }
}
