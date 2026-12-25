// Turns the positions in scripts/sources/ into data/markers/*.json, data/markerMaps.js and data/positions.js.
import { readFile, writeFile } from 'node:fs/promises';
import { LOCATIONS } from '../data/locations.js';
import { ISLANDS, LINES, PROVINCES } from '../data/tamriel.js';
import { createRandom, joinLines } from '../js/geometry.js';
import { BLOODMOON_TOWNS, MORROWIND_TOWNS, PLACED, SKYRIM_ANCHORS, SKYRIM_ENTRANCES, STRAIGHT_FITS } from './fitting.js';

const ROOT = new URL('../', import.meta.url);
const FILES = [
  { file: 'skyrim', region: 'skyrim' }, { file: 'dawnguard', region: 'dawnguard' }, { file: 'dragonborn', region: 'solstheimNew' },
  { file: 'morrowind', region: 'vvardenfell' }, { file: 'bloodmoon', region: 'solstheimOld' },
];
const round = (value) => Math.round(value * 100) / 100;
const sources = Object.fromEntries(await Promise.all(FILES.map(async ({ file }) => (
  [file, JSON.parse(await readFile(new URL(`scripts/sources/${file}.json`, ROOT)))]))));

function fitLine(pairs) {
  const mean = (index) => pairs.reduce((sum, pair) => sum + pair[index], 0) / pairs.length;
  const [from, to] = [mean(0), mean(1)];
  const slope = pairs.reduce((sum, [a, b]) => sum + (a - from) * (b - to), 0) / pairs.reduce((sum, [a]) => sum + (a - from) ** 2, 0);
  return (value) => to + (value - from) * slope;
}

// A straight fit through all anchors, plus the leftover error of the anchors nearby, so every anchor is met exactly.
function createSkyrimFit() {
  const gamePositions = new Map([...sources.dawnguard, ...sources.skyrim].map(([name, x, y]) => [name, [x, y]]));
  const anchors = Object.entries(SKYRIM_ANCHORS).map(([name, target]) => {
    if (!gamePositions.has(name)) throw new Error(`No game position for anchor ${name}`);
    return { from: gamePositions.get(name), target };
  });
  const fits = [0, 1].map((axis) => fitLine(anchors.map(({ from, target }) => [from[axis], target[axis]])));
  return (x, y) => {
    const straight = [fits[0](x), fits[1](y)];
    let total = 0;
    const shift = [0, 0];
    for (const { from, target } of anchors) {
      const weight = 1 / (Math.hypot(from[0] - x, from[1] - y) + 1) ** 2;
      total += weight;
      for (const axis of [0, 1]) shift[axis] += weight * (target[axis] - fits[axis](from[axis]));
    }
    return straight.map((value, axis) => value + shift[axis] / total);
  };
}

const straightFit = ({ x0, scaleX, y0, scaleY }) => (x, y) => [x0 + x * scaleX, y0 + y * scaleY];
const skyrimFit = createSkyrimFit();
const fits = { skyrim: skyrimFit, dawnguard: skyrimFit };
for (const [file, fit] of Object.entries(STRAIGHT_FITS)) fits[file] = straightFit(fit);

const mainNames = new Map(FILES.map(({ file, region }) => [file, new Set(LOCATIONS.filter((place) => (
  place.region === region || (file === 'skyrim' && place.region === 'dawnguard'))).map((place) => place.name.toLowerCase()))]));

// Places that slip over a border, or a little way off a beach, are moved to the nearest point just inside.
const BEACH = 5;
const INSET = 1.2;
const WATER_NAMES = /wreck|ship|jetty|shoal|trench|katariah|lighthouse/i;
const provinceRing = (id) => joinLines(PROVINCES.find((province) => province.id === id).outline, LINES);
const islandRing = (name) => ISLANDS.find((island) => island.name === name).points;
const homes = {
  skyrim: provinceRing('skyrim'), dawnguard: provinceRing('skyrim'),
  morrowind: islandRing('Vvardenfell'), bloodmoon: islandRing('Solstheim'), dragonborn: islandRing('Solstheim'),
};
const otherProvinces = PROVINCES.filter(({ id }) => id !== 'skyrim').map(({ id }) => provinceRing(id));

