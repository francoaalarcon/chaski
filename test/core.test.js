import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Todo ocurre en carpetas temporales: ni la configuración ni el perfil reales se tocan.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chaski-test-'));
process.env.USERPROFILE = process.env.HOME = path.join(tmp, 'home');
process.env.CHASKI_CONFIG_DIR = path.join(tmp, 'config');
delete process.env.CHASKI_DATA_DIR;
const s = await import('../src/core/settings.js');
const { Archive } = await import('../src/core/archive.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const reset = () => fs.rmSync(process.env.CHASKI_CONFIG_DIR, { recursive: true, force: true });

test('the linked session leaves the data folder', () => {
  reset(); const data = path.join(tmp, 'd1'); put(path.join(data, 'auth', 'creds.json'), '{"a":1}');
  assert.equal(s.migrateAuth(data), s.authDir());
  assert.equal(fs.readFileSync(path.join(s.authDir(), 'creds.json'), 'utf8'), '{"a":1}');
  assert.equal(fs.existsSync(path.join(data, 'auth')), false);
});

test('the session is copied when it cannot be moved', () => {
  reset(); const data = path.join(tmp, 'd3'); put(path.join(data, 'auth', 'creds.json'), 'c');
  assert.equal(s.migrateAuth(data, () => { throw new Error('EXDEV'); }), s.authDir());
  assert.equal(fs.readFileSync(path.join(s.authDir(), 'creds.json'), 'utf8'), 'c');
  assert.equal(fs.existsSync(path.join(data, 'auth')), false);
  assert.equal(fs.existsSync(`${s.authDir()}.tmp`), false);
});

test('an existing session is never overwritten', () => {
  reset(); const data = path.join(tmp, 'd2'); put(path.join(data, 'auth', 'creds.json'), 'old'); put(path.join(s.authDir(), 'creds.json'), 'new');
  s.migrateAuth(data);
  assert.equal(fs.readFileSync(path.join(s.authDir(), 'creds.json'), 'utf8'), 'new');
});

test('moving the data folder moves the archive', () => {
  reset(); const from = path.join(tmp, 'm1'); const to = path.join(tmp, 'm2'); put(path.join(from, 'archive', 'messages.jsonl'), '{}\n');
  s.saveConfig({ pendingMove: { from, to } });
  assert.equal(s.applyPendingMove().moved, true);
  assert.ok(fs.existsSync(path.join(to, 'archive', 'messages.jsonl')));
  assert.equal(fs.existsSync(path.join(from, 'archive')), false);
});

test('synced folders are detected', () => {
  assert.equal(s.isSyncedFolder(path.join(tmp, 'OneDrive - Acme', 'Chaski')), true);
  assert.equal(s.isSyncedFolder(path.join(tmp, 'Dropbox', 'Chaski')), true);
  assert.equal(s.isSyncedFolder(path.join(tmp, 'Documents', 'Chaski')), false);
});

test('delete all removes Chaski data and keeps other files', () => {
  reset(); const data = path.join(tmp, 'x');
  put(path.join(data, 'archive', 'messages.jsonl'), '{}\n'); put(path.join(data, 'mine.txt'), 'keep'); put(path.join(data, 'auth', 'mine.txt'), 'keep'); put(path.join(s.authDir(), 'creds.json'), '{}');
  s.saveConfig({ dataDir: data }); s.writeAgentFiles(data, { skill: true });
  s.deleteAllData(data);
  for (const p of [path.join(data, 'archive'), path.join(data, 'CHASKI.md'), s.authDir(), s.configFile(), s.agentSkillFile()]) assert.equal(fs.existsSync(p), false, p);
  assert.equal(fs.readFileSync(path.join(data, 'mine.txt'), 'utf8'), 'keep');
  assert.equal(fs.readFileSync(path.join(data, 'auth', 'mine.txt'), 'utf8'), 'keep'); // una carpeta «auth» ajena
});

test('delete all keeps foreign files inside an archive folder', () => {
  reset(); const data = path.join(tmp, 'y'); put(path.join(data, 'archive', 'messages.jsonl'), '{}\n'); put(path.join(data, 'archive', 'taxes.pdf'), 'keep');
  s.deleteAllData(data);
  assert.equal(fs.existsSync(path.join(data, 'archive', 'messages.jsonl')), false);
  assert.equal(fs.readFileSync(path.join(data, 'archive', 'taxes.pdf'), 'utf8'), 'keep');
});

test('a hand-written chaski-leer skill is not overwritten or removed', () => {
  reset(); fs.rmSync(path.dirname(s.agentSkillFile()), { recursive: true, force: true }); put(s.agentSkillFile(), 'mine');
  s.writeAgentFiles(path.join(tmp, 'k2'), { skill: true }); s.removeAgentSkill();
  assert.equal(fs.readFileSync(s.agentSkillFile(), 'utf8'), 'mine');
  fs.rmSync(path.dirname(s.agentSkillFile()), { recursive: true, force: true });
});

test('the skill is chaski-leer and replaces only the generated old one', () => {
  reset(); fs.rmSync(path.dirname(s.agentSkillFile()), { recursive: true, force: true }); const skills = path.join(process.env.USERPROFILE, '.claude', 'skills'); const old = path.join(skills, 'chaski', 'SKILL.md');
  put(old, 'written by the user');
  s.writeAgentFiles(path.join(tmp, 'k1'), { skill: true });
  assert.match(fs.readFileSync(path.join(skills, 'chaski-leer', 'SKILL.md'), 'utf8'), /^name: chaski-leer$/m);
  assert.ok(fs.existsSync(old));
  put(old, fs.readFileSync(s.agentSkillFile(), 'utf8'));
  s.writeAgentFiles(path.join(tmp, 'k1'), { skill: true });
  assert.equal(fs.existsSync(old), false);
});

const msg = (id, text) => JSON.stringify({ id, chat_jid: '1@s.whatsapp.net', chat_name: 'Ana', from_me: false, sender_jid: '1@s.whatsapp.net', sender_name: 'Ana', kind: 'text', text, ts: 1_700_000_000, at: '2023-11-14T22:13:20.000Z' });

test('the archive is read and searched ignoring accents', () => {
  const data = path.join(tmp, 'a'); put(path.join(data, 'archive', 'messages.jsonl'), `${msg('1', 'Reunión mañana')}\nbroken line\n`);
  const a = new Archive(data);
  assert.equal(a.status().messages, 1);
  assert.equal(a.search('reunion').total, 1);
  assert.equal(a.read('ana').messages[0].text, 'Reunión mañana');
});

test('the MCP server answers over stdio', () => {
  const data = path.join(tmp, 'a2'); put(path.join(data, 'archive', 'messages.jsonl'), `${msg('1', 'hola')}\n`);
  const server = fileURLToPath(new URL('../src/mcp/server.js', import.meta.url));
  const input = [{ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'chaski_search', arguments: { text: 'hola' } } }].map((m) => JSON.stringify(m)).join('\n');
  const out = spawnSync(process.execPath, [server], { input: `${input}\n`, env: { ...process.env, CHASKI_DATA_DIR: data }, encoding: 'utf8' }).stdout.trim().split('\n').map(JSON.parse);
  assert.equal(out[0].result.serverInfo.name, 'chaski');
  assert.match(out[1].result.content[0].text, /"total": 1/);
});

const lang = await import('../src/core/language.js');
test('the installer language is applied once and the app choice wins afterwards', () => {
  reset(); put(path.join(process.env.CHASKI_CONFIG_DIR, 'installer-lang'), '1046');
  assert.equal(lang.savedLanguage(), 'pt-BR');
  lang.setLanguage('ru');
  assert.equal(lang.savedLanguage(), 'ru');
  assert.equal(lang.fromLcid(3082), 'es');
  assert.equal(lang.fromLcid(1036), null);
});
