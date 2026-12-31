'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateConfig, mapRhubarbCue, selectCue } = require('../lib/animation-engine');

test('accepts a valid minimal script', () => {
  const result = validateConfig({ karakter: 'vanessa', latar: 'bg.jpg', audio: 'voice.mp3', durasi: 10 }, { checkAssets: false });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('rejects malformed and reversed time ranges', () => {
  const result = validateConfig({ karakter: 'vanessa', latar: 'x', audio: 'y', durasi: 10, kaget: [[5, 4]] }, { checkAssets: false });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.field === 'kaget[0]'));
});

test('rejects a timeline that extends beyond duration', () => {
  const result = validateConfig({ karakter: 'vanessa', latar: 'x', audio: 'y', durasi: 4, closeup: [[3, 4.2]] }, { checkAssets: false });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.field === 'durasi'));
});

test('validates zoom scale and subtitle text', () => {
  const result = validateConfig({ karakter: 'v', latar: 'x', audio: 'y', durasi: 10, zoom: [[1, 2, 9]], subtitle: [[1, 2, 4]] }, { checkAssets: false });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.field.startsWith('zoom')));
  assert.ok(result.errors.some(e => e.field.startsWith('subtitle')));
});

test('maps all supported Rhubarb values and safely defaults unknown values', () => {
  assert.equal(mapRhubarbCue('D'), 'a');
  assert.equal(mapRhubarbCue('X'), 'tertutup');
  assert.equal(mapRhubarbCue('?'), 'tertutup');
});

test('selects cue with inclusive start and exclusive end', () => {
  const cues = [{ start: 1, end: 2, value: 'D' }];
  assert.equal(selectCue(cues, 1), cues[0]);
  assert.equal(selectCue(cues, 2), null);
});

const sample = { karakter: 'vanessa', latar: 'latar/kamar.jpg', audio: 'audio/video-01.mp3', durasi: 10 };
const root = require('node:path').join(__dirname, '..');
const fields = cfg => validateConfig(cfg, { root }).errors.map(e => e.field);

test('accepts existing assets including outfit and pose', () => {
  assert.deepEqual(fields({ ...sample, outfit: 'kamar', pose: [[0, 1, 'dadah']] }), []);
});

test('rejects missing character, outfit and pose assets', () => {
  assert.ok(fields({ ...sample, karakter: 'budi' }).includes('karakter'));
  assert.ok(fields({ ...sample, outfit: 'pesta' }).includes('outfit'));
  assert.ok(fields({ ...sample, pose: [[0, 1, 'lompat']] }).includes('pose[0][2]'));
});

test('rejects unknown fields and non-string character without crashing', () => {
  assert.ok(fields({ ...sample, subtitel: [] }).includes('subtitel'));
  assert.ok(fields({ ...sample, karakter: 5 }).includes('karakter'));
});
