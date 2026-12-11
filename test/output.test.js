'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ALT = require('./helpers');

const { model, output } = ALT;

const LIST = [
  { id: 'a', name: 'Alfa', web: 'alfa.lv', logo: 'supporters/logos/a.png', scale: 1.2, mono: true },
  { id: 'b', name: 'Beta', logo: null, scale: 1, mono: false },
  { id: 'c', name: 'Gamma', logo: 'supporters/logos/c.png', scale: 1, mono: false },
];

function entries(change) {
  const state = model.createState();
  Object.assign(state.supporters, change);
  return output.supporterEntries(state.supporters, LIST);
}

test('logos view shows logos, and the name where there is no logo', () => {
  assert.deepEqual(
    entries({ view: 'logos' }).map((entry) => [entry.name, entry.logo]),
    [['', 'supporters/logos/a.png'], ['Beta', null], ['', 'supporters/logos/c.png']]
  );
});

test('names view never sends a logo', () => {
  assert.deepEqual(
    entries({ view: 'names' }).map((entry) => [entry.name, entry.logo]),
    [['Alfa', null], ['Beta', null], ['Gamma', null]]
  );
});

test('both view sends the logo and the name', () => {
  const first = entries({ view: 'both' })[0];
  assert.equal(first.name, 'Alfa');
  assert.equal(first.logo, 'supporters/logos/a.png');
  assert.equal(first.mono, true);
  assert.equal(first.scale, 1.2);
});

test('hidden supporters are left out and extra names are added at the end', () => {
  const result = entries({ hidden: ['a', 'c'], extra: ' Jānis \n\n  Līga' });
  assert.deepEqual(result.map((entry) => entry.name), ['Beta', 'Jānis', 'Līga']);
});

test('a missing supporter list still gives the extra names', () => {
  const state = model.createState();
  state.supporters.extra = 'Solo';
  assert.deepEqual(output.supporterEntries(state.supporters, undefined).map((entry) => entry.name), ['Solo']);
});

test('the ticker carries visibility and the look', () => {
  const state = model.createState();
  const ticker = output.buildTicker(state, LIST, true);
  assert.equal(ticker.visible, true);
  assert.equal(ticker.title, model.DEFAULT_SUPPORTERS.title);
  assert.equal(ticker.entries.length, 3);
  assert.equal(output.buildTicker(state, LIST, false).visible, false);
});

test('the preview shows no lower third while the supporter line is edited', () => {
  const state = model.createState();
  assert.deepEqual(output.buildPreviewItems(state, output.SUPPORTERS_FOCUS, 0), []);
  assert.equal(output.buildPreviewItems(state, state.lowerThirds[0].id, 0).length, 1);
});

test('supporter settings and line sizes are kept in range', () => {
  const state = model.normalize({
    supporters: { speed: 99999, view: 'video', hidden: ['a', 7, ''], extra: 5 },
    lowerThirds: [{ look: { nameSize: 500, locationSize: 'x', infoSize: 80 } }],
  });
  assert.equal(state.supporters.speed, model.LIMITS.supporterSpeed[1]);
  assert.equal(state.supporters.view, 'logos');
  assert.deepEqual(state.supporters.hidden, ['a']);
  assert.equal(state.supporters.extra, '');
  const look = state.lowerThirds[0].look;
  assert.deepEqual([look.nameSize, look.locationSize, look.infoSize], [200, 100, 80]);
});

test('descriptions come from the built-in list unless one was typed in the panel', () => {
  const state = model.createState();
  const builtIn = { a: 'Radio', c: 'Bakery' };
  state.supporters.descriptions = { c: 'Cakes ' };
  assert.deepEqual(
    output.supporterEntries(state.supporters, LIST, builtIn).map((entry) => entry.text),
    ['Radio', '', 'Cakes']
  );
  state.supporters.descriptions = { a: '' };
  assert.equal(output.supporterEntries(state.supporters, LIST, builtIn)[0].text, '');
  state.supporters.showDescriptions = false;
  assert.deepEqual(output.supporterEntries(state.supporters, LIST, builtIn).map((entry) => entry.text), ['', '', '']);
});

test('web addresses are sent for supporters that have one, unless switched off', () => {
  const state = model.createState();
  state.supporters.extra = 'Solo';
  assert.deepEqual(output.supporterEntries(state.supporters, LIST).map((entry) => entry.web), ['alfa.lv', '', '', '']);
  state.supporters.showWeb = false;
  assert.equal(output.supporterEntries(state.supporters, LIST)[0].web, '');
});

test('supporters follow the hand-kept order, unnamed ones come after in their own order', () => {
  const ids = (order) => output.orderSupporters(LIST, order).map((supporter) => supporter.id);
  assert.deepEqual(ids(['c', 'missing', 'a']), ['c', 'a', 'b']);
  assert.deepEqual(ids(['b']), ['b', 'a', 'c']);
  assert.deepEqual(ids(undefined), ['a', 'b', 'c']);
});

test('a new state leaves out the supporters that are off by default', () => {
  assert.deepEqual(model.createState().supporters.hidden, ['urdt']);
  assert.deepEqual(model.normalize({ supporters: { hidden: [] } }).supporters.hidden, []);
});
