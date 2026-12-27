import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStorageSummary,
  formatBytes,
  formatListeningDuration,
  formatTime,
  sanitizeDocId,
} from './offlineUtils';

test('formatBytes formats KB, MB, and zero cleanly', () => {
  assert.equal(formatBytes(0), '0 KB');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});

test('formatTime and formatListeningDuration produce readable output', () => {
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(-4), '0:00');
  assert.equal(formatListeningDuration(1800), '30 min');
  assert.equal(formatListeningDuration(3900), '1 h 5 min');
});

test('sanitizeDocId enforces Firestore safe ID pattern', () => {
  const clean = sanitizeDocId('track/with spaces!@#$%and:symbols');
  assert.match(clean, /^[a-zA-Z0-9_-]+$/);
  assert.ok(clean.length <= 120);
});

test('computeStorageSummary aggregates byte sizes and percentage', () => {
  const s = computeStorageSummary([1024 * 1024, 3 * 1024 * 1024], 10 * 1024 * 1024);
  assert.equal(s.count, 2);
  assert.equal(s.totalBytes, 4 * 1024 * 1024);
  assert.equal(Math.round(s.percentUsed), 40);
});
