/**
 * Downloads the supporter list and logos for the supporter line.
 *
 *   npm run supporters
 *
 * The browser cannot read the website directly (it sends no CORS headers), and
 * the stream should not depend on it being reachable, so the list is copied
 * into the plugin: lower-thirds/supporters/supporters.js plus logos/.
 * Run it again whenever the supporters on the website change.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SITE = 'https://aiziet.disconakts.lv';
const LIST_URL = SITE + '/api/partners';
const OUT_DIR = path.join(__dirname, '..', 'lower-thirds', 'supporters');
const LOGO_DIR = path.join(OUT_DIR, 'logos');
const DATA_FILE = path.join(OUT_DIR, 'supporters.js');

const LOGO_TYPES = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

/** A link to one of these is a social profile, not the supporter's own web page. */
const SOCIAL_HOSTS = ['facebook.com', 'instagram.com', 'youtube.com', 'tiktok.com', 'x.com', 'twitter.com', 'linkedin.com'];

/** "https://www.dkn.lv/" -> "dkn.lv"; '' when the supporter has no web page of its own. */
function webAddress(href) {
  let host;
  try {
    host = new URL(href).hostname.toLowerCase().replace(/^www\./, '');
  } catch (error) {
    return '';
  }
  const isSocial = SOCIAL_HOSTS.some((social) => host === social || host.endsWith('.' + social));
  return isSocial ? '' : host;
}

async function download(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'lower-thirds-supporters' } });
  if (!response.ok) throw new Error(url + ' answered ' + response.status);
  return response;
}

function fileNameFor(id, logoUrl) {
  const extension = path.extname(new URL(logoUrl).pathname).toLowerCase();
  if (!LOGO_TYPES.includes(extension)) throw new Error('unsupported logo type ' + extension);
  return id + extension;
}

async function main() {
  const list = await (await download(LIST_URL)).json();
  const partners = (Array.isArray(list.partners) ? list.partners : []).filter(
    (partner) => partner && partner.enabled !== false && typeof partner.name === 'string'
  );
  if (partners.length === 0) throw new Error('the website returned no supporters; nothing was changed');

  fs.mkdirSync(LOGO_DIR, { recursive: true });
  const supporters = [];
  const keep = new Set();

  for (const [index, partner] of partners.entries()) {
    const id = String(partner.id || 'supporter-' + (index + 1)).toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const supporter = {
      id,
      name: partner.name.trim(),
      web: webAddress(partner.href),
      logo: null,
      scale: Number.isFinite(partner.scale) ? partner.scale : 1,
      mono: partner.tone === 'mono',
    };
    if (typeof partner.logo === 'string' && partner.logo) {
      try {
        const logoUrl = new URL(partner.logo, SITE).href;
        const fileName = fileNameFor(id, logoUrl);
        const bytes = Buffer.from(await (await download(logoUrl)).arrayBuffer());
        if (bytes.length > MAX_LOGO_BYTES) throw new Error('logo is larger than 5 MB');
        fs.writeFileSync(path.join(LOGO_DIR, fileName), bytes);
        keep.add(fileName);
        supporter.logo = 'supporters/logos/' + fileName;
      } catch (error) {
        console.warn('  no logo for ' + supporter.name + ': ' + error.message);
      }
    }
    supporters.push(supporter);
    console.log('  ' + supporter.name + (supporter.web ? ' – ' + supporter.web : '') + (supporter.logo ? '' : ' (name only)'));
  }

  // Remove logos of supporters that are no longer listed.
  for (const fileName of fs.readdirSync(LOGO_DIR)) {
    if (!keep.has(fileName)) fs.unlinkSync(path.join(LOGO_DIR, fileName));
  }

  const data = { source: SITE, fetchedAt: new Date().toISOString().slice(0, 10), supporters };
  fs.writeFileSync(
    DATA_FILE,
    '// Written by "npm run supporters" (dev/update-supporters.js). Do not edit by hand.\n' +
      'window.ALT_SUPPORTERS = ' + JSON.stringify(data, null, 2) + ';\n'
  );
  console.log(supporters.length + ' supporters saved to ' + path.relative(process.cwd(), DATA_FILE));
}

main().catch((error) => {
  console.error('Could not update the supporters: ' + error.message);
  process.exitCode = 1;
});
