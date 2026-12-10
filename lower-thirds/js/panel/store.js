/**
 * The control panel's single source of truth.
 *
 *   state     saved settings and content (see shared/model.js)
 *   runtimes  per lower third: switched on? which timing phase? (never saved,
 *             so nothing goes on air by itself when OBS starts)
 *   view      panel-only UI state
 *
 * The store saves `state`, runs the timing, and pushes what should be drawn to
 * the browser source whenever anything relevant changes.
 */
(function (ALT) {
  'use strict';

  const { model, actions, scheduler, output, channel } = ALT;

  const TICK_MS = 250;
  const SAVE_DELAY_MS = 300;
  const PING_INTERVAL_MS = 3000;
  const SOURCE_TIMEOUT_MS = 2.5 * PING_INTERVAL_MS;
  const BROKEN_STATE_KEY = model.STORAGE_KEY + ':unreadable';

  function loadState() {
    const stored = localStorage.getItem(model.STORAGE_KEY);
    if (stored === null) return model.createState();
    try {
      return model.normalize(JSON.parse(stored));
    } catch (error) {
      // Keep what could not be read instead of silently overwriting it.
      localStorage.setItem(BROKEN_STATE_KEY, stored);
      return model.createState();
    }
  }

  function createStore(Vue) {
    const state = Vue.reactive(loadState());
    const runtimes = Vue.reactive({});
    const view = Vue.reactive({
      now: Date.now(),
      focusedId: state.lowerThirds[0].id,
      previewReplay: 0,
      sourceSeenAt: 0,
      saveError: '',
    });

    // ---- lookups ----------------------------------------------------------

    function runtimeOf(lowerThird) {
      if (!runtimes[lowerThird.id]) runtimes[lowerThird.id] = scheduler.createRuntime();
      return runtimes[lowerThird.id];
    }

    function timingOf(lowerThird) {
      return scheduler.resolveTiming(state, lowerThird);
    }

    function statusOf(lowerThird) {
      return scheduler.describe(runtimeOf(lowerThird), state.live, timingOf(lowerThird), view.now);
    }

    function sourceConnected() {
      return view.now - view.sourceSeenAt < SOURCE_TIMEOUT_MS;
    }

    // ---- timing -----------------------------------------------------------

    function tick() {
      const now = Date.now();
      view.now = now;
      state.lowerThirds.forEach((lowerThird) => {
        const event = scheduler.advance(runtimeOf(lowerThird), state.live, timingOf(lowerThird), now);
        const showingEnded = event === scheduler.EVENT.REST || event === scheduler.EVENT.FINISHED;
        if (showingEnded && lowerThird.autoAdvance) actions.loadNextPreset(lowerThird);
      });
    }

    function setOn(lowerThird, on) {
      runtimeOf(lowerThird).on = on;
      tick();
    }

    function toggle(lowerThird) {
      setOn(lowerThird, !runtimeOf(lowerThird).on);
    }

    function toggleOutput() {
      state.live = !state.live;
      tick();
    }

    // ---- lower thirds and presets ----------------------------------------

    function focus(lowerThird) {
      view.focusedId = lowerThird.id;
    }

    function addLowerThird() {
      const lowerThird = actions.addLowerThird(state);
      if (lowerThird) focus(lowerThird);
    }

    function removeLowerThird(lowerThird) {
      if (!actions.removeLowerThird(state, lowerThird.id)) return;
      delete runtimes[lowerThird.id];
      if (view.focusedId === lowerThird.id) view.focusedId = state.lowerThirds[0].id;
    }

    function loadPreset(lowerThird, presetId) {
      if (!actions.loadPreset(lowerThird, presetId)) return;
      if (lowerThird.autoShow) setOn(lowerThird, true);
    }

    function loadNextPreset(lowerThird) {
      if (!actions.loadNextPreset(lowerThird)) return;
      if (lowerThird.autoShow) setOn(lowerThird, true);
    }

    function replayPreview() {
      view.previewReplay += 1;
    }

    // ---- backup -----------------------------------------------------------

    function replaceState(next) {
      Object.keys(runtimes).forEach((id) => delete runtimes[id]);
      Object.assign(state, next);
      view.focusedId = state.lowerThirds[0].id;
      tick();
    }

    function exportText() {
      return JSON.stringify(state, null, 2);
    }

    /** Replaces everything with a backup. Throws an Error with a readable message. */
    function importText(text) {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        throw new Error('This is not valid JSON.');
      }
      if (!parsed || !Array.isArray(parsed.lowerThirds)) {
        throw new Error('This does not look like a lower thirds backup.');
      }
      replaceState(model.normalize(parsed));
    }

    function resetAll() {
      replaceState(model.createState());
    }

    // ---- hotkeys ----------------------------------------------------------

    /** Actions: "master", "toggle:N", "next:N", "preset:N:M" (N, M start at 1). */
    function handleHotkey(action) {
      const [command, first, second] = String(action).split(':');
      if (command === 'master') {
        toggleOutput();
        return;
      }
      const lowerThird = state.lowerThirds[Number(first) - 1];
      if (!lowerThird) return;

      if (command === 'toggle') toggle(lowerThird);
      if (command === 'next') loadNextPreset(lowerThird);
      if (command === 'preset') {
        const preset = lowerThird.presets[Number(second) - 1];
        if (preset) loadPreset(lowerThird, preset.id);
      }
    }

    // ---- wiring -----------------------------------------------------------

    const link = channel.open((message) => {
      if (message.type === 'hello') publishAll();
      if (message.type === 'hello' || message.type === 'pong') {
        if (!message.preview) view.sourceSeenAt = Date.now();
      }
    });

    function liveItems() {
      return output.buildLiveItems(state, runtimes);
    }

    function previewItems() {
      return output.buildPreviewItems(state, view.focusedId, view.previewReplay);
    }

    function publishAll() {
      link.send({ type: 'render', items: liveItems() });
      link.send({ type: 'preview', items: previewItems() });
    }

    let saveTimer = null;

    function saveNow() {
      clearTimeout(saveTimer);
      saveTimer = null;
      try {
        localStorage.setItem(model.STORAGE_KEY, JSON.stringify(state));
        view.saveError = '';
      } catch (error) {
        view.saveError = 'Settings could not be saved: ' + error.message;
      }
    }

    function start() {
      Vue.watch(liveItems, (items) => link.send({ type: 'render', items }));
      Vue.watch(previewItems, (items) => link.send({ type: 'preview', items }));
      Vue.watch(
        state,
        () => {
          clearTimeout(saveTimer);
          saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
        },
        { deep: true }
      );
      window.addEventListener('pagehide', () => {
        if (saveTimer) saveNow();
      });

      let stopHotkeys = null;
      Vue.watch(
        () => state.settings.hotkeys,
        (enabled) => {
          if (stopHotkeys) stopHotkeys();
          stopHotkeys = enabled ? ALT.hotkeys.watch(handleHotkey) : null;
        },
        { immediate: true }
      );

      setInterval(tick, TICK_MS);
      setInterval(() => link.send({ type: 'ping' }), PING_INTERVAL_MS);
      tick();
      publishAll();
      link.send({ type: 'ping' });
    }

    return {
      state,
      view,
      runtimeOf,
      timingOf,
      statusOf,
      sourceConnected,
      setOn,
      toggle,
      toggleOutput,
      focus,
      addLowerThird,
      removeLowerThird,
      loadPreset,
      loadNextPreset,
      replayPreview,
      exportText,
      importText,
      resetAll,
      handleHotkey,
      start,
    };
  }

  ALT.createStore = createStore;
})((globalThis.ALT = globalThis.ALT || {}));
