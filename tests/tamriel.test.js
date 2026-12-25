import test from 'node:test';
import assert from 'node:assert/strict';
import { ISLANDS, LINES, PROVINCES, SHEET } from '../data/tamriel.js';
import { createRandom, joinLines, ringAround, roughen } from '../js/geometry.js';

const ends = (name) => {
  const line = LINES[name.replace('-', '')];
  return name.startsWith('-') ? [line.at(-1), line[0]] : [line[0], line.at(-1)];
};

test('should close every province: each line starts where the one before it ends', () => {
  for (const { id, outline } of PROVINCES) {
    outline.forEach((name, index) => {
      const next = outline[(index + 1) % outline.length];
      assert.deepEqual(ends(name)[1], ends(next)[0], `${id}: ${name} to ${next}`);
    });
  }
});

test('should use each coast once and each border twice, in opposite directions', () => {
  const used = PROVINCES.flatMap((province) => province.outline);
  for (const name of Object.keys(LINES)) {
    const uses = used.filter((entry) => entry.replace('-', '') === name);
    if (name.endsWith('Coast')) assert.equal(uses.length, 1, name);
    else assert.deepEqual(uses.sort(), [`-${name}`, name], name);
  }
});

test('should keep everything on the sheet', () => {
  const points = [...Object.values(LINES).flat(), ...ISLANDS.flatMap(({ points: ring, circle }) => ring ?? [circle])];
  for (const [x, y] of points) {
    assert.ok(x > SHEET.x && x < SHEET.x + SHEET.width && y > SHEET.y && y < SHEET.y + SHEET.height, `${x},${y}`);
  }
});

test('should add the same detail every time and keep the given points', () => {
  const line = [[0, 0], [40, 0], [40, 30]];
  const rough = roughen(line, 0.2, createRandom('coast'));
  assert.deepEqual(rough, roughen(line, 0.2, createRandom('coast')));
  for (const point of line) assert.ok(rough.some(([x, y]) => x === point[0] && y === point[1]));
  assert.ok(rough.length > 20);
});

test('should join lines without repeating the shared points, and close small islands', () => {
  assert.deepEqual(joinLines(['a', '-b'], { a: [[0, 0], [1, 0], [1, 1]], b: [[0, 0], [0, 1], [1, 1]] }), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const ring = ringAround([5, 5, 3], 'isle');
  assert.deepEqual(ring[0], ring.at(-1));
});
