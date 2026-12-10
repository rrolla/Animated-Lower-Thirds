/**
 * Timing state machine for one lower third. Pure: no timers, no DOM.
 *
 * The panel calls `advance` a few times per second with the current time.
 * Everything is derived from timestamps, so a throttled or late tick only
 * delays a transition, it never loses count.
 *
 *   hidden  -- switched on -->  visible
 *   visible -- time is up  -->  hidden   (mode "once": also switches off)
 *                               resting  (mode "loop")
 *   resting -- break over  -->  visible
 *   any     -- switched off or output muted --> hidden
 *
 * Mode "hold" stays visible until it is switched off.
 */
(function (ALT) {
  'use strict';

  const PHASE = { HIDDEN: 'hidden', VISIBLE: 'visible', RESTING: 'resting' };
  const EVENT = { SHOWN: 'shown', REST: 'rest', FINISHED: 'finished', HIDDEN: 'hidden' };

  function createRuntime() {
    return { on: false, phase: PHASE.HIDDEN, since: 0 };
  }

  /** The timing that applies to a lower third, in milliseconds. */
  function resolveTiming(state, lowerThird) {
    const timing = lowerThird.customTiming ? lowerThird.timing : state.defaults;
    return {
      mode: timing.mode,
      animationMs: Math.round(timing.animationSec * 1000),
      activeMs: Math.round(timing.activeSec * 1000),
      inactiveMs: Math.round(timing.inactiveSec * 1000),
    };
  }

  /** When the current phase ends on its own (Infinity if it never does). */
  function phaseEndsAt(runtime, timing) {
    if (runtime.phase === PHASE.VISIBLE && timing.mode !== 'hold') {
      return runtime.since + timing.animationMs + timing.activeMs;
    }
    if (runtime.phase === PHASE.RESTING) {
      return runtime.since + timing.animationMs + timing.inactiveMs;
    }
    return Infinity;
  }

  function enter(runtime, phase, now) {
    runtime.phase = phase;
    runtime.since = now;
  }

  /**
   * Moves the runtime at most one step forward. Mutates `runtime`.
   * @param {boolean} outputLive the master switch
   * @returns {string|null} the EVENT that happened, if any
   */
  function advance(runtime, outputLive, timing, now) {
    const wanted = runtime.on && outputLive;

    if (!wanted) {
      if (runtime.phase === PHASE.HIDDEN) return null;
      enter(runtime, PHASE.HIDDEN, now);
      return EVENT.HIDDEN;
    }

    if (runtime.phase === PHASE.HIDDEN) {
      enter(runtime, PHASE.VISIBLE, now);
      return EVENT.SHOWN;
    }

    // The mode was changed away from "loop" during a break: show again now.
    if (runtime.phase === PHASE.RESTING && timing.mode !== 'loop') {
      enter(runtime, PHASE.VISIBLE, now);
      return EVENT.SHOWN;
    }

    if (now < phaseEndsAt(runtime, timing)) return null;

    if (runtime.phase === PHASE.RESTING) {
      enter(runtime, PHASE.VISIBLE, now);
      return EVENT.SHOWN;
    }

    if (timing.mode === 'loop') {
      enter(runtime, PHASE.RESTING, now);
      return EVENT.REST;
    }

    runtime.on = false;
    enter(runtime, PHASE.HIDDEN, now);
    return EVENT.FINISHED;
  }

  /**
   * What the panel shows next to the switch.
   * kind: 'off' | 'muted' | 'live' | 'hold' | 'break'; remainingMs for live/break.
   */
  function describe(runtime, outputLive, timing, now) {
    if (!runtime.on) return { kind: 'off', remainingMs: 0 };
    if (!outputLive) return { kind: 'muted', remainingMs: 0 };
    if (runtime.phase === PHASE.RESTING) {
      return { kind: 'break', remainingMs: Math.max(0, phaseEndsAt(runtime, timing) - now) };
    }
    if (timing.mode === 'hold') return { kind: 'hold', remainingMs: 0 };
    return { kind: 'live', remainingMs: Math.max(0, phaseEndsAt(runtime, timing) - now) };
  }

  ALT.scheduler = { PHASE, EVENT, createRuntime, resolveTiming, phaseEndsAt, advance, describe };
})((globalThis.ALT = globalThis.ALT || {}));
