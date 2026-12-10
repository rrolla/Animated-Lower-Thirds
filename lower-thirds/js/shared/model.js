/**
 * State model: the single document the control panel edits and saves.
 *
 * Everything that is stored or imported goes through `normalize`, so the rest
 * of the code can rely on every field existing and being in range.
 */
(function (ALT) {
  'use strict';

  const VERSION = 1;
  const STORAGE_KEY = 'animated-lower-thirds:state';
  const MAX_LOWER_THIRDS = 10;
  const MAX_PRESETS = 30;

  const MODES = ['hold', 'once', 'loop'];
  const ALIGNMENTS = ['left', 'center', 'right'];
  /**
   * hexagon: spinning facets (names). ball: glowing mirror ball (uzsaucieni).
   * poster: dark violet bar with a tiled mirror ball, after the 2026 poster.
   */
  const STYLES = ['hexagon', 'ball', 'poster'];

  /** The colours each style starts with. See actions.setStyle. */
  const STYLE_PALETTES = {
    hexagon: { colorFrom: '#6200EA', colorTo: '#EA3393' },
    ball: { colorFrom: '#6200EA', colorTo: '#EA3393' },
    poster: { colorFrom: '#4A0E78', colorTo: '#F23DE0' },
  };
  const ANCHORS = ['bottom', 'top'];

  /** [min, max] for every numeric field, shared by validation and the UI. */
  const LIMITS = {
    animationSec: [0.2, 20],
    activeSec: [1, 3600],
    inactiveSec: [1, 7200],
    size: [12, 72],
    offsetX: [0, 800],
    offsetY: [0, 800],
  };

  const DEFAULT_TIMING = {
    mode: 'loop',
    animationSec: 3,
    activeSec: 25,
    inactiveSec: 420,
  };

  const DEFAULT_LOOK = {
    style: 'hexagon',
    anchor: 'bottom',
    align: 'left',
    size: 24,
    offsetX: 64,
    offsetY: 64,
    colorFrom: '#6200EA',
    colorTo: '#EA3393',
    textColor: '#FFFFFF',
    uppercase: true,
    facets: true,
    nameFont: 'Poppins',
    infoFont: 'Open Sans',
  };

  const EMPTY_CONTENT = { name: '', location: '', info: '' };

  // ---- coercion helpers ---------------------------------------------------

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function text(value, fallback, maxLength) {
    return typeof value === 'string' ? value.slice(0, maxLength || 200) : fallback;
  }

  function bool(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
  }

  function number(value, fallback, limits) {
    const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return fallback;
    return Math.min(limits[1], Math.max(limits[0], parsed));
  }

  function oneOf(value, allowed, fallback) {
    return allowed.includes(value) ? value : fallback;
  }

  function color(value, fallback) {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : fallback;
  }

  function createId(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---- normalisers --------------------------------------------------------

  function normalizeTiming(raw, fallback) {
    const source = isObject(raw) ? raw : {};
    const base = fallback || DEFAULT_TIMING;
    return {
      mode: oneOf(source.mode, MODES, base.mode),
      animationSec: number(source.animationSec, base.animationSec, LIMITS.animationSec),
      activeSec: number(source.activeSec, base.activeSec, LIMITS.activeSec),
      inactiveSec: number(source.inactiveSec, base.inactiveSec, LIMITS.inactiveSec),
    };
  }

  function normalizeLook(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      style: oneOf(source.style, STYLES, DEFAULT_LOOK.style),
      anchor: oneOf(source.anchor, ANCHORS, DEFAULT_LOOK.anchor),
      align: oneOf(source.align, ALIGNMENTS, DEFAULT_LOOK.align),
      size: number(source.size, DEFAULT_LOOK.size, LIMITS.size),
      offsetX: number(source.offsetX, DEFAULT_LOOK.offsetX, LIMITS.offsetX),
      offsetY: number(source.offsetY, DEFAULT_LOOK.offsetY, LIMITS.offsetY),
      colorFrom: color(source.colorFrom, DEFAULT_LOOK.colorFrom),
      colorTo: color(source.colorTo, DEFAULT_LOOK.colorTo),
      textColor: color(source.textColor, DEFAULT_LOOK.textColor),
      uppercase: bool(source.uppercase, DEFAULT_LOOK.uppercase),
      facets: bool(source.facets, DEFAULT_LOOK.facets),
      nameFont: text(source.nameFont, DEFAULT_LOOK.nameFont, 80),
      infoFont: text(source.infoFont, DEFAULT_LOOK.infoFont, 80),
    };
  }

  function normalizeContent(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      name: text(source.name, ''),
      location: text(source.location, ''),
      info: text(source.info, ''),
    };
  }

  function normalizePresets(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw.filter(isObject).slice(0, MAX_PRESETS).map((preset) => {
      let id = text(preset.id, '', 60);
      if (!id || seen.has(id)) id = createId('preset');
      seen.add(id);
      return Object.assign({ id }, normalizeContent(preset));
    });
  }

  function normalizeLowerThird(raw, index, defaults) {
    const source = isObject(raw) ? raw : {};
    const presets = normalizePresets(source.presets);
    const activePresetId = presets.some((preset) => preset.id === source.activePresetId)
      ? source.activePresetId
      : null;
    return {
      id: text(source.id, '', 60) || createId('lt'),
      title: text(source.title, '', 40) || 'Lower third ' + (index + 1),
      content: normalizeContent(source.content),
      presets,
      activePresetId,
      autoShow: bool(source.autoShow, false),
      autoAdvance: bool(source.autoAdvance, false),
      customTiming: bool(source.customTiming, false),
      timing: normalizeTiming(source.timing, defaults),
      look: normalizeLook(source.look),
    };
  }

  /** Turns anything (stored JSON, an imported file, nothing) into a valid state. */
  function normalize(raw) {
    const source = isObject(raw) ? raw : {};
    const defaults = normalizeTiming(source.defaults);
    const settings = isObject(source.settings) ? source.settings : {};

    const seen = new Set();
    const lowerThirds = (Array.isArray(source.lowerThirds) ? source.lowerThirds : [])
      .slice(0, MAX_LOWER_THIRDS)
      .map((item, index) => {
        const lowerThird = normalizeLowerThird(item, index, defaults);
        if (seen.has(lowerThird.id)) lowerThird.id = createId('lt');
        seen.add(lowerThird.id);
        return lowerThird;
      });
    if (lowerThirds.length === 0) lowerThirds.push(normalizeLowerThird(null, 0, defaults));

    return {
      version: VERSION,
      live: bool(source.live, true),
      defaults,
      settings: {
        showPreview: bool(settings.showPreview, true),
        hotkeys: bool(settings.hotkeys, false),
      },
      lowerThirds,
    };
  }

  function createState() {
    return normalize(null);
  }

  function createLowerThird(state) {
    return normalizeLowerThird(null, state.lowerThirds.length, state.defaults);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  ALT.model = {
    VERSION,
    STORAGE_KEY,
    MAX_LOWER_THIRDS,
    MAX_PRESETS,
    MODES,
    ALIGNMENTS,
    STYLES,
    STYLE_PALETTES,
    ANCHORS,
    LIMITS,
    DEFAULT_TIMING,
    DEFAULT_LOOK,
    EMPTY_CONTENT,
    createId,
    createState,
    createLowerThird,
    normalize,
    normalizeContent,
    clone,
  };
})((globalThis.ALT = globalThis.ALT || {}));
