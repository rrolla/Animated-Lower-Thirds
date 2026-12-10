/**
 * OBS hotkeys.
 *
 * A dock page cannot receive OBS hotkeys directly, and a file:// page cannot
 * read files, but it can load a script. So hotkeys/lower-thirds-hotkeys.lua
 * rewrites hotkeys/hotkeys-state.js on every key press:
 *
 *     window.ALT_HOTKEY_STATE = { seq: "1733790000-4", action: "toggle:1" };
 *
 * and this module re-loads that script a few times per second, reporting the
 * action whenever `seq` changes. Off unless enabled in the panel settings.
 */
(function (ALT) {
  'use strict';

  const STATE_SCRIPT = 'hotkeys/hotkeys-state.js';
  const POLL_MS = 200;

  /** Starts polling. Returns a function that stops it. */
  function watch(onAction) {
    let lastSeq = null; // null until the first successful load, which is only a baseline
    let loading = false;
    let request = 0;

    function poll() {
      if (loading) return;
      loading = true;

      const script = document.createElement('script');
      script.src = STATE_SCRIPT + '?' + (request += 1);
      const done = () => {
        loading = false;
        script.remove();
      };
      script.onerror = done;
      script.onload = () => {
        done();
        const current = window.ALT_HOTKEY_STATE;
        if (!current || current.seq === lastSeq) return;
        const isBaseline = lastSeq === null;
        lastSeq = current.seq;
        if (!isBaseline) onAction(current.action);
      };
      document.head.appendChild(script);
    }

    const timer = setInterval(poll, POLL_MS);
    poll();
    return () => clearInterval(timer);
  }

  ALT.hotkeys = { watch };
})((globalThis.ALT = globalThis.ALT || {}));
