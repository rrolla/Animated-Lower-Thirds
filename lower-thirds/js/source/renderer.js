/**
 * Draws RenderItems (see panel/output.js) into the page. No framework.
 *
 * The CSS does all the animating with transitions on the `is-visible` class,
 * so interrupting an entrance or exit simply reverses from where it was.
 * This file only decides when classes and text change.
 */
(function (ALT) {
  'use strict';

  /** Wait for typing to pause before cross-fading text that is on screen. */
  const SWAP_DELAY_MS = 350;
  /** Must match the `is-swapping` transition in source.css. */
  const SWAP_FADE_MS = 220;

  const PHASE = { HIDDEN: 'hidden', VISIBLE: 'visible', LEAVING: 'leaving' };

  /** Twinkling stars on the mirror ball. Placed and timed in source.css (.lt__glint). */
  const GLINT_COUNT = 5;

  function element(className, parent) {
    const node = document.createElement('div');
    node.className = className;
    if (parent) parent.appendChild(node);
    return node;
  }

  function sameContent(a, b) {
    return a.name === b.name && a.location === b.location && a.info === b.info;
  }

  function fontStack(family) {
    const name = String(family || '').replace(/["\\;{}]/g, '').trim();
    return (name ? '"' + name + '", ' : '') + 'system-ui, sans-serif';
  }

  function createView(stage) {
    const root = element('lt is-idle', stage);
    const bar = element('lt__bar', root);
    const decor = element('lt__decor', bar);
    for (let i = 0; i < GLINT_COUNT; i += 1) element('lt__glint', decor);
    const textBox = element('lt__text', root);
    const headline = element('lt__headline', textBox);
    const name = element('lt__name', headline);
    const location = element('lt__location', headline);
    const info = element('lt__info', textBox);

    return {
      root,
      nodes: { headline, name, location, info },
      phase: PHASE.HIDDEN,
      styleClass: '',
      content: null,
      pendingContent: null,
      animationMs: 0,
      replay: undefined,
      leaveTimer: null,
      swapTimer: null,
    };
  }

  function writeContent(view, content) {
    const { headline, name, location, info } = view.nodes;
    name.textContent = content.name;
    location.textContent = content.location;
    info.textContent = content.info;
    name.hidden = !content.name.trim();
    location.hidden = !content.location.trim();
    info.hidden = !content.info.trim();
    headline.hidden = name.hidden && location.hidden;
    view.content = content;
    view.pendingContent = null;
  }

  function applyLook(view, item) {
    const { root } = view;
    const look = item.look;
    const styleClass = 'lt--style-' + String(look.style || 'hexagon').replace(/[^a-z]/g, '');
    if (view.styleClass !== styleClass) {
      if (view.styleClass) root.classList.remove(view.styleClass);
      root.classList.add(styleClass);
      view.styleClass = styleClass;
    }
    root.classList.toggle('lt--top', look.anchor === 'top');
    root.classList.toggle('lt--left', look.align === 'left');
    root.classList.toggle('lt--center', look.align === 'center');
    root.classList.toggle('lt--right', look.align === 'right');
    root.classList.toggle('lt--uppercase', look.uppercase);
    root.classList.toggle('lt--plain', !look.facets);

    const style = root.style;
    style.setProperty('--lt-size', look.size + 'px');
    style.setProperty('--lt-name-zoom', String(look.nameSize / 100));
    style.setProperty('--lt-location-zoom', String(look.locationSize / 100));
    style.setProperty('--lt-info-zoom', String(look.infoSize / 100));
    style.setProperty('--lt-offset-x', look.offsetX + 'px');
    style.setProperty('--lt-offset-y', look.offsetY + 'px');
    style.setProperty('--lt-from', look.colorFrom);
    style.setProperty('--lt-to', look.colorTo);
    style.setProperty('--lt-text', look.textColor);
    style.setProperty('--lt-name-font', fontStack(look.nameFont));
    style.setProperty('--lt-info-font', fontStack(look.infoFont));
    style.setProperty('--lt-duration', item.animationMs + 'ms');
    view.animationMs = item.animationMs;
  }

  function cancelSwap(view) {
    clearTimeout(view.swapTimer);
    view.swapTimer = null;
    view.root.classList.remove('is-swapping');
  }

  /** Text changed while on screen: fade the text out, replace it, fade it in. */
  function scheduleSwap(view) {
    clearTimeout(view.swapTimer);
    view.root.classList.remove('is-swapping');
    view.swapTimer = setTimeout(() => {
      view.root.classList.add('is-swapping');
      view.swapTimer = setTimeout(() => {
        if (view.pendingContent) writeContent(view, view.pendingContent);
        cancelSwap(view);
      }, SWAP_FADE_MS);
    }, SWAP_DELAY_MS);
  }

  function applyContent(view, content) {
    const target = view.pendingContent || view.content;
    if (target && sameContent(target, content)) return;

    if (view.phase === PHASE.VISIBLE) {
      view.pendingContent = content;
      scheduleSwap(view);
    } else if (view.phase === PHASE.LEAVING) {
      // Keep the old text until it is off screen.
      view.pendingContent = content;
    } else {
      writeContent(view, content);
    }
  }

  function flushPendingContent(view) {
    cancelSwap(view);
    if (view.pendingContent) writeContent(view, view.pendingContent);
  }

  function show(view) {
    if (view.phase === PHASE.VISIBLE) return;
    clearTimeout(view.leaveTimer);
    flushPendingContent(view);
    view.root.classList.remove('is-idle');
    void view.root.offsetWidth; // start the transition from the hidden state
    view.root.classList.add('is-visible');
    view.phase = PHASE.VISIBLE;
  }

  function settleHidden(view) {
    view.phase = PHASE.HIDDEN;
    view.root.classList.add('is-idle');
    flushPendingContent(view);
  }

  function hide(view) {
    if (view.phase !== PHASE.VISIBLE) return;
    cancelSwap(view);
    view.root.classList.remove('is-visible');
    view.phase = PHASE.LEAVING;
    view.leaveTimer = setTimeout(() => settleHidden(view), view.animationMs);
  }

  /** Jumps back to hidden without animating, then plays the entrance again. */
  function replayEntrance(view) {
    clearTimeout(view.leaveTimer);
    view.root.classList.add('is-resetting');
    view.root.classList.remove('is-visible');
    void view.root.offsetWidth;
    view.root.classList.remove('is-resetting');
    view.phase = PHASE.HIDDEN;
    show(view);
  }

  function destroyView(view) {
    clearTimeout(view.leaveTimer);
    clearTimeout(view.swapTimer);
    view.root.remove();
  }

  function createRenderer(stage) {
    const views = new Map();

    function render(items) {
      const wanted = new Set(items.map((item) => item.id));
      views.forEach((view, id) => {
        if (!wanted.has(id)) {
          destroyView(view);
          views.delete(id);
        }
      });

      items.forEach((item, index) => {
        let view = views.get(item.id);
        if (!view) {
          view = createView(stage);
          views.set(item.id, view);
        }
        // Stack by list order without moving nodes, which would restart animations.
        view.root.style.zIndex = String(index + 1);
        applyLook(view, item);
        applyContent(view, item.content);

        const replayRequested = view.replay !== undefined && item.replay !== view.replay;
        view.replay = item.replay;

        if (!item.visible) hide(view);
        else if (replayRequested) replayEntrance(view);
        else show(view);
      });
    }

    return { render };
  }

  ALT.createRenderer = createRenderer;
})((globalThis.ALT = globalThis.ALT || {}));
