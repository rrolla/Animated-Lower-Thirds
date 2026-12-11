/*
 * The installed version, and where newer ones come from. The control panel
 * compares `version` with this same file on GitHub and says when an update is
 * waiting; update.bat then downloads it.
 *
 * Raise `version` (and "version" in package.json) with every change that
 * should reach the streaming computer.
 */
window.ALT_VERSION = {
  version: '2.1.0',
  repo: 'rrolla/Animated-Lower-Thirds',
  branch: 'feature/disconakts-2026',
};
