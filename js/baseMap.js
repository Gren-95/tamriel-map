// Draws Tamriel as an old engraved map on one canvas.
// While the view moves, the finished picture is only shifted and scaled, which is cheap.
// It is redrawn sharply once the movement pauses or leaves the prepared area.
import { ISLANDS, LAKE_ISLES, LAKES, LINES, PROVINCES, RIVERS, SEAS, SHEET } from '../data/tamriel.js';
import { BORDER_ROUGHNESS, COAST_ROUGHNESS, createRandom, joinLines, ringAround, roughen, roughenRing } from './geometry.js';
import { drawTerrain, placeTerrain } from './terrain.js';

const { d3 } = window;

const MARGIN = 0.3; // Extra area prepared around the window, as a share of its size.
const SETTLE_MS = 140;
const MIN_REDRAW_GAP_MS = 250;
const MAX_SCALE_DRIFT = 2.4;
const MAX_PIXEL_RATIO = 1.5;
const VELLUM_TILE = 900;
const LETTERING_FULL = 1.6; // Zoom levels between which the big names fade out.
const LETTERING_GONE = 4;
const FRAME = 16;
const FRAME_STEP = 25;
const RIPPLES = [30, 24, 18.5, 13.5, 9, 5]; // Engravers' water lines: widths of the bands around the coast.
const COLORS = {
  vellum: '#d8c59a', sea: '#8fa3a0', seaDeep: '#a9b3a4', ripple: '#4a6468', ink: '#33251a', border: '#7a1f1f', river: '#4f6c72', lake: '#8fa3a0',
  lettering: '#33251a', halo: '#e6d7b0',
};
const ROMAN = "'IM Fell English SC', Georgia, serif";
const ITALIC = "'IM Fell English', Georgia, serif";

const toPath = (points, isClosed = true) => new Path2D(`M${points.map((point) => point.map((n) => n.toFixed(2)).join(',')).join('L')}${isClosed ? 'Z' : ''}`);
const smooth = d3.line().curve(d3.curveCatmullRom);

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function buildShapes() {
  const lines = Object.fromEntries(Object.entries(LINES).map(([name, points]) => (
    [name, roughen(points, name.endsWith('Coast') ? COAST_ROUGHNESS : BORDER_ROUGHNESS, createRandom(name))])));
  const mainland = PROVINCES.map(({ id, color, outline }) => ({ id, color, points: joinLines(outline, lines) }));
  const colors = Object.fromEntries([...ISLANDS, ...PROVINCES].filter(({ color }) => color).map((entry) => [entry.id ?? entry.province, entry.color]));
  const islands = ISLANDS.map(({ province, points, circle }, index) => ({
    id: province, color: colors[province],
    points: points ? roughenRing(points, `island${index}`) : ringAround(circle, `island${index}`),
  }));
  const lakes = LAKES.map((points, index) => roughenRing(points, `lake${index}`));
  const lakeIsles = LAKE_ISLES.map((points, index) => roughenRing(points, `isle${index}`));
  const land = [...mainland, ...islands];
  const isInside = (rings, x, y) => rings.some((ring) => d3.polygonContains(ring, [x, y]));
  const coastPoints = Object.entries(lines).filter(([name]) => name.endsWith('Coast')).map(([, points]) => points);
  const coast = new Path2D();
  for (const points of coastPoints) coast.addPath(toPath(points, false));
  for (const { points } of islands) coast.addPath(toPath(points));
  const allLand = new Path2D();
  for (const { points } of land) allLand.addPath(toPath(points));
  return {
    allLand,
    land: land.map(({ points, ...rest }) => ({ ...rest, path: toPath(points) })),
    coast,
    borders: Object.entries(lines).filter(([name]) => !name.endsWith('Coast')).map(([, points]) => toPath(points, false)),
    lakes: lakes.map((points) => toPath(points)),
    lakeIsles: lakeIsles.map((points) => toPath(points)),
    rivers: RIVERS.map((points, index) => new Path2D(smooth(roughen(points, 0.16, createRandom(`river${index}`)).filter((_, i) => i % 3 === 0)))),
    terrain: placeTerrain((x, y) => isInside(land.map((shape) => shape.points), x, y) && !isInside(lakes, x, y)),
  };
}

