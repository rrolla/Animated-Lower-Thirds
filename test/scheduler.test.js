'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scheduler } = require('./helpers');

const { PHASE, EVENT } = scheduler;
const timing = (mode) => ({ mode, animationMs: 1000, activeMs: 5000, inactiveMs: 10000 });

function switchedOn() {
  const runtime = scheduler.createRuntime();
  runtime.on = true;
  return runtime;
}

test('stays hidden while switched off', () => {
  const runtime = scheduler.createRuntime();
  assert.equal(scheduler.advance(runtime, true, timing('loop'), 0), null);
  assert.equal(runtime.phase, PHASE.HIDDEN);
});

test('shows as soon as it is switched on', () => {
  const runtime = switchedOn();
  assert.equal(scheduler.advance(runtime, true, timing('once'), 100), EVENT.SHOWN);
  assert.equal(runtime.phase, PHASE.VISIBLE);
  assert.equal(runtime.since, 100);
});

test('once: hides after animation + active time and switches itself off', () => {
  const runtime = switchedOn();
  scheduler.advance(runtime, true, timing('once'), 0);
  assert.equal(scheduler.advance(runtime, true, timing('once'), 5999), null);
  assert.equal(scheduler.advance(runtime, true, timing('once'), 6000), EVENT.FINISHED);
  assert.equal(runtime.phase, PHASE.HIDDEN);
  assert.equal(runtime.on, false);
});

test('hold: never hides by itself', () => {
  const runtime = switchedOn();
  scheduler.advance(runtime, true, timing('hold'), 0);
  assert.equal(scheduler.advance(runtime, true, timing('hold'), 1e12), null);
  assert.equal(runtime.phase, PHASE.VISIBLE);
});

test('loop: alternates between showing and a break, and stays switched on', () => {
  const runtime = switchedOn();
  const loop = timing('loop');
  scheduler.advance(runtime, true, loop, 0);
  assert.equal(scheduler.advance(runtime, true, loop, 6000), EVENT.REST);
  assert.equal(runtime.phase, PHASE.RESTING);
  assert.equal(scheduler.advance(runtime, true, loop, 16999), null);
  assert.equal(scheduler.advance(runtime, true, loop, 17000), EVENT.SHOWN);
  assert.equal(runtime.phase, PHASE.VISIBLE);
  assert.equal(runtime.on, true);
});

test('switching off or muting the output hides immediately', () => {
  const runtime = switchedOn();
  scheduler.advance(runtime, true, timing('hold'), 0);
  assert.equal(scheduler.advance(runtime, false, timing('hold'), 10), EVENT.HIDDEN);
  assert.equal(runtime.phase, PHASE.HIDDEN);
  assert.equal(runtime.on, true, 'muting keeps the switch on');
  assert.equal(scheduler.advance(runtime, true, timing('hold'), 20), EVENT.SHOWN);
});

test('leaving loop mode during a break shows again right away', () => {
  const runtime = switchedOn();
  scheduler.advance(runtime, true, timing('loop'), 0);
  scheduler.advance(runtime, true, timing('loop'), 6000);
  assert.equal(scheduler.advance(runtime, true, timing('hold'), 6100), EVENT.SHOWN);
});

test('a very late tick still makes only one transition', () => {
  const runtime = switchedOn();
  scheduler.advance(runtime, true, timing('loop'), 0);
  assert.equal(scheduler.advance(runtime, true, timing('loop'), 999999), EVENT.REST);
  assert.equal(runtime.since, 999999);
});

test('describe reports what the panel shows', () => {
  const runtime = scheduler.createRuntime();
  assert.equal(scheduler.describe(runtime, true, timing('once'), 0).kind, 'off');
  runtime.on = true;
  assert.equal(scheduler.describe(runtime, false, timing('once'), 0).kind, 'muted');
  scheduler.advance(runtime, true, timing('once'), 0);
  assert.deepEqual(scheduler.describe(runtime, true, timing('once'), 2000), { kind: 'live', remainingMs: 4000 });
  assert.equal(scheduler.describe(runtime, true, timing('hold'), 2000).kind, 'hold');
  scheduler.advance(runtime, true, timing('loop'), 6000);
  assert.deepEqual(scheduler.describe(runtime, true, timing('loop'), 7000), { kind: 'break', remainingMs: 10000 });
});

test('resolveTiming uses the defaults unless the lower third has its own', () => {
  const state = { defaults: { mode: 'loop', animationSec: 3, activeSec: 25, inactiveSec: 420 } };
  const own = { mode: 'hold', animationSec: 1.5, activeSec: 5, inactiveSec: 6 };
  assert.deepEqual(scheduler.resolveTiming(state, { customTiming: false, timing: own }), {
    mode: 'loop', animationMs: 3000, activeMs: 25000, inactiveMs: 420000,
  });
  assert.equal(scheduler.resolveTiming(state, { customTiming: true, timing: own }).animationMs, 1500);
});
