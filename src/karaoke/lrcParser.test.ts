import test from 'node:test';
import assert from 'node:assert/strict';
import { getActiveLyricState, getWordFillProgress, parseLrc } from './lrcParser';

const SAMPLE_LRC = `[ti:Test]
[00:00.00]<00:00.00>Enciende <00:01.00>el <00:01.50>pulso
[00:04.00]<00:04.00>Rompe <00:05.00>el <00:06.00>cristal`;

const SAMPLE_TR = `[00:00.00]Ignite the pulse
[00:04.00]Break the glass`;

test('parseLrc parses inline word timestamps and translations', () => {
  const lines = parseLrc(SAMPLE_LRC, 12, SAMPLE_TR);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, 'Enciende el pulso');
  assert.equal(lines[0].words.length, 3);
  assert.equal(lines[0].translation, 'Ignite the pulse');
  assert.equal(lines[1].text, 'Rompe el cristal');
  assert.equal(lines[1].translation, 'Break the glass');
});

test('getActiveLyricState respects positive and negative sync offsets', () => {
  const lines = parseLrc(SAMPLE_LRC, 12);
  const before = getActiveLyricState(lines, 3.8, 0);
  assert.equal(before.activeIndex, 0);

  const nudgedForward = getActiveLyricState(lines, 3.8, 300);
  assert.equal(nudgedForward.activeIndex, 1);

  const nudgedBack = getActiveLyricState(lines, 4.1, -300);
  assert.equal(nudgedBack.activeIndex, 0);
});

test('getWordFillProgress clamps between 0 and 1', () => {
  const lines = parseLrc(SAMPLE_LRC, 12);
  const firstWord = lines[0].words[0];
  assert.equal(getWordFillProgress(firstWord, -1), 0);
  assert.equal(getWordFillProgress(firstWord, 0.5), 0.5);
  assert.equal(getWordFillProgress(firstWord, 2), 1);
});

test('parseLrc returns empty array when lyrics are missing', () => {
  assert.deepEqual(parseLrc(undefined), []);
  assert.deepEqual(parseLrc('   '), []);
});
