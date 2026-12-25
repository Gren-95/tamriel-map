import { isInsideAny, thinOut } from './logic.js';
import { fetchMinorPlaces } from './minorData.js';

// Minor places appear once their game map fills enough of the window, and go as soon as it no longer does.
const MIN_MAP_PIXELS = 700;
const MIN_WINDOW_SHARE = 0.7; // On small screens a share of the window counts instead.
const DOT_GAP = 17;
const LABEL_CHARACTER_WIDTH = 6.3;
const PRUNE_UNTIL_SHARE = 0.8; // Close to the zoom limit every place is shown, however crowded.
const KEEP_RATIO = 0.9; // Slightly easier to stay visible than to appear, so nothing flickers at the limit.

export function createMinorMarkers({ layer, maps, regions, gamesById, maxZoom, visited, onSelect, onLoad }) {
  const entries = maps.map((map) => ({ ...map, game: gamesById.get(regions[map.region].game), isShown: false, places: null, request: null }));
  let filter = { games: new Set(), query: '' };
  let selectedId = null;

  function isWanted(entry, transform, size) {
    if (!filter.games.has(entry.game.id)) return false;
    const extent = Math.max(entry.x1 - entry.x0, entry.y1 - entry.y0) * transform.k;
    const needed = Math.min(MIN_MAP_PIXELS, Math.min(size.width, size.height) * MIN_WINDOW_SHARE) * (entry.isShown ? KEEP_RATIO : 1);
    const isInView = transform.applyX(entry.x1) > 0 && transform.applyX(entry.x0) < size.width
      && transform.applyY(entry.y1) > 0 && transform.applyY(entry.y0) < size.height;
    return extent >= needed && isInView;
  }

  function load(entry) {
    if (entry.request) return;
    entry.request = fetchMinorPlaces(entry, entry.game)
      .then((places) => {
        entry.places = places;
        if (entry.isShown) onLoad();
      })
      .catch((error) => {
        entry.request = null; // Allows another try the next time this area is opened.
        throw error;
      });
  }

  function visiblePoints(transform, size) {
    const needle = filter.query.trim().toLowerCase();
    const points = [];
    for (const entry of entries) {
      entry.isShown = isWanted(entry, transform, size);
      if (!entry.isShown) {
        entry.places = null;
        entry.request = null;
      } else if (!entry.places) load(entry);
      for (const place of entry.places ?? []) {
        const [x, y] = transform.apply([place.x, place.y]);
        const isOnScreen = x > 0 && y > 0 && x < size.width && y < size.height;
        if (isOnScreen && (!needle || place.searchText.includes(needle))) points.push({ x, y, place });
      }
    }
    return points;
  }

  // Draws around the areas already taken by the main badges and returns the space used.
  function draw(transform, size, occupied, pickLabels) {
    let points = visiblePoints(transform, size);
    if (transform.k < maxZoom * PRUNE_UNTIL_SHARE) {
      points.sort((a, b) => (b.place.id === selectedId) - (a.place.id === selectedId));
      points = thinOut(points.filter((point) => point.place.id === selectedId || !isInsideAny(point, occupied)), DOT_GAP);
    }
    const dots = points.map(({ x, y }) => ({ x: x - 6, y: y - 6, width: 12, height: 12 }));
    const labels = points.map(({ x, y, place }) => {
      const width = place.name.length * LABEL_CHARACTER_WIDTH + 6;
      return { x: x - width / 2, y: y + 8, width, height: 14 };
    });
    const shown = pickLabels(labels, [...occupied, ...dots]);

    layer.selectAll('.minor').data(points, (point) => point.place.id)
      .join((enter) => {
        const dot = enter.append('g').attr('class', 'minor').attr('tabindex', 0).attr('role', 'button')
          .attr('aria-label', ({ place }) => `${place.name}, ${place.game.name}`)
          .on('click', (_event, { place }) => onSelect(place))
          .on('keydown', (event, { place }) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            onSelect(place);
          });
        dot.append('circle').attr('class', 'minor-target').attr('r', 12);
        dot.append('rect').attr('class', 'minor-dot').attr('x', -4.5).attr('y', -4.5).attr('width', 9).attr('height', 9)
          .attr('transform', 'rotate(45)').attr('fill', ({ place }) => place.game.color);
        dot.append('path').attr('class', 'visited-tick').attr('d', 'M-4,-2L0,4L11,-13');
        dot.append('text').attr('class', 'minor-label').attr('y', 19);
        return dot;
      })
      .attr('transform', ({ x, y }) => `translate(${x},${y})`)
      .classed('is-selected', ({ place }) => place.id === selectedId)
      .classed('is-visited', ({ place }) => visited.has(place.id))
      .select('.minor-label').text(({ place }, index) => (shown[index] ? place.name : ''));
    return [...dots, ...labels.filter((_label, index) => shown[index])];
  }

  return {
    draw,
    setFilter(next) { filter = next; },
    select(id) { selectedId = id; },
    // The zoom level at which an area's places are sure to be on the map.
    zoomFor(file) {
      const entry = entries.find((candidate) => candidate.file === file);
      return (MIN_MAP_PIXELS * 2) / Math.max(entry.x1 - entry.x0, entry.y1 - entry.y0);
    },
  };
}
