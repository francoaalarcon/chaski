// Idioma de la app: el elegido en el instalador o en la interfaz se guarda en config.json.
import fs from 'node:fs';
import path from 'node:path';
import { configDir, loadConfig, saveConfig } from './settings.js';

export const LANGUAGES = ['en', 'es', 'pt-BR', 'hi', 'id', 'ar', 'ru'];
// Identificador primario de Windows (los 10 bits bajos del LCID) de cada idioma.
const BY_PRIMARY_ID = { 9: 'en', 10: 'es', 22: 'pt-BR', 57: 'hi', 33: 'id', 1: 'ar', 25: 'ru' };
export const fromLcid = (lcid) => BY_PRIMARY_ID[Number(lcid) & 0x3ff] || null;

// El archivo del instalador se consume una vez: la elección más reciente (instalador o interfaz) es la que vale.
export function savedLanguage() {
  const file = path.join(configDir(), 'installer-lang');
  try {
    const chosen = fromLcid(fs.readFileSync(file, 'utf8').trim());
    if (chosen) saveConfig({ language: chosen });
    fs.rmSync(file);
  } catch { /* sin elección pendiente */ }
  const l = loadConfig().language;
  return LANGUAGES.includes(l) ? l : null;
}
export function setLanguage(l) { if (LANGUAGES.includes(l)) saveConfig({ language: l }); }
