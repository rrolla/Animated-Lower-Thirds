/**
 * The control panel's single source of truth.
 *
 *   state     saved settings and content (see shared/model.js)
 *   runtimes  per lower third: switched on? which timing phase? (never saved,
 *             so nothing goes on air by itself when OBS starts)
 *   view      panel-only UI state, and whether the supporter line is on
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
  const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;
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
      supportersOn: false,
      /** A newer version on GitHub ("2.2.0"), or null. */
      updateAvailable: null,
      sourceSeenAt: 0,
      saveError: '',
    });

    /** From supporters/supporters.js, written by `npm run supporters`. */
    const supporterData = Object.assign({ supporters: [] }, globalThis.ALT_SUPPORTERS);
    // The order is kept by hand in supporters/descriptions.js.
    supporterData.supporters = output.orderSupporters(supporterData.supporters, globalThis.ALT_SUPPORTER_ORDER);
    /** From supporters/descriptions.js, edited by hand. */
    const supporterDescriptions = globalThis.ALT_SUPPORTER_DESCRIPTIONS || {};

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

    // ---- supporter line ---------------------------------------------------

    function toggleSupporters() {
      view.supportersOn = !view.supportersOn;
    }

    function focusSupporters() {
      view.focusedId = output.SUPPORTERS_FOCUS;
    }

    // ---- backup -----------------------------------------------------------

    function replaceState(next) {
      Object.keys(runtimes).forEach((id) => delete runtimes[id]);
      Object.assign(state, next);
      view.supportersOn = false;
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

    // ---- updates ----------------------------------------------------------

    const installed = globalThis.ALT_VERSION || null;

    function checkForUpdate() {
      if (!state.settings.checkUpdates) {
        view.updateAvailable = null;
        return Promise.resolve(null);
      }
      return ALT.updates.check(installed).then((latest) => {
        view.updateAvailable = state.settings.checkUpdates ? latest : null;
        return latest;
      });
    }

    // ---- hotkeys ----------------------------------------------------------

    /** Actions: "master", "supporters", "toggle:N", "next:N", "preset:N:M" (N, M start at 1). */
    function handleHotkey(action) {
      const [command, first, second] = String(action).split(':');
      if (command === 'master') {
        toggleOutput();
        return;
      }
      if (command === 'supporters') {
        toggleSupporters();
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

    function liveMessage() {
      const ticker = output.buildTicker(state, supporterData.supporters, state.live && view.supportersOn, supporterDescriptions);
      return { type: 'render', items: liveItems(), ticker };
    }

    function previewMessage() {
      const focused = view.focusedId === output.SUPPORTERS_FOCUS;
      const ticker = output.buildTicker(state, supporterData.supporters, focused, supporterDescriptions);
      ticker.replay = view.previewReplay;
      return { type: 'preview', items: previewItems(), ticker };
    }

    function publishAll() {
      link.send(liveMessage());
      link.send(previewMessage());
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
      Vue.watch(liveMessage, (message) => link.send(message));
      Vue.watch(previewMessage, (message) => link.send(message));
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

      Vue.watch(() => state.settings.checkUpdates, checkForUpdate, { immediate: true });
      setInterval(checkForUpdate, UPDATE_CHECK_MS);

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
      supporterData,
      supporterDescriptions,
      toggleSupporters,
      focusSupporters,
      exportText,
      importText,
      resetAll,
      handleHotkey,
      installed,
      checkForUpdate,
      start,
    };
  }

  ALT.createStore = createStore;
})((globalThis.ALT = globalThis.ALT || {}));
