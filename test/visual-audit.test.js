'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { auditMouthCues, expectedCharacterAssets } = require('../lib/visual-audit');

test('accepts chronological non-overlapping Rhubarb cues', () => {
  const result = auditMouthCues([{ start: 0, end: 0.2, value: 'X' }, { start: 0.2, end: 0.5, value: 'D' }], 1);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('rejects invalid, overlapping, unordered and over-duration cues', () => {
  const result = auditMouthCues([
    { start: 1, end: 2, value: 'A' },
    { start: 1.5, end: 2.5, value: 'D' },
    { start: 0.5, end: 3, value: 'B' }
  ], 2.6);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(message => message.includes('bertumpang tindih')));
  assert.ok(result.errors.some(message => message.includes('tidak kronologis')));
  assert.ok(result.errors.some(message => message.includes('melewati durasi')));
});

test('warns for unknown Rhubarb shapes and long cue gaps', () => {
  const result = auditMouthCues([{ start: 0, end: 0.1, value: '?' }, { start: 0.6, end: 0.8, value: 'X' }], 1);
  assert.equal(result.valid, true);
  assert.ok(result.warnings.some(message => message.includes('tidak dikenal')));
  assert.ok(result.warnings.some(message => message.includes('jeda cue')));
});

test('derives expected asset paths from character and script poses', () => {
  const assets = expectedCharacterAssets('vanessa', { pose: [[0, 1, 'dadah']], outfit: 'kamar' });
  assert.ok(assets.required.includes('karakter/vanessa/pose/dadah.png'));
  assert.ok(assets.hdRequired.includes('karakter/vanessa/hd/kepala_botak.png'));
  assert.ok(assets.hdPoseOptional.includes('karakter/vanessa/hd/pose/dadah-full.png'));
  assert.ok(assets.fullBodyRequired.includes('karakter/vanessa/hd/badan_kamar.png'));
  assert.ok(assets.fullBodyRequired.includes('karakter/vanessa/hd/posisi.json'));
});
