/**
 * A scaled-down copy of the browser source that shows the lower third being
 * edited, without putting anything on air. It can be hidden from its own bar.
 */
(function (ALT) {
  'use strict';

  const components = (ALT.components = ALT.components || {});

  /** The preview draws at this size and is scaled to fit the panel. */
  const CANVAS = { width: 1920, height: 1080 };

  components['preview-pane'] = {
    inject: ['store'],
    data() {
      return { canvas: CANVAS, scale: 0.2, observer: null };
    },
    computed: {
      open() {
        return this.store.state.settings.showPreview;
      },
    },
    watch: {
      // The box (and its iframe) only exists while the preview is shown.
      open() {
        this.$nextTick(this.observeBox);
      },
    },
    mounted() {
      this.observer = new ResizeObserver(this.fit);
      this.observeBox();
    },
    beforeUnmount() {
      this.observer.disconnect();
    },
    methods: {
      fit() {
        const box = this.$refs.box;
        if (box) this.scale = box.clientWidth / CANVAS.width;
      },
      observeBox() {
        this.observer.disconnect();
        if (!this.$refs.box) return;
        this.observer.observe(this.$refs.box);
        this.fit();
      },
      toggle() {
        this.store.state.settings.showPreview = !this.open;
      },
    },
    template: `
      <section class="preview" aria-label="Preview">
        <div class="preview__bar">
          <span class="preview__title">Preview</span>
          <button v-if="open" type="button" class="btn btn--small" @click="store.replayPreview()">Replay animation</button>
          <button type="button" class="btn btn--small" :aria-expanded="open" @click="toggle">{{ open ? 'Hide' : 'Show' }}</button>
        </div>
        <div v-if="open" ref="box" class="preview__box">
          <iframe class="preview__frame" src="source.html?preview" title="Preview" tabindex="-1"
                  :width="canvas.width" :height="canvas.height"
                  :style="{ transform: 'scale(' + scale + ')' }"></iframe>
        </div>
      </section>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
