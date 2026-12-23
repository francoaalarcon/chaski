// Genera assets/icon.png (512) y assets/icon.ico (16–256) desde assets/icon.svg usando Edge/Chrome sin ventana.
// Uso: node scripts/build-icons.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SVG = fs.readFileSync(path.join(ROOT, 'assets', 'icon.svg'), 'utf8');
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const browser = BROWSERS.find((p) => fs.existsSync(p));
if (!browser) throw new Error('No encuentro Edge ni Chrome para rasterizar el SVG.');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chaski-icon-'));
const render = (size) => {
  const html = path.join(tmp, `i${size}.html`);
  const out = path.join(tmp, `i${size}.png`);
  fs.writeFileSync(html, `<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${SVG}`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${out}`, pathToFileURL(html).href], { stdio: 'ignore' });
  return fs.readFileSync(out);
};

const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = new Map(sizes.map((s) => [s, render(s)]));
fs.writeFileSync(path.join(ROOT, 'assets', 'icon.png'), render(512));

// ICO con PNG incrustados (válido desde Windows Vista).
const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const dirs = []; const bodies = [];
for (const s of sizes) {
  const data = pngs.get(s); const d = Buffer.alloc(16);
  d.writeUInt8(s === 256 ? 0 : s, 0); d.writeUInt8(s === 256 ? 0 : s, 1); d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6);
  d.writeUInt32LE(data.length, 8); d.writeUInt32LE(offset, 12);
  offset += data.length; dirs.push(d); bodies.push(data);
}
fs.writeFileSync(path.join(ROOT, 'assets', 'icon.ico'), Buffer.concat([head, ...dirs, ...bodies]));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('Iconos generados: assets/icon.png y assets/icon.ico');
