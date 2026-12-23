// Aviso de versión nueva: pregunta a GitHub cuál es el último release. No envía datos del usuario y se puede apagar en Ajustes.
export const RELEASES_PAGE = 'https://github.com/francoaalarcon/chaski/releases/latest';
const API = 'https://api.github.com/repos/francoaalarcon/chaski/releases/latest';

export function isNewer(tag, current) {
  const parse = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v))?.slice(1).map(Number);
  const a = parse(tag); const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

// Devuelve la versión nueva o null. Sin conexión o sin releases: null, sin molestar.
export async function checkForUpdate(current, fetcher = fetch) {
  try {
    const r = await fetcher(API, { headers: { 'User-Agent': 'Chaski', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    const { tag_name: tag } = await r.json();
    return isNewer(tag, current) ? String(tag).replace(/^v/, '') : null;
  } catch { return null; }
}
