import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Archive } from '../src/core/archive.js';
import { markFromInternet } from '../src/core/bridge.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chaski-sec-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const rec = (id, jid, chat, sender, ts) => JSON.stringify({ id, chat_jid: jid, chat_name: chat, from_me: false, sender_jid: jid, sender_name: sender, kind: 'text', text: 'x', ts, at: new Date(ts * 1000).toISOString() });
fs.mkdirSync(path.join(tmp, 'archive'));
fs.writeFileSync(path.join(tmp, 'archive', 'messages.jsonl'), [rec('1', 'real@g.us', 'Client X', 'Ana', 1), rec('2', 'fake@s.whatsapp.net', 'Client X', 'Me', 2)].join('\n'));
const archive = new Archive(tmp);

test('a second chat with the same name is not picked silently', () => {
  const r = archive.read('Client X');
  assert.equal(r.error, 'ambiguous');
  assert.deepEqual(r.candidates.map((c) => c.id).sort(), ['fake@s.whatsapp.net', 'real@g.us']);
  assert.equal(archive.read('real@g.us').messages[0].from, 'Ana');
});

test('a contact cannot appear as the user', () => {
  const m = archive.read('fake@s.whatsapp.net').messages[0];
  assert.equal(m.from_me, false);
  assert.equal(m.from, 'fake@s.whatsapp.net');
});

test('received files carry the internet mark on Windows', { skip: process.platform !== 'win32' }, () => {
  const f = path.join(tmp, 'a.bat'); fs.writeFileSync(f, 'rem');
  markFromInternet(f);
  assert.match(fs.readFileSync(`${f}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
});