function settle(file, name, point) {
  const ring = homes[file];
  if (isInRing(point, ring) || WATER_NAMES.test(name)) return point;
  const [edge, distance] = nearestOnRing(point, ring);
  if (distance > BEACH && !otherProvinces.some((other) => isInRing(point, other))) return point;
  const middle = [0, 1].map((axis) => ring.reduce((sum, corner) => sum + corner[axis], 0) / ring.length);
  const reach = Math.hypot(middle[0] - edge[0], middle[1] - edge[1]);
  return edge.map((value, axis) => value + ((middle[axis] - value) / reach) * INSET);
}

function nearestOnRing([x, y], ring) {
  let best = [null, Infinity];
  ring.forEach(([ax, ay], index) => {
    const [bx, by] = ring[(index + 1) % ring.length];
    const share = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    const point = [ax + (bx - ax) * share, ay + (by - ay) * share];
    const distance = Math.hypot(point[0] - x, point[1] - y);
    if (distance < best[1]) best = [point, distance];
  });
  return best;
}

const positions = { ...PLACED };
const setMain = (region, name, [x, y]) => {
  const place = LOCATIONS.find((entry) => entry.region === region && entry.name === name);
  if (place) positions[place.id] = [round(x), round(y)];
};
for (const [name, cell] of Object.entries(MORROWIND_TOWNS)) setMain('vvardenfell', name, settle('morrowind', name, fits.morrowind(...cell)));
for (const [name, spot] of Object.entries(SKYRIM_ENTRANCES)) {
  for (const region of ['skyrim', 'dawnguard']) setMain(region, name, skyrimFit(...spot));
}
for (const [name, cell] of Object.entries(BLOODMOON_TOWNS)) setMain('solstheimOld', name, fits.bloodmoon(...cell));

const maps = [];
for (const { file, region } of FILES) {
  const random = createRandom(file);
  const spread = STRAIGHT_FITS[file]?.spread ?? 0;
  const rows = [];
  for (const [name, gameX, gameY, article] of sources[file]) {
    const [x, y] = settle(file, name, fits[file](gameX, gameY));
    setMain(region, name, [x, y]);
    if (file === 'skyrim') setMain('dawnguard', name, [x, y]);
    if (mainNames.get(file).has(name.toLowerCase())) continue;
    const position = settle(file, name, [x + (random() * 2 - 1) * spread, y + (random() * 2 - 1) * spread]).map(round);
    rows.push([name, ...position, article === name ? 0 : article]);
  }
  const [xs, ys] = [rows.map((row) => row[1]), rows.map((row) => row[2])];
  maps.push({ file, region, count: rows.length, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
  await writeFile(new URL(`data/markers/${file}.json`, ROOT), `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`);
  report(file, rows);
}

const toLines = (entries) => entries.map(([key, value]) => `  '${key}': [${value.join(', ')}],`).join('\n');
await writeFile(new URL('data/positions.js', ROOT), `// Made by scripts/buildMarkers.js: map positions of the main places.\nexport const POSITIONS = {\n${toLines(Object.entries(positions))}\n};\n`);
await writeFile(new URL('data/markerMaps.js', ROOT), `// Made by scripts/buildMarkers.js: the small places of each game map, fetched only when zoomed in.
// Rows in data/markers/ are [name, x, y, UESP article]: 0 means the article has the same name, null means none.
export const MARKER_MAPS = [\n${maps.map(({ file, region, ...numbers }) => (
  `  { file: '${file}', region: '${region}', ${Object.entries(numbers).map(([key, value]) => `${key}: ${value}`).join(', ')} },`)).join('\n')}\n];\n`);
report('main', LOCATIONS.map(({ id, name }) => [name, ...(positions[id] ?? [NaN, NaN]), 0]));

function isInRing([x, y], ring) {
  let isInside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) isInside = !isInside;
  }
  return isInside;
}

// Lists where places ended up, so a bad fit is easy to spot.
function report(label, rows) {
  const rings = [...PROVINCES.map(({ id, outline }) => [id, joinLines(outline, LINES)]),
    ...ISLANDS.filter(({ points }) => points).map(({ name, province, points }) => [name ?? province, points])];
  const found = {};
  for (const [name, x, y] of rows) {
    const [where] = rings.find(([, ring]) => isInRing([x, y], ring)) ?? ['sea'];
    (found[where] ??= []).push(name);
  }
  console.log(label, rows.length, Object.entries(found).map(([where, names]) => `${where} ${names.length}${names.length < 45 ? ` (${names.join(', ')})` : ''}`).join(' | '));
}
