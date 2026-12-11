/**
 * Asks GitHub whether a newer version than the installed one exists.
 * It only looks; installing is done by update.bat in the plugin folder,
 * because a page in OBS cannot write files.
 */
(function (ALT) {
  'use strict';

  /** "2.10.0" vs "2.9.1": > 0 when `a` is newer, < 0 when older, 0 when equal. */
  function compareVersions(a, b) {
    const parts = (value) => String(value).split('.').map((part) => parseInt(part, 10) || 0);
    const left = parts(a);
    const right = parts(b);
    for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
      const difference = (left[i] || 0) - (right[i] || 0);
      if (difference !== 0) return difference;
    }
    return 0;
  }

  /** Reads the version out of the text of a version.js file. */
  function parseVersion(text) {
    const match = /version:\s*['"](\d+(?:\.\d+){0,3})['"]/.exec(String(text));
    return match ? match[1] : null;
  }

  function versionUrl(installed) {
    return 'https://raw.githubusercontent.com/' + installed.repo + '/' + installed.branch + '/lower-thirds/version.js';
  }

  /**
   * Resolves with the newer version ("2.2.0"), or null when there is none or
   * GitHub cannot be reached. Never rejects: no network is not an error here.
   */
  function check(installed) {
    if (!installed || !installed.version || !installed.repo || !installed.branch) return Promise.resolve(null);
    return fetch(versionUrl(installed), { cache: 'no-store' })
      .then((response) => (response.ok ? response.text() : ''))
      .then((text) => {
        const latest = parseVersion(text);
        return latest && compareVersions(latest, installed.version) > 0 ? latest : null;
      })
      .catch(() => null);
  }

  ALT.updates = { compareVersions, parseVersion, versionUrl, check };
})((globalThis.ALT = globalThis.ALT || {}));
