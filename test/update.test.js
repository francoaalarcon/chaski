import test from 'node:test';
import assert from 'node:assert/strict';
import { checkForUpdate, isNewer } from '../src/core/update.js';

test('versions are compared as numbers', () => {
  assert.equal(isNewer('v0.10.0', '0.9.0'), true);
  assert.equal(isNewer('v0.9.0', '0.9.0'), false);
  assert.equal(isNewer('v0.8.9', '0.9.0'), false);
  assert.equal(isNewer('not-a-version', '0.9.0'), false);
});

test('the update check stays quiet when it fails', async () => {
  assert.equal(await checkForUpdate('0.9.0', async () => ({ ok: false })), null);
  assert.equal(await checkForUpdate('0.9.0', async () => { throw new Error('offline'); }), null);
  assert.equal(await checkForUpdate('0.9.0', async () => ({ ok: true, json: async () => ({ tag_name: 'v0.9.1' }) })), '0.9.1');
});
