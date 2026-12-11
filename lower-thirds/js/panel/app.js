/**
 * Control panel entry point: creates the store and mounts the Vue app.
 */
(function (ALT) {
  'use strict';

  const store = ALT.createStore(Vue);

  const App = {
    inject: ['store'],
    data() {
      return { settingsOpen: false };
    },
    computed: {
      canAdd() {
        return ALT.actions.canAddLowerThird(this.store.state);
      },
      sourceConnected() {
        return this.store.sourceConnected();
      },
    },
    template: `
      <div class="panel">
        <header class="topbar">
          <label class="switch switch--output">
            <input type="checkbox" :checked="store.state.live" @change="store.toggleOutput()">
            <span class="switch__track" aria-hidden="true"></span>
            <span class="switch__label">Output</span>
          </label>
          <span class="link" :class="{ 'is-connected': sourceConnected }"
                :title="sourceConnected ? 'A browser source is listening.' : 'No browser source answers. The panel and the source must be opened from the same place (both file://, or both http://localhost).'">
            {{ sourceConnected ? 'Source connected' : 'No source' }}
          </span>
          <button type="button" class="btn btn--small" :aria-expanded="settingsOpen" @click="settingsOpen = !settingsOpen">Settings</button>
        </header>

        <p v-if="store.view.saveError" class="notice notice--error" role="alert">{{ store.view.saveError }}</p>

        <p v-if="store.view.updateAvailable" class="notice notice--update" role="status">
          <strong>Update available: version {{ store.view.updateAvailable }}</strong> (installed: {{ store.installed.version }}).
          Run <code>update.bat</code> in the plugin folder, then reload this dock and the browser source.
        </p>

        <settings-panel v-if="settingsOpen"></settings-panel>
        <preview-pane></preview-pane>

        <lower-third-card v-for="(lowerThird, index) in store.state.lowerThirds" :key="lowerThird.id"
                          :lower-third="lowerThird" :index="index"></lower-third-card>

        <supporters-card></supporters-card>

        <button type="button" class="btn btn--wide" :disabled="!canAdd" @click="store.addLowerThird()">+ Add lower third</button>
      </div>
    `,
  };

  const app = Vue.createApp(App);
  app.provide('store', store);
  Object.keys(ALT.components).forEach((name) => app.component(name, ALT.components[name]));
  app.mount('#app');
  store.start();

  ALT.store = store; // handy in the browser console while testing
})((globalThis.ALT = globalThis.ALT || {}));
