'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { model, actions, output, scheduler } = require('./helpers');

function stateWith(count) {
  const state = model.createState();
  while (state.lowerThirds.length < count) actions.addLowerThird(state);
  return state;
}

function fill(lowerThird, name, info) {
  lowerThird.content.name = name;
  lowerThird.content.location = '';
  lowerThird.content.info = info || '';
}

test('addLowerThird copies the look in use and stops at the maximum', () => {
  const state = model.createState();
  state.lowerThirds[0].look.colorFrom = '#112233';
  const added = actions.addLowerThird(state);
  assert.equal(added.look.colorFrom, '#112233');
  assert.notEqual(added.look, state.lowerThirds[0].look, 'the look is a copy, not shared');
  assert.equal(added.title, 'Lower third 2');
  while (actions.addLowerThird(state)) { /* fill up */ }
  assert.equal(state.lowerThirds.length, model.MAX_LOWER_THIRDS);
});

test('removeLowerThird removes the chosen one and keeps the last one', () => {
  const state = stateWith(3);
  const [first, second, third] = state.lowerThirds.map((lowerThird) => lowerThird.id);
  assert.equal(actions.removeLowerThird(state, second), true);
  assert.deepEqual(state.lowerThirds.map((lowerThird) => lowerThird.id), [first, third]);
  actions.removeLowerThird(state, first);
  assert.equal(actions.removeLowerThird(state, third), false);
  assert.equal(state.lowerThirds.length, 1);
});

test('moveLowerThird reorders and refuses to leave the list', () => {
  const state = stateWith(3);
  const [a, b, c] = state.lowerThirds.map((lowerThird) => lowerThird.id);
  assert.equal(actions.moveLowerThird(state, a, -1), false);
  assert.equal(actions.moveLowerThird(state, a, 1), true);
  assert.deepEqual(state.lowerThirds.map((lowerThird) => lowerThird.id), [b, a, c]);
  assert.equal(actions.moveLowerThird(state, c, 1), false);
});

test('presets: save, load, edit, update, delete', () => {
  const lowerThird = model.createState().lowerThirds[0];
  assert.equal(actions.canSavePreset(lowerThird), false, 'nothing to save while empty');

  fill(lowerThird, 'Anna', 'Host');
  const anna = actions.savePreset(lowerThird);
  fill(lowerThird, 'Jānis', 'Guest');
  const janis = actions.savePreset(lowerThird);
  assert.equal(lowerThird.activePresetId, janis.id);
  assert.equal(actions.presetIsDirty(lowerThird), false);

  actions.loadPreset(lowerThird, anna.id);
  assert.equal(lowerThird.content.name, 'Anna');
  assert.equal(lowerThird.content.info, 'Host');

  lowerThird.content.info = 'Producer';
  assert.equal(actions.presetIsDirty(lowerThird), true);
  assert.equal(anna.info, 'Host', 'editing the text does not change the preset');
  actions.updateActivePreset(lowerThird);
  assert.equal(anna.info, 'Producer');
  assert.equal(actions.presetIsDirty(lowerThird), false);

  actions.deletePreset(lowerThird, anna.id);
  assert.equal(lowerThird.activePresetId, null);
  assert.equal(lowerThird.presets.length, 1);
  assert.equal(lowerThird.content.name, 'Anna', 'deleting a preset leaves the text alone');
});

test('loadNextPreset walks through the presets and wraps around', () => {
  const lowerThird = model.createState().lowerThirds[0];
  assert.equal(actions.loadNextPreset(lowerThird), false);
  ['A', 'B', 'C'].forEach((name) => {
    fill(lowerThird, name);
    actions.savePreset(lowerThird);
  });
  lowerThird.activePresetId = null;
  const seen = [];
  for (let i = 0; i < 4; i += 1) {
    actions.loadNextPreset(lowerThird);
    seen.push(lowerThird.content.name);
  }
  assert.deepEqual(seen, ['A', 'B', 'C', 'A']);
});

test('applyLookToAll copies, so later edits stay separate', () => {
  const state = stateWith(2);
  state.lowerThirds[0].look.size = 40;
  actions.applyLookToAll(state, state.lowerThirds[0].id);
  assert.equal(state.lowerThirds[1].look.size, 40);
  state.lowerThirds[0].look.size = 20;
  assert.equal(state.lowerThirds[1].look.size, 40);
});

test('setStyle brings the style palette unless the colours were customised', () => {
  const lowerThird = model.createState().lowerThirds[0];
  actions.setStyle(lowerThird, 'poster');
  assert.equal(lowerThird.look.style, 'poster');
  assert.equal(lowerThird.look.colorTo, model.STYLE_PALETTES.poster.colorTo);

  actions.setStyle(lowerThird, 'ball');
  assert.equal(lowerThird.look.colorFrom, model.STYLE_PALETTES.ball.colorFrom);

  lowerThird.look.colorTo = '#00FF00';
  actions.setStyle(lowerThird, 'poster');
  assert.equal(lowerThird.look.style, 'poster');
  assert.equal(lowerThird.look.colorTo, '#00FF00', 'a picked colour is kept');

  actions.setStyle(lowerThird, 'cube');
  assert.equal(lowerThird.look.style, 'poster', 'unknown styles are ignored');
});

test('live items follow the runtimes, by id, in list order', () => {
  const state = stateWith(2);
  const [first, second] = state.lowerThirds;
  fill(second, 'On air');
  const runtimes = { [second.id]: { on: true, phase: scheduler.PHASE.VISIBLE, since: 0 } };

  let items = output.buildLiveItems(state, runtimes);
  assert.deepEqual(items.map((item) => [item.id, item.visible]), [[first.id, false], [second.id, true]]);
  assert.equal(items[1].content.name, 'On air');
  assert.equal(items[1].animationMs, 3000);

  actions.moveLowerThird(state, second.id, -1);
  items = output.buildLiveItems(state, runtimes);
  assert.deepEqual(items.map((item) => [item.id, item.visible]), [[second.id, true], [first.id, false]]);
});

test('preview items show only the focused lower third, always visible', () => {
  const state = stateWith(2);
  const items = output.buildPreviewItems(state, state.lowerThirds[1].id, 7);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, state.lowerThirds[1].id);
  assert.equal(items[0].visible, true);
  assert.equal(items[0].replay, 7);
  assert.equal(output.buildPreviewItems(state, 'missing', 0)[0].id, state.lowerThirds[0].id);
});

test('event artists are added as presets once, up to the limit', () => {
  const lowerThird = stateWith(1).lowerThirds[0];
  const artists = [
    { name: 'DJ A', location: 'Rīga', info: 'Set' },
    { name: 'DJ B', location: '', info: '' },
    { name: '', location: '', info: '' },
  ];
  assert.equal(actions.missingPresets(lowerThird, artists).length, 2);
  assert.equal(actions.addPresets(lowerThird, artists), 2);
  assert.deepEqual(lowerThird.presets.map((preset) => preset.name), ['DJ A', 'DJ B']);
  assert.equal(actions.addPresets(lowerThird, artists), 0);
  assert.equal(actions.missingPresets(lowerThird, undefined).length, 0);

  while (lowerThird.presets.length < model.MAX_PRESETS - 1) lowerThird.presets.push({ id: 'x' + lowerThird.presets.length, name: 'n' + lowerThird.presets.length, location: '', info: '' });
  assert.equal(actions.addPresets(lowerThird, [{ name: 'C' }, { name: 'D' }]), 1);
});
