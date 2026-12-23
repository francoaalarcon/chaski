// Lectura (solo lectura) del archivo de Chaski: mensajes, chats y búsqueda. Lo usa el servidor MCP.
import fs from 'node:fs';
import path from 'node:path';

const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Carpeta de datos: CHASKI_DATA_DIR > config.json (dataDir) > null
export function findDataDir() {
  if (process.env.CHASKI_DATA_DIR) return process.env.CHASKI_DATA_DIR;
  try {
    const cfgDir = process.env.CHASKI_CONFIG_DIR || path.join(process.env.APPDATA || '', 'Chaski');
    return JSON.parse(fs.readFileSync(path.join(cfgDir, 'config.json'), 'utf8')).dataDir || null;
  } catch { return null; }
}

export class Archive {
  constructor(dataDir) { this.dir = dataDir; this.file = path.join(dataDir, 'archive', 'messages.jsonl'); }

  #cache = null;

  messages() {
    // Se vuelve a leer solo si el archivo cambió: la interfaz busca mientras se escribe.
    let stamp = ''; try { const s = fs.statSync(this.file); stamp = `${s.size}:${s.mtimeMs}`; } catch { return []; }
    if (this.#cache?.stamp === stamp) return this.#cache.list;
    const map = new Map();
    let text = ''; try { text = fs.readFileSync(this.file, 'utf8'); } catch { return []; }
    for (const l of text.split('\n')) { if (!l) continue; try { const r = JSON.parse(l); map.set(r.id, r); } catch { /* línea dañada */ } }
    const list = [...map.values()].sort((a, b) => a.ts - b.ts);
    this.#cache = { stamp, list };
    return list;
  }

  files({ query, kind, limit = 200 } = {}) {
    const q = norm(query);
    const hits = this.messages().filter((m) => m.file && (!kind || m.kind === kind) && (!q || norm(`${m.filename || ''} ${m.chat_name} ${m.sender_name} ${m.text}`).includes(q)));
    return { total: hits.length, items: hits.slice(-limit).reverse().map((m) => ({ id: m.id, name: m.filename || path.basename(m.file), kind: m.kind, chat: m.chat_name, at: m.at, size: m.size || 0 })) };
  }

  // Ruta de un archivo guardado, solo si queda dentro de la carpeta de archivos.
  filePath(id) {
    const m = this.messages().find((x) => x.id === id); if (!m?.file) return null;
    const media = path.resolve(this.dir, 'archive', 'media'); const f = path.resolve(this.dir, 'archive', m.file);
    return f.startsWith(media + path.sep) ? f : null;
  }

  status() {
    const all = this.messages(); const last = all[all.length - 1];
    return { dataDir: this.dir, messages: all.length, chats: new Set(all.map((m) => m.chat_jid)).size, lastMessageAt: last?.at || null };
  }

  chats(query) {
    const q = norm(query); const by = new Map();
    for (const m of this.messages()) {
      const c = by.get(m.chat_jid) || { id: m.chat_jid, name: m.chat_name, messages: 0, lastAt: null };
      c.messages++; c.lastAt = m.at; c.name = m.chat_name || c.name; by.set(m.chat_jid, c);
    }
    return [...by.values()].filter((c) => !q || norm(c.name).includes(q) || norm(c.id).includes(q)).sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
  }

  #pick(chat) {
    const list = this.chats(chat); const byId = list.find((c) => c.id === chat);
    if (byId) return [byId];
    // Cualquiera puede ponerse el nombre de otro chat: si hay dos iguales, se pregunta en vez de elegir.
    const exact = list.filter((c) => norm(c.name) === norm(chat));
    return exact.length ? exact : list;
  }

  #shape(m) {
    const name = /^\s*(me|yo)\s*$/i.test(m.sender_name) ? '' : m.sender_name; // nadie puede hacerse pasar por el usuario
    return { id: m.id, chat: m.chat_name, from_me: !!m.from_me, from: m.from_me ? 'me' : (name || m.sender_jid), at: m.at, kind: m.kind, text: m.text || '',
      file: m.file ? path.join(this.dir, 'archive', m.file) : undefined, file_error: m.file_error, seconds: m.seconds, filename: m.filename || undefined };
  }

  read(chat, { days, limit = 100 } = {}) {
    const hit = this.#pick(chat);
    if (hit.length !== 1) return { error: hit.length ? 'ambiguous' : 'not_found', candidates: hit.slice(0, 10).map((c) => ({ id: c.id, name: c.name, lastAt: c.lastAt })) };
    const since = days ? Date.now() / 1000 - days * 86400 : 0;
    const msgs = this.messages().filter((m) => m.chat_jid === hit[0].id && m.ts >= since);
    return { chat: hit[0].name, total: msgs.length, messages: msgs.slice(-limit).map((m) => this.#shape(m)) };
  }

  search(text, { chat, days, limit = 50 } = {}) {
    const q = norm(text); const ids = chat ? new Set(this.#pick(chat).map((c) => c.id)) : null;
    const since = days ? Date.now() / 1000 - days * 86400 : 0;
    const hits = this.messages().filter((m) => m.ts >= since && (!ids || ids.has(m.chat_jid)) && (norm(m.text).includes(q) || norm(m.filename).includes(q)));
    return { total: hits.length, messages: hits.slice(-limit).map((m) => this.#shape(m)) };
  }
}
