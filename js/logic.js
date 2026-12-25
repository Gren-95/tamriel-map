// Pure functions: no DOM and no D3, so they can be tested in Node.

export const MIN_MINOR_QUERY = 2; // One letter would match nearly everything.

export function filterLocations(locations, regions, { games, maxStep, query, stepByGame }) {
  const needle = query.trim().toLowerCase();
  return locations.filter((place) => {
    const region = regions[place.region];
    if (!games.has(region.game) || stepByGame[region.game] > maxStep) return false;
    if (!needle) return true;
    return [place.name, place.area, region.name].some((text) => text.toLowerCase().includes(needle));
  });
}

// Minor places whose name contains the query, names that start with it first.
export function searchMinorPlaces(places, { games, maxStep, query }) {
  const needle = query.trim().toLowerCase();
  if (needle.length < MIN_MINOR_QUERY) return [];
  return places
    .filter(({ game, searchText }) => games.has(game.id) && game.step <= maxStep && searchText.includes(needle))
    .sort((a, b) => b.searchText.startsWith(needle) - a.searchText.startsWith(needle) || a.name.localeCompare(b.name));
}

const CROWDED_GAMES = 3;

// From far away, with many games on, only the major places are kept, plus the chosen place and the highlighted game.
export function pickForOverview(places, { isFar, isSearch, selectedId, highlightedGame, gameOf }) {
  if (!isFar || isSearch || new Set(places.map(gameOf)).size < CROWDED_GAMES) return places;
  return places.filter((place) => place.isMajor || place.id === selectedId || gameOf(place) === highlightedGame);
}

// Greedy screen-space grouping. Points are { x, y, place }; order decides which point anchors a group.
export function clusterPoints(points, radius) {
  const clusters = [];
  for (const point of points) {
    const near = clusters.find((c) => Math.hypot(c.x - point.x, c.y - point.y) < radius);
    if (near) near.points.push(point);
    else clusters.push({ x: point.x, y: point.y, points: [point] });
  }
  for (const cluster of clusters) {
    cluster.x = mean(cluster.points.map((p) => p.x));
    cluster.y = mean(cluster.points.map((p) => p.y));
  }
  return clusters;
}

// Nudges apart markers closer than `gap` so none hides another. Fixed markers stay put.
export function spreadApart(markers, gap, passes = 12) {
  const moved = markers.map((marker) => ({ ...marker }));
  for (let pass = 0; pass < passes; pass += 1) {
    for (let i = 0; i < moved.length; i += 1) {
      for (let j = i + 1; j < moved.length; j += 1) pushPair(moved[i], moved[j], gap);
    }
  }
  return moved;
}

function pushPair(a, b, gap) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  if (distance >= gap || (a.isFixed && b.isFixed)) return;
  const [dx, dy] = distance ? [(b.x - a.x) / distance, (b.y - a.y) / distance] : [1, 0];
  const push = gap - distance;
  const shareA = a.isFixed ? 0 : (b.isFixed ? 1 : 0.5);
  a.x -= dx * push * shareA;
  a.y -= dy * push * shareA;
  b.x += dx * push * (1 - shareA);
  b.y += dy * push * (1 - shareA);
}

// Keeps the first label wherever two would overlap, and drops any that touch an obstacle.
// Boxes are { x, y, width, height }.
export function pickVisibleLabels(boxes, obstacles = []) {
  const kept = [...obstacles];
  return boxes.map((box) => {
    const isBlocked = kept.some((other) => overlaps(box, other));
    if (!isBlocked) kept.push(box);
    return !isBlocked;
  });
}

// Drops points closer than `gap` to an earlier one, using a grid so large sets stay fast.
export function thinOut(points, gap) {
  const grid = new Map();
  return points.filter((point) => {
    const column = Math.floor(point.x / gap);
    const row = Math.floor(point.y / gap);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const near = grid.get(`${column + dx},${row + dy}`);
        if (near?.some((other) => Math.hypot(other.x - point.x, other.y - point.y) < gap)) return false;
      }
    }
    const cell = `${column},${row}`;
    grid.set(cell, [...(grid.get(cell) ?? []), point]);
    return true;
  });
}

export function isInsideAny({ x, y }, boxes) {
  return boxes.some((box) => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height);
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
