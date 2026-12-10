'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { model } = require('./helpers');

test('normalize builds a complete state from nothing', () => {
  const state = model.normalize(null);
  assert.equal(state.version, model.VERSION);
  assert.equal(state.live, true);
  assert.equal(state.lowerThirds.length, 1);
  assert.deepEqual(state.defaults, model.DEFAULT_TIMING);
  assert.deepEqual(state.lowerThirds[0].look, model.DEFAULT_LOOK);
  assert.deepEqual(state.lowerThirds[0].content, { name: '', location: '', info: '' });
});

test('normalize is stable: normalizing twice changes nothing', () => {
  const once = model.normalize({ lowerThirds: [{ content: { name: 'A' }, presets: [{ name: 'B' }] }] });
  assert.deepEqual(model.normalize(model.clone(once)), once);
});

test('normalize repairs wrong types and clamps numbers', () => {
  const state = model.normalize({
    live: 'yes',
    defaults: { mode: 'forever', animationSec: -5, activeSec: '12', inactiveSec: 1e9 },
    lowerThirds: [{ look: { size: 9999, align: 'top', style: 'cube', anchor: 'middle', colorFrom: 'red', colorTo: '#abcdef', uppercase: 0 } }],
  });
  assert.equal(state.live, true);
  assert.equal(state.defaults.mode, 'loop');
  assert.equal(state.defaults.animationSec, model.LIMITS.animationSec[0]);
  assert.equal(state.defaults.activeSec, 12);
  assert.equal(state.defaults.inactiveSec, model.LIMITS.inactiveSec[1]);
  const look = state.lowerThirds[0].look;
  assert.equal(look.size, model.LIMITS.size[1]);
  assert.equal(look.align, 'left');
  assert.equal(look.style, 'hexagon');
  assert.equal(look.anchor, 'bottom');
  assert.equal(look.colorFrom, model.DEFAULT_LOOK.colorFrom);
  assert.equal(look.colorTo, '#ABCDEF');
  assert.equal(look.uppercase, true);
});

test('normalize keeps false and 0, which the old importer dropped', () => {
  const state = model.normalize({
    live: false,
    lowerThirds: [{ look: { uppercase: false, facets: false, offsetX: 0, offsetY: 0 } }],
  });
  assert.equal(state.live, false);
  assert.equal(state.lowerThirds[0].look.uppercase, false);
  assert.equal(state.lowerThirds[0].look.facets, false);
  assert.equal(state.lowerThirds[0].look.offsetX, 0);
});

test('normalize gives duplicate ids a new id and drops a dangling active preset', () => {
  const state = model.normalize({
    lowerThirds: [
      { id: 'same', activePresetId: 'gone', presets: [{ id: 'p', name: 'A' }, { id: 'p', name: 'B' }] },
      { id: 'same' },
    ],
  });
  assert.notEqual(state.lowerThirds[0].id, state.lowerThirds[1].id);
  assert.equal(state.lowerThirds[0].activePresetId, null);
  const presetIds = state.lowerThirds[0].presets.map((preset) => preset.id);
  assert.equal(new Set(presetIds).size, 2);
});

test('normalize keeps the mirror ball style and the top position', () => {
  const look = model.normalize({ lowerThirds: [{ look: { style: 'ball', anchor: 'top' } }] }).lowerThirds[0].look;
  assert.equal(look.style, 'ball');
  assert.equal(look.anchor, 'top');
});

test('normalize limits the number of lower thirds', () => {
  const state = model.normalize({ lowerThirds: Array.from({ length: 50 }, () => ({})) });
  assert.equal(state.lowerThirds.length, model.MAX_LOWER_THIRDS);
});
