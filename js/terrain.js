// Places the engraved mountains, trees and dunes, and draws them. Everything is in map units.
import { DUNES, RANGES, VOLCANO, WOODS } from '../data/tamriel.js';
import { createRandom } from './geometry.js';

const INK = '#33251a';
const SHADE = '#33251a4d';
const LIT = '#efe2bfb3';
const MOUNTAIN_SIZE = 11;
const TREE_SIZE = 5;

function alongLine(points, share) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = share * lengths.reduce((sum, length) => sum + length, 0);
  let index = 0;
  while (index < lengths.length - 1 && left > lengths[index]) {
    left -= lengths[index];
    index += 1;
  }
  const [[x0, y0], [x1, y1]] = [points[index], points[index + 1]];
  const part = left / lengths[index];
  return [x0 + (x1 - x0) * part, y0 + (y1 - y0) * part];
}

function placeMountains() {
  return RANGES.flatMap(([points, spread, count, size], range) => {
    const random = createRandom(`range${range}`);
    return Array.from({ length: count }, (_, i) => {
      const [x, y] = alongLine(points, (i + 0.5) / count);
      const scale = size * MOUNTAIN_SIZE * (0.75 + random() * 0.5);
      return { kind: 'mountain', x: x + (random() - 0.5) * spread, y: y + (random() - 0.5) * spread * 1.6, scale, lean: (random() - 0.5) * 0.35 };
    });
  });
}

// `isLand` keeps trees and dunes out of the sea and the lakes.
function placeScattered(list, isLand, name) {
  return list.flatMap(([cx, cy, halfWidth, halfHeight, count, kind = 'dune'], group) => {
    const random = createRandom(`${name}${group}`);
    const placed = [];
    for (let attempt = 0; placed.length < count && attempt < count * 8; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random());
      const [x, y] = [cx + Math.cos(angle) * reach * halfWidth, cy + Math.sin(angle) * reach * halfHeight];
      const isFree = placed.every((other) => Math.hypot(other.x - x, (other.y - y) * 1.6) > TREE_SIZE);
      if (isFree && isLand(x, y) && isLand(x, y - TREE_SIZE)) placed.push({ kind, x, y, scale: TREE_SIZE * (0.8 + random() * 0.45), lean: random() - 0.5 });
    }
    return placed;
  });
}

export function placeTerrain(isLand) {
  const mountains = placeMountains();
  const isClear = ({ x, y }) => mountains.every((peak) => Math.abs(peak.x - x) > peak.scale * 0.8 || y < peak.y - peak.scale || y > peak.y + 3);
  const scattered = [...placeScattered(WOODS, isLand, 'wood'), ...placeScattered(DUNES, isLand, 'dune')].filter(isClear);
  const [x, y, size] = VOLCANO;
  const volcano = { kind: 'volcano', x, y, scale: size * MOUNTAIN_SIZE, lean: 0 };
  return [...mountains, ...scattered, volcano].sort((a, b) => a.y - b.y); // Nearer things overlap those behind.
}