export async function createBaseMap({ canvas }) {
  const [vellum] = await Promise.all([loadImage('textures/vellum.webp'), document.fonts.load(`20px ${ROMAN}`), document.fonts.load(`italic 20px ${ITALIC}`)]);
  const context = canvas.getContext('2d');
  const vellumPattern = context.createPattern(vellum, 'repeat');
  const shapes = buildShapes();

  let current = d3.zoomIdentity;
  let drawn = null;
  let drawnAt = 0;
  let settleTimer = 0;
  let size = { width: 0, height: 0 };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    size = { width, height, marginX: Math.round(width * MARGIN), marginY: Math.round(height * MARGIN), ratio };
    const fullWidth = width + size.marginX * 2;
    const fullHeight = height + size.marginY * 2;
    canvas.width = Math.round(fullWidth * ratio);
    canvas.height = Math.round(fullHeight * ratio);
    Object.assign(canvas.style, {
      width: `${fullWidth}px`, height: `${fullHeight}px`, left: `${-size.marginX}px`, top: `${-size.marginY}px`,
      transformOrigin: `${size.marginX}px ${size.marginY}px`,
    });
    redraw();
  }

  function moveTo(transform) {
    current = transform;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(redraw, SETTLE_MS);
    if (!drawn) return;
    const scale = current.k / drawn.k;
    const left = current.x - scale * drawn.x;
    const top = current.y - scale * drawn.y;
    canvas.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    if (hasDrifted(scale, left, top) && performance.now() - drawnAt > MIN_REDRAW_GAP_MS) redraw();
  }

  function hasDrifted(scale, left, top) {
    if (scale > MAX_SCALE_DRIFT) return true;
    const { width, height, marginX, marginY } = size;
    return left - marginX * scale > 0 || top - marginY * scale > 0
      || left + (width + marginX) * scale < width || top + (height + marginY) * scale < height;
  }

  function redraw() {
    clearTimeout(settleTimer);
    if (!size.width) return;
    const { k, x, y } = current;
    const { ratio, marginX, marginY } = size;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio * k, 0, 0, ratio * k, ratio * (x + marginX), ratio * (y + marginY));
    context.save();
    context.beginPath();
    context.rect(SHEET.x, SHEET.y, SHEET.width, SHEET.height);
    context.clip();
    drawSea();
    drawLand(k);
    drawTerrain(context, shapes.terrain, isVisible);
    drawLettering(k);
    drawFrame();
    drawVellum();
    context.restore();
    drawn = current;
    drawnAt = performance.now();
    canvas.style.transform = 'none';
  }

  function isVisible(x, y, reach) {
    const screenX = x * current.k + current.x;
    const screenY = y * current.k + current.y;
    const pad = reach * current.k;
    return screenX > -size.marginX - pad && screenX < size.width + size.marginX + pad
      && screenY > -size.marginY - pad && screenY < size.height + size.marginY + pad;
  }

  function drawSea() {
    context.fillStyle = COLORS.seaDeep;
    context.fillRect(SHEET.x, SHEET.y, SHEET.width, SHEET.height);
    context.lineJoin = 'round';
    context.strokeStyle = `${COLORS.sea}60`;
    for (const width of [90, 64, 42]) {
      context.lineWidth = width;
      context.stroke(shapes.coast);
    }
    for (const width of RIPPLES) {
      context.strokeStyle = COLORS.ripple;
      context.globalAlpha = 1 - width / 42;
      context.lineWidth = width;
      context.stroke(shapes.coast);
      context.globalAlpha = 1;
      context.strokeStyle = COLORS.sea;
      context.lineWidth = width - 0.7;
      context.stroke(shapes.coast);
    }
  }

  function drawLand(k) {
    for (const { path, color } of shapes.land) {
      context.fillStyle = COLORS.vellum;
      context.fill(path);
      context.save();
      context.clip(path);
      context.fillStyle = `${color}8c`;
      context.fill(path);
      // A darker wash along the inside of the outline, like hand colouring.
      context.strokeStyle = color;
      for (const width of [22, 12]) {
        context.globalAlpha = 0.5;
        context.lineWidth = width;
        context.stroke(path);
      }
      context.restore();
    }
    context.strokeStyle = COLORS.river;
    context.lineCap = 'round';
    context.lineWidth = Math.max(1.5, 1.1 / k);
    for (const path of shapes.rivers) context.stroke(path);
    context.strokeStyle = COLORS.border;
    context.lineWidth = Math.max(1.1, 1.2 / k);
    context.setLineDash([5, 2.6, 0.8, 2.6]);
    for (const path of shapes.borders) context.stroke(path);
    context.setLineDash([]);
    context.strokeStyle = COLORS.ink;
    context.lineWidth = Math.max(0.7, 1.2 / k);
    context.stroke(shapes.coast);
    // Lakes cover the coast line where they open to the sea; their own outline is only drawn on land.
    context.save();
    for (const path of shapes.lakes) fillPath(path, COLORS.lake);
    context.clip(shapes.allLand);
    for (const path of shapes.lakes) outlineWater(path, k);
    for (const path of shapes.lakeIsles) {
      fillPath(path, COLORS.vellum);
      outlineWater(path, k);
    }
    context.restore();
  }

  function fillPath(path, color) {
    context.fillStyle = color;
    context.fill(path);
  }

  function outlineWater(path, k) {
    context.strokeStyle = COLORS.ink;
    context.lineWidth = Math.max(0.6, 1 / k);
    context.stroke(path);
  }

  function writeText(text, x, y, degrees) {
    context.save();
    context.translate(x, y);
    context.rotate((degrees * Math.PI) / 180);
    context.strokeText(text, 0, 0);
    context.fillText(text, 0, 0);
    context.restore();
  }

  // The big names fade as you zoom in, where they would only be in the way of the places.
  function drawLettering(k) {
    const strength = Math.min(1, Math.max(0, (LETTERING_GONE - k) / (LETTERING_GONE - LETTERING_FULL)));
    if (!strength) return;
    context.globalAlpha = strength;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.fillStyle = COLORS.lettering;
    context.strokeStyle = `${COLORS.halo}b8`;
    context.lineWidth = 4;
    for (const { name, label: [x, y, degrees, fontSize] } of PROVINCES) {
      context.font = `${fontSize}px ${ROMAN}`;
      context.letterSpacing = `${fontSize * 0.14}px`;
      writeText(name, x, y, degrees);
    }
    context.font = `25px ${ROMAN}`;
    context.letterSpacing = '2.5px';
    writeText('Summerset', 458, 929, -4);
    context.fillStyle = '#2f474c';
    context.strokeStyle = `${COLORS.sea}00`;
    for (const [name, x, y, degrees, fontSize] of SEAS) {
      context.font = `italic ${fontSize}px ${ITALIC}`;
      context.letterSpacing = `${fontSize * 0.12}px`;
      writeText(name, x, y, degrees);
    }
    context.letterSpacing = '0px';
    context.globalAlpha = 1;
  }

  // The ruled border of an engraved sheet, with alternating bars.
  function drawFrame() {
    const { x, y, width, height } = SHEET;
    context.lineWidth = FRAME * 2;
    context.strokeStyle = COLORS.vellum;
    context.strokeRect(x, y, width, height);
    context.fillStyle = COLORS.ink;
    const bar = 4;
    const inset = FRAME - bar - 2;
    for (let at = 0; at < width - inset * 2; at += FRAME_STEP * 2) {
      const length = Math.min(FRAME_STEP, width - inset * 2 - at);
      context.fillRect(x + inset + at, y + inset, length, bar);
      context.fillRect(x + inset + at, y + height - inset - bar, length, bar);
    }
    for (let at = 0; at < height - inset * 2; at += FRAME_STEP * 2) {
      const length = Math.min(FRAME_STEP, height - inset * 2 - at);
      context.fillRect(x + inset, y + inset + at, bar, length);
      context.fillRect(x + width - inset - bar, y + inset + at, bar, length);
    }
    context.strokeStyle = COLORS.ink;
    for (const [offset, line] of [[inset, 0.8], [inset + bar, 0.8], [FRAME + 1, 1.4]]) {
      context.lineWidth = line;
      context.strokeRect(x + offset, y + offset, width - offset * 2, height - offset * 2);
    }
  }

  // Two sizes of the same grain fade into each other, so it stays fixed to the map at every zoom level.
  function drawVellum() {
    const { k, x, y } = current;
    const level = Math.log2(k) - Math.floor(Math.log2(k));
    const nearScale = 2 ** level;
    context.fillStyle = vellumPattern;
    for (const [scale, alpha] of [[nearScale, 1 - level], [nearScale / 2, level]]) {
      const tile = VELLUM_TILE * scale;
      vellumPattern.setTransform(new DOMMatrix().translate(-x / k, -y / k).scale(1 / k).translate(x % tile, y % tile).scale(scale));
      context.globalAlpha = alpha;
      context.fillRect(SHEET.x, SHEET.y, SHEET.width, SHEET.height);
    }
    context.globalAlpha = 1;
  }

  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  return { moveTo };
}
