import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProceduralPalette, hashString, hslToHex, rgbToHsl } from './colorPalette';

test('buildProceduralPalette is deterministic for the same track metadata', () => {
  const a = buildProceduralPalette('Horizonte de Cristal', 'Valentina Soler');
  const b = buildProceduralPalette('horizonte de cristal', 'valentina soler');
  assert.deepEqual(a, b);
  assert.match(a.primary, /^#[0-9a-f]{6}$/i);
  assert.match(a.secondary, /^#[0-9a-f]{6}$/i);
  assert.match(a.accent, /^#[0-9a-f]{6}$/i);
});

test('different tracks produce distinct hashes and palettes', () => {
  assert.notEqual(
    hashString('Horizonte de Cristal::Valentina Soler'),
    hashString('Bruma del Sur::Mateo Valdés')
  );
  const p1 = buildProceduralPalette('Horizonte de Cristal', 'Valentina Soler');
  const p2 = buildProceduralPalette('Bruma del Sur', 'Mateo Valdés');
  assert.notEqual(p1.primary, p2.primary);
});

test('hslToHex and rgbToHsl convert primary colors accurately', () => {
  assert.equal(hslToHex(0, 100, 50), '#ff0000');
  assert.equal(hslToHex(120, 100, 50), '#00ff00');
  const blue = rgbToHsl(0, 0, 255);
  assert.equal(blue.h, 240);
  assert.equal(blue.s, 100);
  assert.equal(blue.l, 50);
});