// Each glyph is drawn in a unit square standing on its middle: x from -1 to 1, y from -1 (top) to 0.
const GLYPHS = {
  mountain(context, lean) {
    const top = lean * 0.6;
    const left = new Path2D(`M${top},-1.25L${top - 0.3},-0.72L${top - 0.48},-0.66L-0.95,0L${top + 0.05},-0.02Z`);
    const right = new Path2D(`M${top},-1.25L${top + 0.26},-0.78L${top + 0.5},-0.6L0.95,0L${top + 0.05},-0.02L${top - 0.06},-0.4L${top + 0.08},-0.75Z`);
    fillGlyph(context, left, right);
    strokeGlyph(context, `M-0.95,0L${top - 0.48},-0.66L${top - 0.3},-0.72L${top},-1.25L${top + 0.26},-0.78L${top + 0.5},-0.6L0.95,0`, 0.085);
    strokeGlyph(context, `M${top},-1.25L${top + 0.08},-0.75L${top - 0.06},-0.4L${top + 0.02},-0.14M${top + 0.2},-0.7L${top + 0.22},-0.3M${top + 0.4},-0.52L${top + 0.46},-0.2M${top + 0.6},-0.34L${top + 0.68},-0.1`, 0.05);
  },
  volcano(context) {
    fillGlyph(context, new Path2D('M-0.26,-0.92L-0.5,-0.55L-1.1,0L0.05,0L0,-0.86Z'), new Path2D('M0,-0.86L0.26,-0.93L0.55,-0.52L1.1,0L0.05,0Z'));
    context.fillStyle = '#8c2a1c';
    context.fill(new Path2D('M-0.26,-0.92L-0.1,-0.86L0.02,-0.9L0.14,-0.85L0.26,-0.93L0.12,-0.74L0.09,-0.42L0.0,-0.7L-0.09,-0.3L-0.13,-0.72Z'));
    strokeGlyph(context, 'M-1.1,0L-0.5,-0.55L-0.26,-0.92L-0.1,-0.86L0.02,-0.9L0.14,-0.85L0.26,-0.93L0.55,-0.52L1.1,0', 0.04);
    strokeGlyph(context, 'M0.32,-0.7L0.4,-0.3M0.5,-0.46L0.64,-0.14M0.22,-0.55L0.24,-0.2M0.76,-0.24L0.86,-0.06', 0.022);
    strokeGlyph(context, 'M-0.05,-1.02C-0.2,-1.16 0.12,-1.2 0,-1.34C-0.12,-1.46 0.2,-1.5 0.12,-1.62M0.12,-1.04C0.02,-1.14 0.26,-1.2 0.2,-1.3', 0.03);
  },
  pine(context) {
    context.fillStyle = '#5f6d4f';
    context.fill(new Path2D('M0,-1.7L0.32,-1.05L0.18,-1.05L0.5,-0.3L-0.5,-0.3L-0.18,-1.05L-0.32,-1.05Z'));
    strokeGlyph(context, 'M0,-1.7L0.32,-1.05L0.18,-1.05L0.5,-0.3L-0.5,-0.3L-0.18,-1.05L-0.32,-1.05ZM0,-0.3L0,0M0.12,-0.9L0.2,-0.45', 0.1);
  },
  oak(context, lean) {
    context.fillStyle = '#6d7a4c';
    context.fill(new Path2D('M-0.55,-0.45C-0.95,-0.6 -0.75,-1.1 -0.42,-1.05C-0.35,-1.45 0.35,-1.45 0.4,-1.05C0.8,-1.1 0.9,-0.6 0.52,-0.45Z'));
    strokeGlyph(context, `M-0.55,-0.45C-0.95,-0.6 -0.75,-1.1 -0.42,-1.05C-0.35,-1.45 0.35,-1.45 0.4,-1.05C0.8,-1.1 0.9,-0.6 0.52,-0.45ZM0,-0.45L${lean * 0.12},0M0.3,-0.9C0.42,-0.85 0.44,-0.7 0.36,-0.62`, 0.1);
  },
  dune(context) {
    strokeGlyph(context, 'M-1.3,0C-0.8,-0.1 -0.5,-0.7 0,-0.7C0.35,-0.7 0.7,-0.2 1.4,0M0,-0.7C-0.1,-0.4 0.1,-0.2 0.5,-0.05', 0.09);
  },
};

function fillGlyph(context, litSide, darkSide) {
  context.fillStyle = LIT;
  context.fill(litSide);
  context.fillStyle = '#cdb98f';
  context.fill(darkSide);
  context.fillStyle = SHADE;
  context.fill(darkSide);
}

function strokeGlyph(context, path, width) {
  context.lineWidth = width;
  context.stroke(new Path2D(path));
}

export function drawTerrain(context, terrain, isVisible) {
  context.strokeStyle = INK;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const { kind, x, y, scale, lean } of terrain) {
    if (!isVisible(x, y, scale * 2)) continue;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    GLYPHS[kind](context, lean);
    context.restore();
  }
}
