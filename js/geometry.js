// Turns the hand-placed points in data/tamriel.js into detailed shapes. No DOM, so it can be tested in Node.
const SMALLEST_SEGMENT = 2.4;
export const COAST_ROUGHNESS = 0.2;
export const BORDER_ROUGHNESS = 0.11;
const CIRCLE_POINTS = 9;

// Repeatable random numbers (mulberry32), so the map looks the same on every visit.
export function createRandom(seedText) {
  let seed = [...seedText].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Splits every stretch in two and nudges the middle sideways until the pieces are short. The given points stay put.
export function roughen(points, roughness, random) {
  const result = [points[0]];
  const divide = (from, to) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    if (Math.hypot(dx, dy) <= SMALLEST_SEGMENT) {
      result.push(to);
      return;
    }
    const shift = (random() - 0.5) * 2 * roughness;
    const middle = [(from[0] + to[0]) / 2 - dy * shift, (from[1] + to[1]) / 2 + dx * shift];
    divide(from, middle);
    divide(middle, to);
  };
  for (let i = 1; i < points.length; i += 1) divide(points[i - 1], points[i]);
  return result;
}

export function roughenRing(points, seedText) {
  return roughen([...points, points[0]], COAST_ROUGHNESS, createRandom(seedText));
}

export function ringAround([x, y, radius], seedText) {
  const random = createRandom(seedText);
  const points = Array.from({ length: CIRCLE_POINTS }, (_, index) => {
    const angle = (index / CIRCLE_POINTS) * Math.PI * 2;
    const reach = radius * (0.75 + random() * 0.5);
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  });
  return roughenRing(points, seedText);
}

// Joins shared lines into one closed ring; "-name" walks that line backwards.
export function joinLines(names, lines) {
  return names.flatMap((name) => {
    const isBackwards = name.startsWith('-');
    const line = lines[isBackwards ? name.slice(1) : name];
    const points = isBackwards ? [...line].reverse() : line;
    return points.slice(0, -1);
  });
}
