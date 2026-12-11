/**
 * The sliding supporter line: switch, title, which supporters, and its look.
 * The supporters come from supporters/supporters.js (see `npm run supporters`).
 */
(function (ALT) {
  'use strict';

  const components = (ALT.components = ALT.components || {});
  const { model, output } = ALT;

  components['supporters-card'] = {
    inject: ['store'],
    data() {
      return {
        limits: model.LIMITS,
        views: [
          { value: 'logos', label: 'Logos' },
          { value: 'names', label: 'Names' },
          { value: 'both', label: 'Both' },
        ],
        anchors: [
          { value: 'bottom', label: 'Bottom' },
          { value: 'top', label: 'Top' },
        ],
      };
    },
    computed: {
      settings() {
        return this.store.state.supporters;
      },
      data() {
        return this.store.supporterData;
      },
      list() {
        return this.data.supporters;
      },
      on() {
        return this.store.view.supportersOn;
      },
      statusKind() {
        if (!this.on) return 'off';
        return this.store.state.live ? 'hold' : 'muted';
      },
      statusText() {
        return { off: 'Off', hold: 'Live', muted: 'Output is off' }[this.statusKind];
      },
      isFocused() {
        return this.store.view.focusedId === output.SUPPORTERS_FOCUS;
      },
      shownCount() {
        return output.supporterEntries(this.settings, this.list, this.store.supporterDescriptions).length;
      },
      listSummary() {
        return this.shownCount + ' shown';
      },
      lookSummary() {
        return this.settings.anchor + ' · ' + this.settings.size + ' px · ' + this.settings.speed + ' px/s';
      },
    },
    methods: {
      isShown(supporter) {
        return !this.settings.hidden.includes(supporter.id);
      },
      description(supporter) {
        return output.supporterDescription(this.settings, this.store.supporterDescriptions, supporter.id);
      },
      /** Typing replaces the built-in description; typing it back removes the override. */
      setDescription(supporter, value) {
        const builtIn = this.store.supporterDescriptions[supporter.id] || '';
        if (value.trim() === builtIn) delete this.settings.descriptions[supporter.id];
        else this.settings.descriptions[supporter.id] = value;
      },
      setShown(supporter, shown) {
        const hidden = this.settings.hidden.filter((id) => id !== supporter.id);
        if (!shown) hidden.push(supporter.id);
        this.settings.hidden = hidden;
      },
    },
    template: `
      <section class="card" :class="['card--' + statusKind, { 'card--focused': isFocused }]" aria-label="Supporter line"
               @focusin="store.focusSupporters()" @click="store.focusSupporters()">
        <header class="card__head">
          <span class="card__index">♥</span>
          <strong class="card__title card__title--fixed">Supporter line</strong>
          <span class="status" :class="'status--' + statusKind">{{ statusText }}</span>
          <button type="button" class="show-btn" :class="{ 'is-on': on }" :aria-pressed="on"
                  @click="store.toggleSupporters()">{{ on ? 'Hide' : 'Show' }}</button>
        </header>

        <div class="fields">
          <label class="field">
            <span>Title</span>
            <input type="text" v-model="settings.title" maxlength="80" placeholder="Pasākumu atbalsta">
          </label>
        </div>
        <alt-segmented v-model="settings.view" :options="views" label="Show supporters as"></alt-segmented>

        <details class="section">
          <summary><span>Supporters</span><span class="section__summary">{{ listSummary }}</span></summary>
          <div class="section__body">
            <p v-if="list.length === 0" class="hint">
              No supporter list yet. Run <code>npm run supporters</code> in the plugin folder to download it, or type names below.
            </p>
            <alt-switch v-model="settings.showDescriptions">Show what each supporter does</alt-switch>
            <alt-switch v-model="settings.showWeb">Show web addresses</alt-switch>
            <div v-for="supporter in list" :key="supporter.id" class="supporter">
              <label class="check">
                <input type="checkbox" :checked="isShown(supporter)" @change="setShown(supporter, $event.target.checked)">
                <span>{{ supporter.name }}</span>
                <span v-if="supporter.web" class="supporter__web">{{ supporter.web }}</span>
              </label>
              <input v-if="settings.showDescriptions" type="text" class="supporter__about" maxlength="120"
                     :value="description(supporter)" :aria-label="'What ' + supporter.name + ' does'"
                     placeholder="What they do, in a few words"
                     @change="setDescription(supporter, $event.target.value)">
            </div>
            <label class="field field--stacked">
              <span>More names, one per line</span>
              <textarea v-model="settings.extra" rows="3" maxlength="4000" spellcheck="false"></textarea>
            </label>
            <p v-if="list.length > 0" class="hint">
              List downloaded {{ data.fetchedAt }}. Run <code>npm run supporters</code> to update it.
            </p>
          </div>
        </details>

        <details class="section">
          <summary><span>Look</span><span class="section__summary">{{ lookSummary }}</span></summary>
          <div class="section__body">
            <alt-segmented v-model="settings.anchor" :options="anchors" label="Vertical position"></alt-segmented>
            <alt-range v-model="settings.size" label="Size" unit=" px" :limits="limits.size"></alt-range>
            <alt-range v-model="settings.speed" label="Speed" unit=" px/s" :limits="limits.supporterSpeed" :step="10"></alt-range>
            <alt-range v-model="settings.offsetY" :label="settings.anchor === 'top' ? 'From top' : 'From bottom'" unit=" px" :limits="limits.offsetY" :step="4"></alt-range>
            <div class="colors">
              <alt-color v-model="settings.colorFrom" label="Gradient start"></alt-color>
              <alt-color v-model="settings.colorTo" label="Gradient end"></alt-color>
              <alt-color v-model="settings.textColor" label="Text"></alt-color>
            </div>
          </div>
        </details>
      </section>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
