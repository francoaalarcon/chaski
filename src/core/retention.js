// Borrado por antigüedad: quita del archivo los mensajes anteriores al plazo elegido y sus archivos. 0 días = no borrar nunca.
import fs from 'node:fs';
import path from 'node:path';

export const cutoffFor = (days, now = Date.now()) => (Number(days) > 0 ? Math.floor(now / 1000) - Number(days) * 86400 : 0);

function split(dataDir, days) {
  const file = path.join(dataDir, 'archive', 'messages.jsonl'); const cutoff = cutoffFor(days);
  const keep = []; const old = [];
  if (!cutoff) return { file, keep, old };
  let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { return { file, keep, old }; }
  for (const line of text.split('\n')) {
    if (!line) continue;
    let r; try { r = JSON.parse(line); } catch { keep.push(line); continue; } // una línea dañada no se descarta
    if (r.ts < cutoff) old.push(r); else keep.push(line);
  }
  return { file, keep, old };
}

export const countOlder = (dataDir, days) => split(dataDir, days).old.length;

// Síncrono a propósito: el puente escribe en el mismo proceso, así no se cruza con un mensaje entrante.
export function prune(dataDir, days) {
  const { file, keep, old } = split(dataDir, days);
  if (!old.length) return 0;
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, keep.length ? `${keep.join('\n')}\n` : '');
  fs.renameSync(tmp, file);
  const media = path.resolve(dataDir, 'archive', 'media');
  for (const r of old) {
    if (!r.file) continue;
    const f = path.resolve(dataDir, 'archive', r.file);
    if (f.startsWith(media + path.sep)) fs.rmSync(f, { force: true }); // nunca fuera de la carpeta de archivos
  }
  return old.length;
}
