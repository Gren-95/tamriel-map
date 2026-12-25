import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GAMES, REGIONS } from '../data/games.js';
import { LOCATIONS } from '../data/locations.js';
import { MARKER_MAPS } from '../data/markerMaps.js';
import { SHEET } from '../data/tamriel.js';
import { filterLocations, pickForOverview, searchMinorPlaces } from '../js/logic.js';
import { parseSettings } from '../js/storage.js';

const isOnSheet = (x, y) => x > SHEET.x && x < SHEET.x + SHEET.width && y > SHEET.y && y < SHEET.y + SHEET.height;
const allGames = new Set(GAMES.map(({ id }) => id));
const stepByGame = Object.fromEntries(GAMES.map(({ id, step }) => [id, step]));

test('should give every main place a unique id, a known region and a spot on the sheet', () => {
  assert.equal(new Set(LOCATIONS.map(({ id }) => id)).size, LOCATIONS.length);
  assert.deepEqual(new Set(LOCATIONS.map(({ region }) => REGIONS[region].game)), allGames);
  for (const { id, region, x, y } of LOCATIONS) {
    assert.ok(REGIONS[region], id);
    assert.ok(isOnSheet(x, y), `${id} at ${x},${y}`);
  }
});

test('should describe each marker file correctly and keep its places on the sheet', async () => {
  for (const { file, region, count, x0, x1, y0, y1 } of MARKER_MAPS) {
    const rows = JSON.parse(await readFile(new URL(`../data/markers/${file}.json`, import.meta.url)));
    assert.ok(REGIONS[region], file);
    assert.equal(rows.length, count, file);
    assert.equal(new Set(rows.map(([name]) => name)).size, count, `${file} has a repeated name`);
    for (const [name, x, y] of rows) assert.ok(isOnSheet(x, y) && x >= x0 && x <= x1 && y >= y0 && y <= y1, name);
  }
});

test('should hide games set later than the chosen time', () => {
  const places = filterLocations(LOCATIONS, REGIONS, { games: allGames, maxStep: stepByGame.oblivion, query: '', stepByGame });
  assert.deepEqual(new Set(places.map(({ region }) => REGIONS[region].game)), new Set(GAMES.filter(({ id }) => id !== 'skyrim').map(({ id }) => id)));
});

test('should find small places by name, those starting with the text first', () => {
  const game = GAMES.at(-1);
  const places = ['Old Fort', 'Fort Amol', 'Mine'].map((name) => ({ name, game, searchText: name.toLowerCase() }));
  assert.deepEqual(searchMinorPlaces(places, { games: allGames, maxStep: game.step, query: 'fort' }).map(({ name }) => name), ['Fort Amol', 'Old Fort']);
});

test('should keep only major places from far away, unless few games are on or a search is running', () => {
  const gameOf = ({ region }) => REGIONS[region].game;
  const base = { isFar: true, isSearch: false, selectedId: null, highlightedGame: null, gameOf };
  const far = pickForOverview(LOCATIONS, base);
  assert.ok(far.every(({ isMajor }) => isMajor));
  assert.deepEqual(new Set(far.map(gameOf)), allGames, 'every game keeps at least one place');
  assert.equal(pickForOverview(LOCATIONS, { ...base, isFar: false }).length, LOCATIONS.length);
  assert.equal(pickForOverview(LOCATIONS, { ...base, isSearch: true }).length, LOCATIONS.length);
  assert.equal(pickForOverview(LOCATIONS, { ...base, selectedId: 'skyrim-helgen' }).length, far.length + 1);
  const skyrim = LOCATIONS.filter((place) => gameOf(place) === 'skyrim');
  assert.equal(pickForOverview(skyrim, base).length, skyrim.length);
  assert.equal(pickForOverview(LOCATIONS, { ...base, highlightedGame: 'skyrim' }).filter((place) => gameOf(place) === 'skyrim').length, skyrim.length);
});

test('should ignore damaged saved settings', () => {
  const limits = { gameIds: [...allGames], firstStep: 1, lastStep: 8, sheet: SHEET };
  assert.deepEqual(parseSettings({ hidden: 'x', maxStep: 9, view: { x: 0, y: 0, k: 1 } }, limits), { games: allGames, maxStep: 8, view: null });
});
