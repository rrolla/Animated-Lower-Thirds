/* Test bench behaviour. Not loaded by OBS. */
(function () {
  'use strict';

  const SOURCE_WIDTH = 1920;

  const canvas = document.getElementById('canvas');
  const source = document.getElementById('source');

  // Scale the 1920x1080 source to the space available, like the OBS preview does.
  function fitSource() {
    source.style.transform = 'scale(' + canvas.clientWidth / SOURCE_WIDTH + ')';
  }
  new ResizeObserver(fitSource).observe(canvas);
  fitSource();

  document.getElementById('backdrops').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-backdrop]');
    if (!button) return;
    canvas.dataset.backdrop = button.dataset.backdrop;
    document.querySelectorAll('#backdrops button').forEach((other) => {
      other.classList.toggle('is-selected', other === button);
    });
  });

  // Same as "Refresh cache of current page" on an OBS browser source.
  document.getElementById('reload-source').addEventListener('click', () => {
    source.contentWindow.location.reload();
  });

  document.getElementById('dock-width').addEventListener('change', (event) => {
    document.documentElement.style.setProperty('--dock-width', event.target.value + 'px');
  });

  // The server writes the same file the OBS Lua script writes on a hotkey.
  document.getElementById('hotkeys').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (button) fetch('/__hotkey?action=' + encodeURIComponent(button.dataset.action), { method: 'POST' });
  });

  // Live reload when files change.
  new EventSource('/__reload').onmessage = () => location.reload();
})();
