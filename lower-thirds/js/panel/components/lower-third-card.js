/**
 * One lower third: switch, text, presets, and the collapsible Timing / Look /
 * Manage sections.
 */
(function (ALT) {
  'use strict';

  const components = (ALT.components = ALT.components || {});
  const { actions, model } = ALT;

  function formatClock(ms) {
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return minutes + ':' + seconds;
  }

  function formatDuration(seconds) {
    return seconds < 60 ? seconds + ' s' : formatClock(seconds * 1000) + ' min';
  }

  components['lower-third-card'] = {
    props: { lowerThird: Object, index: Number },
    inject: ['store'],
    data() {
      return {
        limits: model.LIMITS,
        styles: [
          { value: 'hexagon', label: 'Hexagon' },
          { value: 'ball', label: 'Mirror ball' },
          { value: 'poster', label: 'Poster' },
        ],
        anchors: [
          { value: 'bottom', label: 'Bottom' },
          { value: 'top', label: 'Top' },
        ],
        alignments: [
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Center' },
          { value: 'right', label: 'Right' },
        ],
        fontSuggestions: ['Poppins', 'Open Sans', 'Arial', 'Georgia', 'Impact'],
      };
    },
    computed: {
      runtime() {
        return this.store.runtimeOf(this.lowerThird);
      },
      status() {
        return this.store.statusOf(this.lowerThird);
      },
      statusText() {
        const { kind, remainingMs } = this.status;
        if (kind === 'live') return 'Live ' + formatClock(remainingMs);
        if (kind === 'hold') return 'Live';
        if (kind === 'break') return 'Next in ' + formatClock(remainingMs);
        if (kind === 'muted') return 'Output is off';
        return 'Off';
      },
      isFocused() {
        return this.store.view.focusedId === this.lowerThird.id;
      },
      isOnly() {
        return this.store.state.lowerThirds.length === 1;
      },
      isLast() {
        return this.index === this.store.state.lowerThirds.length - 1;
      },
      activePreset() {
        return actions.activePreset(this.lowerThird);
      },
      presetIsDirty() {
        return actions.presetIsDirty(this.lowerThird);
      },
      /** Artists from event/presets.js that are not among this lower third's presets yet. */
      eventPresetCount() {
        return actions.missingPresets(this.lowerThird, globalThis.ALT_EVENT_PRESETS).length;
      },
      canSavePreset() {
        return actions.canSavePreset(this.lowerThird);
      },
      lookSummary() {
        const look = this.lowerThird.look;
        const style = this.styles.find((option) => option.value === look.style).label;
        return style + ' · ' + look.anchor + ' ' + look.align + ' · ' + look.size + ' px';
      },
      timingSummary() {
        const lowerThird = this.lowerThird;
        const timing = lowerThird.customTiming ? lowerThird.timing : this.store.state.defaults;
        const origin = lowerThird.customTiming ? 'Own' : 'Default';
        if (timing.mode === 'hold') return origin + ' · hold';
        if (timing.mode === 'once') return origin + ' · once, ' + formatDuration(timing.activeSec);
        return origin + ' · loop, ' + formatDuration(timing.activeSec) + ' on / ' + formatDuration(timing.inactiveSec) + ' off';
      },
    },
    methods: {
      presetLabel: actions.presetLabel,
      savePreset() {
        actions.savePreset(this.lowerThird);
      },
      addEventPresets() {
        actions.addPresets(this.lowerThird, globalThis.ALT_EVENT_PRESETS);
      },
      updatePreset() {
        actions.updateActivePreset(this.lowerThird);
      },
      deletePreset(preset) {
        actions.deletePreset(this.lowerThird, preset.id);
      },
      clearText() {
        actions.clearContent(this.lowerThird);
      },
      move(delta) {
        actions.moveLowerThird(this.store.state, this.lowerThird.id, delta);
      },
      setStyle(style) {
        actions.setStyle(this.lowerThird, style);
      },
      applyLookToAll() {
        actions.applyLookToAll(this.store.state, this.lowerThird.id);
      },
    },
    template: `
      <section class="card" :class="['card--' + status.kind, { 'card--focused': isFocused }]"
               @focusin="store.focus(lowerThird)" @click="store.focus(lowerThird)">
        <header class="card__head">
          <span class="card__index">{{ index + 1 }}</span>
          <input class="card__title" type="text" v-model="lowerThird.title" maxlength="40" aria-label="Title of this lower third">
          <span class="status" :class="'status--' + status.kind">{{ statusText }}</span>
          <button type="button" class="show-btn" :class="{ 'is-on': runtime.on }" :aria-pressed="runtime.on"
                  @click="store.toggle(lowerThird)">{{ runtime.on ? 'Hide' : 'Show' }}</button>
        </header>

        <div class="fields">
          <label class="field">
            <span>Name</span>
            <input type="text" v-model="lowerThird.content.name" placeholder="Jānis Bērziņš">
          </label>
          <label class="field">
            <span>Location</span>
            <input type="text" v-model="lowerThird.content.location" placeholder="Rīga">
          </label>
          <label class="field">
            <span>Info</span>
            <input type="text" v-model="lowerThird.content.info" placeholder="Title, role or topic">
          </label>
        </div>

        <div class="presets" aria-label="Presets">
          <span v-for="(preset, presetIndex) in lowerThird.presets" :key="preset.id"
                class="chip" :class="{ 'is-active': preset.id === lowerThird.activePresetId }">
            <button type="button" class="chip__load" :title="[preset.name, preset.location, preset.info].filter(Boolean).join(' · ')"
                    @click="store.loadPreset(lowerThird, preset.id)">
              <span class="chip__number">{{ presetIndex + 1 }}</span>{{ presetLabel(preset) }}
            </button>
            <button type="button" class="chip__delete" :aria-label="'Delete preset ' + presetLabel(preset)"
                    @click="deletePreset(preset)">×</button>
          </span>
          <button v-if="presetIsDirty" type="button" class="btn btn--small btn--accent" @click="updatePreset">
            Update “{{ presetLabel(activePreset) }}”
          </button>
          <button type="button" class="btn btn--small" :disabled="!canSavePreset" @click="savePreset">+ Save as preset</button>
          <button v-if="eventPresetCount > 0" type="button" class="btn btn--small" title="Adds the artists from event/presets.js as presets"
                  @click="addEventPresets">+ Event artists ({{ eventPresetCount }})</button>
        </div>

        <details class="section">
          <summary><span>Timing</span><span class="section__summary">{{ timingSummary }}</span></summary>
          <div class="section__body">
            <alt-switch v-model="lowerThird.customTiming">Own timing for this lower third</alt-switch>
            <alt-timing-fields v-if="lowerThird.customTiming" :timing="lowerThird.timing"></alt-timing-fields>
            <p v-else class="hint">Uses the default timing from Settings.</p>
            <alt-switch v-model="lowerThird.autoShow">Show when a preset is loaded</alt-switch>
            <alt-switch v-model="lowerThird.autoAdvance">Load the next preset after each showing</alt-switch>
          </div>
        </details>

        <details class="section">
          <summary><span>Look</span><span class="section__summary">{{ lookSummary }}</span></summary>
          <div class="section__body">
            <alt-segmented :model-value="lowerThird.look.style" :options="styles" label="Style" @update:model-value="setStyle"></alt-segmented>
            <alt-segmented v-model="lowerThird.look.anchor" :options="anchors" label="Vertical position"></alt-segmented>
            <alt-segmented v-model="lowerThird.look.align" :options="alignments" label="Alignment"></alt-segmented>
            <alt-range v-model="lowerThird.look.size" label="Size" unit=" px" :limits="limits.size"></alt-range>
            <alt-range v-model="lowerThird.look.nameSize" label="Name size" unit=" %" :limits="limits.lineSize" :step="5"></alt-range>
            <alt-range v-model="lowerThird.look.locationSize" label="Location size" unit=" %" :limits="limits.lineSize" :step="5"></alt-range>
            <alt-range v-model="lowerThird.look.infoSize" label="Info size" unit=" %" :limits="limits.lineSize" :step="5"></alt-range>
            <alt-range v-model="lowerThird.look.offsetX" label="From side" unit=" px" :limits="limits.offsetX" :step="4"></alt-range>
            <alt-range v-model="lowerThird.look.offsetY" :label="lowerThird.look.anchor === 'top' ? 'From top' : 'From bottom'" unit=" px" :limits="limits.offsetY" :step="4"></alt-range>
            <div class="colors">
              <alt-color v-model="lowerThird.look.colorFrom" label="Gradient start"></alt-color>
              <alt-color v-model="lowerThird.look.colorTo" label="Gradient end"></alt-color>
              <alt-color v-model="lowerThird.look.textColor" label="Text"></alt-color>
            </div>
            <label class="field">
              <span>Name font</span>
              <input type="text" v-model.trim="lowerThird.look.nameFont" :list="'fonts-' + lowerThird.id" spellcheck="false">
            </label>
            <label class="field">
              <span>Info font</span>
              <input type="text" v-model.trim="lowerThird.look.infoFont" :list="'fonts-' + lowerThird.id" spellcheck="false">
            </label>
            <datalist :id="'fonts-' + lowerThird.id">
              <option v-for="font in fontSuggestions" :key="font" :value="font"></option>
            </datalist>
            <p class="hint">Poppins and Open Sans are built in. Any font installed on this computer also works.</p>
            <alt-switch v-model="lowerThird.look.uppercase">Uppercase text</alt-switch>
            <alt-switch v-model="lowerThird.look.facets">Animated background</alt-switch>
            <button v-if="!isOnly" type="button" class="btn" @click="applyLookToAll">Use this look for all lower thirds</button>
          </div>
        </details>

        <details class="section">
          <summary><span>Manage</span></summary>
          <div class="section__body section__body--row">
            <button type="button" class="btn" :disabled="index === 0" @click="move(-1)">Move up</button>
            <button type="button" class="btn" :disabled="isLast" @click="move(1)">Move down</button>
            <button type="button" class="btn" @click="clearText">Clear text</button>
            <alt-confirm-button v-if="!isOnly" label="Delete" @confirm="store.removeLowerThird(lowerThird)"></alt-confirm-button>
          </div>
        </details>
      </section>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
