// Solo desarrollo: con CHASKI_SHOT_DIR toma capturas de la ventana en momentos fijos del modo demo y cierra la app.
// Opcionales: CHASKI_SHOT_LANG (ej. ar) y CHASKI_SHOT_THEME (light|dark).
import fs from 'node:fs';
import path from 'node:path';

export function runShots(win, dir, app) {
  fs.mkdirSync(dir, { recursive: true });
  const lang = process.env.CHASKI_SHOT_LANG || '';
  const theme = process.env.CHASKI_SHOT_THEME || '';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => fs.writeFileSync(path.join(dir, `${name}.png`), (await win.webContents.capturePage()).toPNG());
  const js = (code) => win.webContents.executeJavaScript(code);
  win.webContents.once('did-finish-load', async () => {
    try {
      if (process.argv.includes('--setup')) { await wait(1500); await shot('0-ajustes-primera-vez'); await js(`document.querySelector('.settings .path .btn')?.focus()`); app.quit(); return; }
      if (lang || theme) {
        if (lang) await js(`localStorage.setItem('lang', ${JSON.stringify(lang)})`);
        if (theme) await js(`localStorage.setItem('theme', ${JSON.stringify(theme)})`);
        win.webContents.reload(); await wait(1500);
      }
      await wait(2200); await shot('1-vincular-aviso');
      await js(`document.querySelector('.check input')?.click()`); await wait(700); await shot('2-vincular-qr');
      await wait(9000); await shot('3-panel-recuperando');
      await wait(9000); await shot('4-panel-vivo');
      await js(`document.getElementById('btn-settings').click()`); await wait(2500); await shot('5-ajustes');
      await js(`document.querySelectorAll('#nav .btn')[1].click()`); await wait(1200);
      await js(`document.querySelector('.browse .rowbtn')?.click()`); await wait(900); await shot('6-chats');
      await js(`document.querySelectorAll('#nav .btn')[2].click()`); await wait(1500); await shot('7-archivos');
      await js(`localStorage.clear()`);
    } catch (e) { fs.writeFileSync(path.join(dir, 'error.txt'), String(e)); }
    app.quit();
  });
}
