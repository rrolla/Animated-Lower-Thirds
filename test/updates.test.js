'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { updates } = require('./helpers');

test('versions compare by number, not by text', () => {
  assert.ok(updates.compareVersions('2.10.0', '2.9.1') > 0);
  assert.ok(updates.compareVersions('2.1.0', '2.1.1') < 0);
  assert.equal(updates.compareVersions('2.1', '2.1.0'), 0);
});

test('the version is read from the text of version.js', () => {
  assert.equal(updates.parseVersion("window.ALT_VERSION = {\n  version: '2.3.4',\n};"), '2.3.4');
  assert.equal(updates.parseVersion('<html>Not found</html>'), null);
});

test('version.js and package.json carry the same version', () => {
  const root = path.join(__dirname, '..');
  const text = fs.readFileSync(path.join(root, 'lower-thirds', 'version.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(updates.parseVersion(text), pkg.version);
});

test('update.bat downloads from the repository and branch named in version.js', () => {
  const root = path.join(__dirname, '..');
  const text = fs.readFileSync(path.join(root, 'lower-thirds', 'version.js'), 'utf8');
  const bat = fs.readFileSync(path.join(root, 'update.bat'), 'utf8');
  const repo = /repo:\s*'([^']+)'/.exec(text)[1];
  const branch = /branch:\s*'([^']+)'/.exec(text)[1];
  assert.ok(bat.includes('-Repo "' + repo + '"'));
  assert.ok(bat.includes('-Branch "' + branch + '"'));
});

test('checking reports a newer version only, and never fails without a network', async () => {
  const installed = { version: '2.1.0', repo: 'someone/plugin', branch: 'main' };
  const realFetch = globalThis.fetch;
  const answer = (text, ok) => () => Promise.resolve({ ok: ok !== false, text: () => Promise.resolve(text) });
  try {
    globalThis.fetch = answer("version: '2.2.0'");
    assert.equal(await updates.check(installed), '2.2.0');
    globalThis.fetch = answer("version: '2.1.0'");
    assert.equal(await updates.check(installed), null);
    globalThis.fetch = answer('Not found', false);
    assert.equal(await updates.check(installed), null);
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    assert.equal(await updates.check(installed), null);
    assert.equal(await updates.check(null), null);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(updates.versionUrl(installed), 'https://raw.githubusercontent.com/someone/plugin/main/lower-thirds/version.js');
});
