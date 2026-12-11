/**
 * Global settings: default timing, panel options and backup.
 */
(function (ALT) {
  'use strict';

  const components = (ALT.components = ALT.components || {});

  const BACKUP_FILE_NAME = 'lower-thirds-backup.json';

  components['settings-panel'] = {
    inject: ['store'],
    data() {
      return { backupText: '', message: '', messageIsError: false };
    },
    methods: {
      say(message, isError) {
        this.message = message;
        this.messageIsError = Boolean(isError);
      },
      exportBackup() {
        this.backupText = this.store.exportText();
        this.$nextTick(() => {
          const field = this.$refs.backupField;
          field.focus();
          field.select();
          // The clipboard API needs https; execCommand still works in OBS docks.
          const copied = document.execCommand('copy');
          this.say(copied ? 'Backup copied to the clipboard.' : 'Backup is in the box below. Copy it from there.');
        });
      },
      downloadBackup() {
        const blob = new Blob([this.store.exportText()], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = BACKUP_FILE_NAME;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        this.say('Saved as ' + BACKUP_FILE_NAME + '. If nothing was downloaded, use Export and copy the text.');
      },
      openFile(event) {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          this.backupText = String(reader.result);
          this.say('File loaded into the box. Press Import to replace the current settings.');
        };
        reader.onerror = () => this.say('The file could not be read.', true);
        reader.readAsText(file);
      },
      importBackup() {
        try {
          this.store.importText(this.backupText);
          this.say('Backup imported.');
        } catch (error) {
          this.say(error.message, true);
        }
      },
      resetAll() {
        this.store.resetAll();
        this.say('Everything was reset.');
      },
    },
    template: `
      <section class="settings" aria-label="Settings">
        <h2>Default timing</h2>
        <alt-timing-fields :timing="store.state.defaults"></alt-timing-fields>

        <h2>Panel</h2>
        <alt-switch v-model="store.state.settings.hotkeys">OBS hotkeys</alt-switch>
        <p class="hint">Hotkeys need the script <code>hotkeys/lower-thirds-hotkeys.lua</code> added in OBS under Tools → Scripts.</p>

        <h2>Updates</h2>
        <alt-switch v-model="store.state.settings.checkUpdates">Check GitHub for a newer version</alt-switch>
        <p class="hint">
          Installed: version {{ store.installed ? store.installed.version : 'unknown' }}.
          <template v-if="store.view.updateAvailable">Version {{ store.view.updateAvailable }} is available.</template>
          To update, run <code>update.bat</code> in the plugin folder.
        </p>

        <h2>Backup</h2>
        <div class="button-row">
          <button type="button" class="btn" @click="exportBackup">Export</button>
          <button type="button" class="btn" @click="downloadBackup">Save file</button>
          <label class="btn">Open file<input type="file" accept=".json,application/json,text/plain" hidden @change="openFile"></label>
        </div>
        <textarea ref="backupField" class="backup" v-model="backupText" rows="4" spellcheck="false"
                  aria-label="Backup text" placeholder="Export fills this box. To restore, paste a backup here and press Import."></textarea>
        <div class="button-row">
          <alt-confirm-button label="Import (replaces everything)" :disabled="!backupText.trim()" @confirm="importBackup"></alt-confirm-button>
          <alt-confirm-button label="Reset everything" @confirm="resetAll"></alt-confirm-button>
        </div>
        <p v-if="message" class="notice" :class="{ 'notice--error': messageIsError }" role="status">{{ message }}</p>
      </section>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
