/**
 * A scaled-down copy of the browser source that always shows the lower third
 * being edited, without putting anything on air.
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
    mounted() {
      const box = this.$refs.box;
      const fit = () => (this.scale = box.clientWidth / CANVAS.width);
      this.observer = new ResizeObserver(fit);
      this.observer.observe(box);
      fit();
    },
    beforeUnmount() {
      this.observer.disconnect();
    },
    template: `
      <section class="preview" aria-label="Preview">
        <div ref="box" class="preview__box">
          <iframe class="preview__frame" src="source.html?preview" title="Preview" tabindex="-1"
                  :width="canvas.width" :height="canvas.height"
                  :style="{ transform: 'scale(' + scale + ')' }"></iframe>
        </div>
        <button type="button" class="btn btn--small preview__replay" @click="store.replayPreview()">Replay animation</button>
      </section>
    `,
  };
})((globalThis.ALT = globalThis.ALT || {}));
