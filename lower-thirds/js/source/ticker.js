/**
 * Draws the sliding supporter line (the Ticker object, see panel/output.js).
 *
 * The supporters are laid out once as a "set", and the set is repeated often
 * enough to fill the screen. Sliding the track left by exactly one set width,
 * forever, then looks like an endless line.
 */
(function (ALT) {
  'use strict';

  /** Must match the .tk transition in source.css. */
  const SLIDE_MS = 800;

  function element(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className;
    if (parent) parent.appendChild(node);
    return node;
  }

  function createTicker(stage) {
    const root = element('div', 'tk is-idle', stage);
    const label = element('div', 'tk__label', root);
    const viewport = element('div', 'tk__viewport', root);
    const track = element('div', 'tk__track', viewport);

    let entriesKey = '';
    let entries = [];
    let speed = 0;
    let visible = false;
    let replay;
    let leaveTimer = null;
    let layoutFrame = null;

    function buildSet() {
      const set = element('div', 'tk__set');
      entries.forEach((entry) => {
        const item = element('div', 'tk__entry', set);
        if (entry.logo) {
          const logo = element('img', 'tk__logo' + (entry.mono ? ' tk__logo--mono' : ''), item);
          logo.alt = entry.label || '';
          logo.style.setProperty('--tk-logo-scale', String(entry.scale || 1));
          // The set gets wider when a logo arrives; a missing logo becomes the name.
          logo.addEventListener('load', requestLayout);
          logo.addEventListener('error', () => {
            logo.remove();
            if (!item.querySelector('.tk__name')) {
              const words = item.querySelector('.tk__words') || element('div', 'tk__words', item);
              const name = element('span', 'tk__name');
              name.textContent = entry.label || '';
              words.insertBefore(name, words.firstChild);
            }
            requestLayout();
          });
          logo.src = entry.logo;
        }
        if (entry.name || entry.text || entry.web) {
          const words = element('div', 'tk__words', item);
          if (entry.name) element('span', 'tk__name', words).textContent = entry.name;
          if (entry.text || entry.web) {
            const about = element('span', 'tk__about', words);
            if (entry.text) element('span', 'tk__text', about).textContent = entry.text;
            if (entry.web) element('span', 'tk__web', about).textContent = entry.web;
          }
        }
      });
      return set;
    }

    /** Repeats the set until the screen is full and times the slide to the speed. */
    function layout() {
      layoutFrame = null;
      const first = track.firstElementChild;
      const setWidth = first ? first.offsetWidth : 0;
      if (!setWidth || !speed) return;

      const wanted = Math.ceil(viewport.offsetWidth / setWidth) + 1;
      while (track.children.length < wanted) track.appendChild(buildSet());
      while (track.children.length > wanted) track.lastElementChild.remove();

      track.style.setProperty('--tk-shift', -setWidth + 'px');
      track.style.setProperty('--tk-time', setWidth / speed + 's');
    }

    function requestLayout() {
      if (layoutFrame === null) layoutFrame = requestAnimationFrame(layout);
    }

    function rebuild() {
      track.textContent = '';
      if (entries.length > 0) track.appendChild(buildSet());
    }

    function restartSlide() {
      track.style.animation = 'none';
      void track.offsetWidth;
      track.style.animation = '';
    }

    function show() {
      clearTimeout(leaveTimer);
      root.classList.remove('is-idle');
      restartSlide();
      void root.offsetWidth; // start the transition from the hidden state
      root.classList.add('is-visible');
      visible = true;
    }

    function hide() {
      root.classList.remove('is-visible');
      visible = false;
      // Once off screen, stop drawing it altogether.
      leaveTimer = setTimeout(() => root.classList.add('is-idle'), SLIDE_MS);
    }

    function replayEntrance() {
      clearTimeout(leaveTimer);
      root.classList.add('is-resetting');
      root.classList.remove('is-visible');
      void root.offsetWidth;
      root.classList.remove('is-resetting');
      show();
    }

    function render(ticker) {
      const next = ticker || { visible: false, entries: [] };

      const style = root.style;
      style.setProperty('--tk-size', next.size + 'px');
      style.setProperty('--tk-offset-y', next.offsetY + 'px');
      style.setProperty('--tk-from', next.colorFrom);
      style.setProperty('--tk-to', next.colorTo);
      style.setProperty('--tk-text', next.textColor);
      root.classList.toggle('tk--top', next.anchor === 'top');

      label.textContent = next.title || '';
      label.hidden = !next.title;
      speed = Number(next.speed) || 0;

      const key = JSON.stringify(next.entries || []);
      if (key !== entriesKey) {
        entriesKey = key;
        entries = next.entries || [];
        rebuild();
      }

      const replayRequested = replay !== undefined && next.replay !== replay;
      replay = next.replay;

      const shouldShow = Boolean(next.visible) && (entries.length > 0 || Boolean(next.title));
      if (!shouldShow) {
        if (visible) hide();
      } else if (!visible) show();
      else if (replayRequested) replayEntrance();

      requestLayout();
    }

    window.addEventListener('resize', requestLayout);

    return { render };
  }

  ALT.createTicker = createTicker;
})((globalThis.ALT = globalThis.ALT || {}));
