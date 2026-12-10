/**
 * Small reusable form controls. All of them work with v-model.
 */
(function (ALT) {
  'use strict';

  const components = (ALT.components = ALT.components || {});

  /** On/off switch with a text label in the default slot. */
  components['alt-switch'] = {
    props: { modelValue: Boolean },
    emits: ['update:modelValue'],
    template: `
      <label class="switch">
        <input type="checkbox" :checked="modelValue" @change="$emit('update:modelValue', $event.target.checked)">
        <span class="switch__track" aria-hidden="true"></span>
        <span class="switch__label"><slot></slot></span>
      </label>
    `,
  };

  /** A row of mutually exclusive buttons. options: [{ value, label }] */
  components['alt-segmented'] = {
    props: { modelValue: String, options: Array, label: String },
    emits: ['update:modelValue'],
    template: `
      <div class="segmented" role="group" :aria-label="label">
        <button v-for="option in options" :key="option.value" type="button"
                :class="{ 'is-selected': option.value === modelValue }"
                :aria-pressed="option.value === modelValue"
                @click="$emit('update:modelValue', option.value)">{{ option.label }}</button>
      </div>
    `,
  };

  /**
   * A number with a label and unit. The value is only committed when it is a
   * number, and is clamped to the limits when the field is left.
   */
  components['alt-number'] = {
    props: { modelValue: Number, label: String, unit: String, limits: Array, step: { type: Number, default: 1 }, disabled: Boolean },
    emits: ['update:modelValue'],
    methods: {
      commit(event, clampNow) {
        const value = Number(event.target.value);
        if (event.target.value === '' || !Number.isFinite(value)) {
          if (clampNow) event.target.value = this.modelValue;
          return;
        }
        const clamped = Math.min(this.limits[1], Math.max(this.limits[0], value));
        if (clampNow) event.target.value = clamped;
        if (clampNow || clamped === value) this.$emit('update:modelValue', clamped);
      },
    },
    template: `
      <label class="number" :class="{ 'is-disabled': disabled }">
        <span class="number__label">{{ label }}</span>
        <span class="number__box">
          <input type="number" :value="modelValue" :min="limits[0]" :max="limits[1]" :step="step" :disabled="disabled"
                 @input="commit($event, false)" @change="commit($event, true)">
          <span v-if="unit" class="number__unit">{{ unit }}</span>
        </span>
      </label>
    `,
  };

  /** Slider with the value shown next to it. */
  components['alt-range'] = {
    props: { modelValue: Number, label: String, unit: String, limits: Array, step: { type: Number, default: 1 } },
    emits: ['update:modelValue'],
    template: `
      <label class="range">
        <span class="range__label">{{ label }}</span>
        <input type="range" :value="modelValue" :min="limits[0]" :max="limits[1]" :step="step"
               @input="$emit('update:modelValue', Number($event.target.value))">
        <span class="range__value">{{ modelValue }}{{ unit }}</span>
      </label>
    `,
  };

  /**
   * Colour swatch plus a hex field. The hex field is there because the native
   * colour dialog is not available in every OBS build.
   */
  components['alt-color'] = {
    props: { modelValue: String, label: String },
    emits: ['update:modelValue'],
    methods: {
      commitHex(event) {
        const value = event.target.value.trim();
        const hex = value.startsWith('#') ? value : '#' + value;
        if (/^#[0-9a-f]{6}$/i.test(hex)) this.$emit('update:modelValue', hex.toUpperCase());
        else event.target.value = this.modelValue;
      },
    },
    template: `
      <div class="color">
        <span class="color__label">{{ label }}</span>
        <input class="color__swatch" type="color" :value="modelValue" :aria-label="label + ' colour'"
               @input="$emit('update:modelValue', $event.target.value.toUpperCase())">
        <input class="color__hex" type="text" :value="modelValue" maxlength="7" spellcheck="false"
               :aria-label="label + ' hex value'" @change="commitHex">
      </div>
    `,
  };

  /** A button that needs a second click within a few seconds. Emits "confirm". */
  components['alt-confirm-button'] = {
    props: { label: String, confirmLabel: { type: String, default: 'Click again to confirm' } },
    emits: ['confirm'],
    data() {
      return { armed: false, timer: null };
    },
    beforeUnmount() {
      clearTimeout(this.timer);
    },
    methods: {
      click() {
        clearTimeout(this.timer);
        if (this.armed) {
          this.armed = false;
          this.$emit('confirm');
          return;
        }
        this.armed = true;
        this.timer = setTimeout(() => (this.armed = false), 3000);
      },
    },
    template: `
      <button type="button" class="btn btn--danger" :class="{ 'is-armed': armed }" @click="click">
        {{ armed ? confirmLabel : label }}
      </button>
    `,
  };

  /** Mode + durations. Edits the timing object it is given. */
  components['alt-timing-fields'] = {
    props: { timing: Object },
    data() {
      return {
        limits: ALT.model.LIMITS,
        modes: [
          { value: 'hold', label: 'Hold' },
          { value: 'once', label: 'Once' },
          { value: 'loop', label: 'Loop' },
        ],
        hints: {
          hold: 'Stays on screen until you hide it.',
          once: 'Shows once, then switches itself off.',
          loop: 'Shows, takes a break, and shows again until you hide it.',
        },
      };
    },
    template: `
      <div class="timing">
        <alt-segmented v-model="timing.mode" :options="modes" label="Timing mode"></alt-segmented>
        <p class="hint">{{ hints[timing.mode] }}</p>
        <div class="timing__numbers">
          <alt-number v-model="timing.animationSec" label="Animation" unit="s" :limits="limits.animationSec" :step="0.5"></alt-number>
          <alt-number v-model="timing.activeSec" label="On screen" unit="s" :limits="limits.activeSec" :disabled="timing.mode === 'hold'"></alt-number>
          <alt-number v-model="timing.inactiveSec" label="Break" unit="s" :limits="limits.inactiveSec" :disabled="timing.mode !== 'loop'"></alt-number>
        </div>
      </div>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
