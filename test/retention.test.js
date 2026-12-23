import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { countOlder, prune } from '../src/core/retention.js';
import { Archive } from '../src/core/archive.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chaski-ret-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const now = Math.floor(Date.now() / 1000);
const rec = (id, ts, file) => JSON.stringify({ id, chat_jid: 'a', chat_name: 'Ana', sender_name: 'Ana', kind: 'image', text: '', ts, at: new Date(ts * 1000).toISOString(), file });
function fixture(name) {
  const d = path.join(tmp, name); const a = path.join(d, 'archive'); fs.mkdirSync(path.join(a, 'media', 'a'), { recursive: true });
  for (const f of ['old.jpg', 'new.jpg']) fs.writeFileSync(path.join(a, 'media', 'a', f), 'x');
  fs.writeFileSync(path.join(d, 'keep.txt'), 'x');
  fs.writeFileSync(path.join(a, 'messages.jsonl'), [rec('1', now - 100 * 86400, 'media/a/old.jpg'), rec('2', now - 100 * 86400, '../keep.txt'), 'broken', rec('3', now, 'media/a/new.jpg')].join('\n') + '\n');
  return d;
}

test('forever deletes nothing', () => {
  const d = fixture('f'); assert.equal(prune(d, 0), 0);
  assert.ok(fs.existsSync(path.join(d, 'archive', 'media', 'a', 'old.jpg')));
});

test('old messages and their files go, the rest stays', () => {
  const d = fixture('g'); assert.equal(countOlder(d, 30), 2); assert.equal(prune(d, 30), 2);
  assert.equal(fs.existsSync(path.join(d, 'archive', 'media', 'a', 'old.jpg')), false);
  assert.ok(fs.existsSync(path.join(d, 'archive', 'media', 'a', 'new.jpg')));
  assert.ok(fs.existsSync(path.join(d, 'keep.txt'))); // una ruta fuera de «media» no se toca
  assert.match(fs.readFileSync(path.join(d, 'archive', 'messages.jsonl'), 'utf8'), /broken/);
});

test('files are listed and their paths stay inside the media folder', () => {
  const a = new Archive(fixture('h'));
  assert.equal(a.files({ kind: 'image' }).total, 3);
  assert.equal(a.files({ query: 'nothing' }).total, 0);
  assert.match(a.filePath('3'), /new\.jpg$/);
  assert.equal(a.filePath('2'), null);
});
