/**
 * Builds what the browser source draws. The source knows nothing about
 * timing, presets or settings: it only receives a list of RenderItems.
 *
 * RenderItem = {
 *   id, visible, animationMs,
 *   content: { name, location, info },
 *   look:    { style, anchor, align, size, offsetX, offsetY, colorFrom, colorTo, textColor,
 *              nameSize, locationSize, infoSize, uppercase, facets, nameFont, infoFont },
 *   replay?: number   // preview only: changing it replays the entrance
 * }
 *
 * The supporter line is one more object next to the items:
 *
 * Ticker = {
 *   visible, title, speed, size, anchor, offsetY, colorFrom, colorTo, textColor,
 *   entries: [{ name, text, web, logo, scale, mono }]   // logo: path or null (show the name);
 *                                                // text: what the supporter does, or '';
 *                                                // web: its web address, or ''
 * }
 */
(function (ALT) {
  'use strict';

  const scheduler = ALT.scheduler;

  /** `view.focusedId` while the supporter line is being edited. */
  const SUPPORTERS_FOCUS = 'supporters';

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
    if (focusedId === SUPPORTERS_FOCUS) return [];
    const focused =
      state.lowerThirds.find((lowerThird) => lowerThird.id === focusedId) || state.lowerThirds[0];
    if (!focused) return [];
    return [Object.assign(toItem(state, focused, true), { replay })];
  }

  /** The supporters that slide by: the list minus the hidden ones, then the extra names. */
  /** Puts the supporters named in `order` (ids) first, in that order; the rest keep their place. */
  function orderSupporters(list, order) {
    const wanted = Array.isArray(order) ? order : [];
    const rank = (supporter) => {
      const index = wanted.indexOf(supporter.id);
      return index === -1 ? wanted.length : index;
    };
    return (Array.isArray(list) ? list : [])
      .map((supporter, index) => ({ supporter, index }))
      .sort((a, b) => rank(a.supporter) - rank(b.supporter) || a.index - b.index)
      .map((item) => item.supporter);
  }

  /** What a supporter does: the text typed in the panel, else the one from descriptions.js. */
  function supporterDescription(settings, defaults, id) {
    const typed = settings.descriptions[id];
    return (typeof typed === 'string' ? typed : (defaults && defaults[id]) || '').trim();
  }

  function supporterEntries(settings, list, defaults) {
    const namesOnly = settings.view === 'names';
    const withName = settings.view === 'both';
    const entries = (Array.isArray(list) ? list : [])
      .filter((supporter) => supporter && supporter.name && !settings.hidden.includes(supporter.id))
      .map((supporter) => {
        const logo = namesOnly ? null : supporter.logo || null;
        return {
          // A supporter without a logo is always shown by name.
          name: !logo || withName ? supporter.name : '',
          text: settings.showDescriptions ? supporterDescription(settings, defaults, supporter.id) : '',
          web: settings.showWeb && typeof supporter.web === 'string' ? supporter.web : '',
          label: supporter.name,
          logo,
          scale: supporter.scale || 1,
          mono: Boolean(supporter.mono),
        };
      });
    settings.extra.split('\n').forEach((line) => {
      const name = line.trim();
      if (name) entries.push({ name, text: '', web: '', label: name, logo: null, scale: 1, mono: false });
    });
    return entries;
  }

  function buildTicker(state, list, visible, defaults) {
    const settings = state.supporters;
    return {
      visible,
      title: settings.title.trim(),
      speed: settings.speed,
      size: settings.size,
      anchor: settings.anchor,
      offsetY: settings.offsetY,
      colorFrom: settings.colorFrom,
      colorTo: settings.colorTo,
      textColor: settings.textColor,
      entries: supporterEntries(settings, list, defaults),
    };
  }

  ALT.output = { SUPPORTERS_FOCUS, buildLiveItems, buildPreviewItems, orderSupporters, supporterDescription, supporterEntries, buildTicker };
})((globalThis.ALT = globalThis.ALT || {}));
