/**
 * Builds what the browser source draws. The source knows nothing about
 * timing, presets or settings: it only receives a list of RenderItems.
 *
 * RenderItem = {
 *   id, visible, animationMs,
 *   content: { name, location, info },
 *   look:    { style, anchor, align, size, offsetX, offsetY, colorFrom, colorTo, textColor,
 *              uppercase, facets, nameFont, infoFont },
 *   replay?: number   // preview only: changing it replays the entrance
 * }
 */
(function (ALT) {
  'use strict';

  const scheduler = ALT.scheduler;

  function toItem(state, lowerThird, visible) {
    return {
      id: lowerThird.id,
      visible,
      animationMs: scheduler.resolveTiming(state, lowerThird).animationMs,
      content: Object.assign({}, lowerThird.content),
      look: Object.assign({}, lowerThird.look),
    };
  }

  /** Live output: every lower third, visible according to its runtime. */
  function buildLiveItems(state, runtimes) {
    return state.lowerThirds.map((lowerThird) => {
      const runtime = runtimes[lowerThird.id];
      const visible = Boolean(runtime) && runtime.phase === scheduler.PHASE.VISIBLE;
      return toItem(state, lowerThird, visible);
    });
  }

  /** Panel preview: only the lower third being edited, always visible. */
  function buildPreviewItems(state, focusedId, replay) {
    const focused =
      state.lowerThirds.find((lowerThird) => lowerThird.id === focusedId) || state.lowerThirds[0];
    if (!focused) return [];
    return [Object.assign(toItem(state, focused, true), { replay })];
  }

  ALT.output = { buildLiveItems, buildPreviewItems };
})((globalThis.ALT = globalThis.ALT || {}));
