#!/usr/bin/env node
'use strict';

/**
 * Local test server. No dependencies.
 *
 *   node dev/server.js            -> http://localhost:4173
 *   PORT=8080 node dev/server.js
 *
 * Serves the repository as static files and opens the test bench at "/",
 * which shows the browser source and the control panel side by side.
 * Pages reload when a file under lower-thirds/ or dev/ changes.
 *
 * POST /__hotkey?action=toggle:1 writes the hotkey state file exactly like the
 * OBS Lua script does, so hotkeys can be tested without OBS.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';
const WATCHED = ['lower-thirds', 'dev'];
const HOTKEY_STATE_FILE = path.join(ROOT, 'lower-thirds', 'hotkeys', 'hotkeys-state.js');
const HOTKEY_ACTION = /^[a-z]+(:\d{1,2}){0,2}$/;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const reloadClients = new Set();

function sendText(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

function resolveFile(urlPath) {
  const relative = urlPath === '/' ? 'dev/index.html' : decodeURIComponent(urlPath).replace(/^\/+/, '');
  const file = path.resolve(ROOT, relative);
  const insideRoot = file === ROOT || file.startsWith(ROOT + path.sep);
  return insideRoot ? file : null;
}

function serveReloadStream(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  res.write('retry: 1000\n\n');
  reloadClients.add(res);
  req.on('close', () => reloadClients.delete(res));
}

let hotkeyCount = 0;

function hotkeyState(action) {
  hotkeyCount += 1;
  const seq = `${Math.floor(Date.now() / 1000)}-${hotkeyCount}`;
  return `window.ALT_HOTKEY_STATE = { seq: "${seq}", action: "${action}" };\n`;
}

function writeHotkey(action, res) {
  if (!HOTKEY_ACTION.test(action || '')) {
    sendText(res, 400, 'Unknown action');
    return;
  }
  fs.writeFile(HOTKEY_STATE_FILE, hotkeyState(action), (error) => {
    if (error) sendText(res, 500, error.message);
    else sendText(res, 200, 'ok');
  });
}

function serveFile(file, res) {
  fs.stat(file, (statError, stats) => {
    if (statError || !stats.isFile()) {
      sendText(res, 404, 'Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch (error) {
    sendText(res, 400, 'Bad request');
    return;
  }
  const urlPath = url.pathname;

  if (urlPath === '/__hotkey' && req.method === 'POST') {
    writeHotkey(url.searchParams.get('action'), res);
    return;
  }

  if (urlPath === '/__reload') {
    serveReloadStream(req, res);
    return;
  }

  let file;
  try {
    file = resolveFile(urlPath);
  } catch (error) {
    file = null;
  }
  if (!file) {
    sendText(res, 403, 'Forbidden');
    return;
  }
  serveFile(file, res);
});

function watchForChanges() {
  let pending = null;
  const notify = (event, filename) => {
    // The hotkey state file changes on every key press; that is not a code change.
    if (filename && path.basename(filename) === path.basename(HOTKEY_STATE_FILE)) return;
    clearTimeout(pending);
    pending = setTimeout(() => {
      reloadClients.forEach((client) => client.write('data: reload\n\n'));
    }, 80);
  };
  WATCHED.forEach((dir) => {
    const target = path.join(ROOT, dir);
    if (!fs.existsSync(target)) return;
    try {
      fs.watch(target, { recursive: true }, notify);
    } catch (error) {
      console.warn(`Live reload is off for ${dir}/ (${error.message})`);
    }
  });
}

server.listen(PORT, HOST, () => {
  // Like the Lua script does when OBS loads it: give the panel a starting point.
  fs.writeFileSync(HOTKEY_STATE_FILE, hotkeyState('none'));
  watchForChanges();
  console.log(`Lower thirds test bench:  http://localhost:${PORT}/`);
  console.log(`  browser source:         http://localhost:${PORT}/lower-thirds/source.html`);
  console.log(`  control panel:          http://localhost:${PORT}/lower-thirds/panel.html`);
});
