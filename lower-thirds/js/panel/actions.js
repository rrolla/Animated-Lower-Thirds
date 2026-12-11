/**
 * Every way the panel changes the saved state. Plain functions that mutate the
 * state they are given (which is a Vue reactive object in the panel and a
 * plain object in the tests).
 */
(function (ALT) {
  'use strict';

  const model = ALT.model;

  function findLowerThird(state, id) {
    return state.lowerThirds.find((lowerThird) => lowerThird.id === id) || null;
  }

  // ---- lower thirds -------------------------------------------------------

  function canAddLowerThird(state) {
    return state.lowerThirds.length < model.MAX_LOWER_THIRDS;
  }

  function addLowerThird(state) {
    if (!canAddLowerThird(state)) return null;
    const lowerThird = model.createLowerThird(state);
    // Start from the look already in use, so a new one matches the others.
    const last = state.lowerThirds[state.lowerThirds.length - 1];
    if (last) lowerThird.look = model.clone(last.look);
    state.lowerThirds.push(lowerThird);
    return lowerThird;
  }

  function removeLowerThird(state, id) {
    if (state.lowerThirds.length <= 1) return false;
    const index = state.lowerThirds.findIndex((lowerThird) => lowerThird.id === id);
    if (index < 0) return false;
    state.lowerThirds.splice(index, 1);
    return true;
  }

  /** Moves a lower third up (-1) or down (+1) in the list and the stacking order. */
  function moveLowerThird(state, id, delta) {
    const from = state.lowerThirds.findIndex((lowerThird) => lowerThird.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= state.lowerThirds.length) return false;
    const moved = state.lowerThirds.splice(from, 1)[0];
    state.lowerThirds.splice(to, 0, moved);
    return true;
  }

  function applyLookToAll(state, id) {
    const source = findLowerThird(state, id);
    if (!source) return;
    state.lowerThirds.forEach((lowerThird) => {
      if (lowerThird !== source) lowerThird.look = model.clone(source.look);
    });
  }

  /**
   * Switches the style. Colours that were never changed follow the new style's
   * palette; colours the user picked are kept.
   */
  function setStyle(lowerThird, style) {
    if (!model.STYLES.includes(style)) return;
    const look = lowerThird.look;
    const untouched = Object.keys(model.STYLE_PALETTES).some((name) => {
      const palette = model.STYLE_PALETTES[name];
      return look.colorFrom === palette.colorFrom && look.colorTo === palette.colorTo;
    });
    if (untouched) Object.assign(look, model.STYLE_PALETTES[style]);
    look.style = style;
  }

  // ---- content and presets ------------------------------------------------

  function sameContent(a, b) {
    return a.name === b.name && a.location === b.location && a.info === b.info;
  }

  function hasContent(content) {
    return Boolean(content.name.trim() || content.location.trim() || content.info.trim());
  }

  function clearContent(lowerThird) {
    Object.assign(lowerThird.content, model.EMPTY_CONTENT);
    lowerThird.activePresetId = null;
  }

  function activePreset(lowerThird) {
    return lowerThird.presets.find((preset) => preset.id === lowerThird.activePresetId) || null;
  }

  /** True when the text fields no longer match the preset they were loaded from. */
  function presetIsDirty(lowerThird) {
    const preset = activePreset(lowerThird);
    return Boolean(preset) && !sameContent(preset, lowerThird.content);
  }

  function canSavePreset(lowerThird) {
    return hasContent(lowerThird.content) && lowerThird.presets.length < model.MAX_PRESETS;
  }

  function savePreset(lowerThird) {
    if (!canSavePreset(lowerThird)) return null;
    const preset = Object.assign({ id: model.createId('preset') }, lowerThird.content);
    lowerThird.presets.push(preset);
    lowerThird.activePresetId = preset.id;
    return preset;
  }

  /** The presets from `list` (the event's artists) this lower third does not have yet. */
  function missingPresets(lowerThird, list) {
    return (Array.isArray(list) ? list : [])
      .map((item) => model.normalizeContent(item))
      .filter((content) => hasContent(content))
      .filter((content) => !lowerThird.presets.some((preset) => sameContent(preset, content)));
  }

  /** Adds them, as far as there is room. Returns how many were added. */
  function addPresets(lowerThird, list) {
    const room = model.MAX_PRESETS - lowerThird.presets.length;
    const added = missingPresets(lowerThird, list).slice(0, Math.max(0, room));
    added.forEach((content) => lowerThird.presets.push(Object.assign({ id: model.createId('preset') }, content)));
    return added.length;
  }

  function updateActivePreset(lowerThird) {
    const preset = activePreset(lowerThird);
    if (preset) Object.assign(preset, lowerThird.content);
    return preset;
  }

  function loadPreset(lowerThird, presetId) {
    const preset = lowerThird.presets.find((candidate) => candidate.id === presetId);
    if (!preset) return false;
    lowerThird.content.name = preset.name;
    lowerThird.content.location = preset.location;
    lowerThird.content.info = preset.info;
    lowerThird.activePresetId = preset.id;
    return true;
  }

  function deletePreset(lowerThird, presetId) {
    const index = lowerThird.presets.findIndex((preset) => preset.id === presetId);
    if (index < 0) return false;
    lowerThird.presets.splice(index, 1);
    if (lowerThird.activePresetId === presetId) lowerThird.activePresetId = null;
    return true;
  }

  /** Loads the preset after the active one, wrapping around. */
  function loadNextPreset(lowerThird) {
    if (lowerThird.presets.length === 0) return false;
    const current = lowerThird.presets.findIndex((preset) => preset.id === lowerThird.activePresetId);
    const next = lowerThird.presets[(current + 1) % lowerThird.presets.length];
    return loadPreset(lowerThird, next.id);
  }

  function presetLabel(preset) {
    return preset.name.trim() || preset.info.trim() || preset.location.trim() || 'Untitled';
  }

  ALT.actions = {
    findLowerThird,
    canAddLowerThird,
    addLowerThird,
    removeLowerThird,
    moveLowerThird,
    applyLookToAll,
    setStyle,
    hasContent,
    clearContent,
    activePreset,
    presetIsDirty,
    canSavePreset,
    savePreset,
    missingPresets,
    addPresets,
    updateActivePreset,
    loadPreset,
    deletePreset,
    loadNextPreset,
    presetLabel,
  };
})((globalThis.ALT = globalThis.ALT || {}));
