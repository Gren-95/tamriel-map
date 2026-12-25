import { SHEET } from '../data/tamriel.js';
import { createBaseMap } from './baseMap.js';
import { clusterPoints, pickForOverview, pickVisibleLabels, spreadApart } from './logic.js';
import { createMinorMarkers } from './minorMarkers.js';
import { sealMarkup } from './seal.js';

const { d3 } = window;

const CLUSTER_RADIUS = 38;
const BADGE_GAP = 30;
const MAX_ZOOM = 60;
const SELECT_ZOOM = 3.2;
const FLY_MS = 900;

const MIN_TERRITORY_SIZE = 30; // Keeps single-place areas from zooming in to the limit.
const VIEW_SAVE_MS = 400;
const HOME_MARGIN = 12;
const SETTLE_MS = 160;
const OVERVIEW_ZOOM = 1.5; // Up to this many times the whole-map zoom, only major places show.
const STAMP_MS = 900;
const STAMP_WAVE_MS = 550;

export async function createMap({ svgNode, canvasNode, locations, regions, gamesById, getPadding, onSelect, onOpenGroup, minorMaps, onSelectMinor, onViewChange, visited }) {
  const positions = new Map(locations.map((place) => [place.id, [place.x, place.y]]));

  const svg = d3.select(svgNode);
  const minorLayer = svg.append('g');
  const markerLayer = svg.append('g');

  const baseMap = await createBaseMap({ canvas: canvasNode });

  let visible = locations;
  let selectedId = null;
  let highlightedGame = null;
  let isSearch = false;
  let transform = d3.zoomIdentity;
  let frame = 0;
  let viewTimer = 0;
  let settleTimer = 0;
  let stampUntil = 0; // Badges added before this time get stamped on; those from zooming do not.

  const minorMarkers = createMinorMarkers({
    layer: minorLayer, maps: minorMaps, regions, gamesById, maxZoom: MAX_ZOOM, visited,
    onSelect: onSelectMinor, onLoad: () => draw(),
  });

  const zoom = d3.zoom().scaleExtent([0.2, MAX_ZOOM]).on('zoom', (event) => {
    transform = event.transform;
    if (!frame) frame = requestAnimationFrame(draw);
    svgNode.classList.add('is-moving');
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => svgNode.classList.remove('is-moving'), SETTLE_MS);
    const view = currentView();
    clearTimeout(viewTimer);
    viewTimer = setTimeout(() => onViewChange(view), VIEW_SAVE_MS);
  });
  svg.call(zoom).on('dblclick.zoom', null);

  function draw() {
    frame = 0;
    baseMap.moveTo(transform);
    const occupied = drawMarkers();
    const size = { width: svgNode.clientWidth, height: svgNode.clientHeight };
    minorMarkers.draw(transform, size, occupied, pickVisibleLabels);
    fadeOthers();
  }

  function fadeOthers() {
    const isFaded = (game) => Boolean(highlightedGame) && game.id !== highlightedGame;
    markerLayer.selectAll('.marker').classed('is-faded', ({ game }) => isFaded(game));
    minorLayer.selectAll('.minor').classed('is-faded', ({ place }) => isFaded(place.game));
  }

  function isOnScreen([x, y], margin = 60) {
    return x > -margin && y > -margin && x < svgNode.clientWidth + margin && y < svgNode.clientHeight + margin;
  }

  function drawMarkers() {
    const shownPlaces = pickForOverview(visible, {
      isFar: transform.k < homeZoom() * OVERVIEW_ZOOM, isSearch, selectedId, highlightedGame, gameOf: (place) => regions[place.region].game,
    });
    const points = shownPlaces.map((place) => {
      const [x, y] = transform.apply(positions.get(place.id));
      return { x, y, place };
    });
    const selected = points.filter((point) => point.place.id === selectedId);
    const others = points.filter((point) => point.place.id !== selectedId);
    // Grouping within each game keeps neighbouring games from sharing a badge.
    const grouped = d3.groups(others, (point) => regions[point.place.region].game)
      .flatMap(([, points]) => clusterPoints(points, CLUSTER_RADIUS))
      .concat(selected.map((point) => ({ x: point.x, y: point.y, points: [point], isFixed: true })))
      .filter((cluster) => isOnScreen([cluster.x, cluster.y]));
    const clusters = spreadApart(grouped, BADGE_GAP)
      .map(describeCluster);

    const badges = clusters.map(badgeBox);
    const priority = [...clusters].sort((a, b) => b.isSelected - a.isSelected || b.points.length - a.points.length);
    const labels = priority.map((c) => labelBox(c.x, c.y + 20, c.label, 7));
    const shown = pickVisibleLabels(labels, badges);
    priority.forEach((cluster, index) => { cluster.hasLabel = shown[index]; });

    markerLayer.selectAll('.marker').data(clusters, (cluster) => cluster.key)
      .join((enter) => {
        const marker = enter.append('g').attr('class', 'marker').attr('tabindex', 0).attr('role', 'button')
          .on('click', (_event, cluster) => activate(cluster))
          .on('keydown', (event, cluster) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            activate(cluster);
          });
        if (performance.now() < stampUntil) {
          marker.classed('is-stamped', true)
            .style('--delay', ({ x }) => `${Math.round((x / svgNode.clientWidth) * STAMP_WAVE_MS)}ms`);
        }
        marker.append('circle').attr('class', 'pulse').attr('r', 20);
        marker.append('circle').attr('class', 'pulse is-late').attr('r', 20);
        marker.append('circle').attr('class', 'focus-ring').attr('r', 24);
        marker.append('g').attr('class', 'badges').html(badgeMarkup);
        marker.append('path').attr('class', 'visited-tick').attr('d', 'M3,4L8,10L18,-7');
        marker.append('text').attr('class', 'marker-label').attr('y', 31);
        return marker;
      })
      .attr('transform', (cluster) => `translate(${cluster.x},${cluster.y})`)
      .attr('aria-label', (cluster) => cluster.accessibleLabel)
      .classed('is-selected', (cluster) => cluster.isSelected)
      .classed('is-visited', (cluster) => cluster.places.length === 1 && visited.has(cluster.places[0].id))
      .select('.marker-label').text((cluster) => (cluster.hasLabel ? cluster.label : ''));

    return badges.concat(labels.filter((_label, index) => shown[index]));
  }

  function describeCluster(cluster) {
    const places = cluster.points.map((point) => point.place);
    const isSingle = places.length === 1;
    const game = gamesById.get(regions[places[0].region].game);
    const regionNames = [...new Set(places.map((place) => regions[place.region].name))];
    return {
      ...cluster,
      places,
      game,
      isSelected: isSingle && places[0].id === selectedId,
      key: places.map((place) => place.id).join('|'),
      label: places[0].name, // Groups go by their first place in data/locations.js, where big towns come first.
      accessibleLabel: isSingle ? `${places[0].name}, ${game.name}` : `${places.length} places in ${regionNames.join(', ')}, ${game.name}. Zoom in`,
    };
  }

  function badgeMarkup({ game, places }) {
    const isApproximate = places.length === 1 && places[0].isApproximate;
    return sealMarkup(game, { isApproximate }) + countMarkup(places.length);
  }

  function activate(cluster) {
    if (cluster.places.length === 1) {
      onSelect(cluster.places[0].id);
      return;
    }
    const target = boundsOf(cluster.places);
    const canSeparate = Math.max(target.width, target.height) * MAX_ZOOM > CLUSTER_RADIUS * 2;
    if (canSeparate && transform.k < MAX_ZOOM * 0.95) flyToBounds(target);
    else onOpenGroup(cluster.places);
  }

  function boundsOf(places) {
    const points = places.map((place) => positions.get(place.id));
    const [x0, x1] = d3.extent(points, (p) => p[0]);
    const [y0, y1] = d3.extent(points, (p) => p[1]);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 };
  }

  function zoomToFit({ width, height }, margin) {
    const pad = getPadding();
    const roomX = Math.max(80, svgNode.clientWidth - pad.left - pad.right - margin * 2);
    const roomY = Math.max(80, svgNode.clientHeight - pad.top - pad.bottom - margin * 2);
    return Math.min(MAX_ZOOM, roomX / Math.max(width, 0.01), roomY / Math.max(height, 0.01));
  }

  const homeZoom = () => zoomToFit(SHEET, HOME_MARGIN);

  function flyToBounds(bounds, { margin = 60, animate = true } = {}) {
    flyTo(bounds.x, bounds.y, zoomToFit(bounds, margin), animate);
  }

  // The middle of the area not covered by the panel or a card.
  function openMiddle() {
    const pad = getPadding();
    return [
      pad.left + (svgNode.clientWidth - pad.left - pad.right) / 2,
      pad.top + (svgNode.clientHeight - pad.top - pad.bottom) / 2,
    ];
  }

  // Stored as a map position, so it also fits a window of another size.
  function currentView() {
    const [x, y] = transform.invert(openMiddle());
    return { x, y, k: transform.k };
  }

  function flyTo(x, y, k, animate = true) {
    const [middleX, middleY] = openMiddle();
    const next = d3.zoomIdentity.translate(middleX, middleY).scale(k).translate(-x, -y);
    (animate ? svg.transition().duration(FLY_MS) : svg.interrupt()).call(zoom.transform, next);
  }

  new ResizeObserver(draw).observe(svgNode);

  return {
    // Redraws for a new filter result.
    setVisible(places, minorFilter) {
      visible = places;
      isSearch = Boolean(minorFilter.query.trim());
      stampUntil = performance.now() + STAMP_MS;
      minorMarkers.setFilter(minorFilter);
      draw();
    },
    select(id, { animate = true } = {}) {
      selectedId = id;
      if (id) {
        const [x, y] = positions.get(id);
        const { region } = locations.find((place) => place.id === id);
        const neighbours = locations.filter((place) => regions[place.region].game === regions[region].game); // Only these share seals.
        const nearest = d3.min(neighbours, (place) => {
          const [px, py] = positions.get(place.id);
          return Math.hypot(px - x, py - y) || Infinity;
        });
        const separatingZoom = (CLUSTER_RADIUS * 1.6) / nearest;
        flyTo(x, y, Math.max(transform.k, Math.min(MAX_ZOOM, Math.max(SELECT_ZOOM, separatingZoom))), animate);
      }
      draw();
    },
    selectMinor(id) {
      minorMarkers.select(id);
      draw();
    },
    showMinor({ id, file, x, y }) {
      minorMarkers.select(id);
      flyTo(x, y, Math.min(MAX_ZOOM, Math.max(transform.k, minorMarkers.zoomFor(file))));
    },
    // Flies to the area one in-game map covers, main and minor places included.
    showTerritory(territory) {
      const isInTerritory = (region) => (regions[region].territory ?? region) === territory;
      const points = locations.filter((place) => isInTerritory(place.region)).map((place) => positions.get(place.id));
      for (const map of minorMaps.filter((entry) => isInTerritory(entry.region))) {
        points.push([map.x0, map.y0], [map.x1, map.y1]);
      }
      const [x0, x1] = d3.extent(points, (point) => point[0]);
      const [y0, y1] = d3.extent(points, (point) => point[1]);
      flyToBounds({
        x: (x0 + x1) / 2, y: (y0 + y1) / 2,
        width: Math.max(x1 - x0, MIN_TERRITORY_SIZE), height: Math.max(y1 - y0, MIN_TERRITORY_SIZE),
      }, { margin: 40 });
    },
    // Fades every game but this one; null brings them all back.
    highlight(game) {
      if (game === highlightedGame) return;
      highlightedGame = game;
      draw();
    },
    showHome({ animate = true } = {}) {
      flyToBounds({
        x: SHEET.x + SHEET.width / 2, y: SHEET.y + SHEET.height / 2, width: SHEET.width, height: SHEET.height,
      }, { margin: HOME_MARGIN, animate });
    },
    setView({ x, y, k }) {
      flyTo(x, y, Math.min(k, MAX_ZOOM), false);
    },
    zoomBy(factor) {
      svg.transition().duration(250).call(zoom.scaleBy, factor);
    },
  };
}

function badgeBox({ x, y }) {
  return { x: x - 15, y: y - 16, width: 30, height: 32 };
}

function countMarkup(count) {
  if (count === 1) return '';
  return `<g transform="translate(13,-13)"><circle r="10" class="count-disc"/><text class="count" y="1">${count}</text></g>`;
}

function labelBox(x, y, text, characterWidth) {
  const width = text.length * characterWidth + 8;
  return { x: x - width / 2, y, width, height: 16 };
}
