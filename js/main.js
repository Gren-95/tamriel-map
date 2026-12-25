import { GAMES, REGIONS } from '../data/games.js';
import { LOCATIONS } from '../data/locations.js';
import { MARKER_MAPS } from '../data/markerMaps.js';
import { SHEET } from '../data/tamriel.js';
import { filterLocations, MIN_MINOR_QUERY, searchMinorPlaces } from './logic.js';
import { createMap } from './map.js';
import { fetchMinorPlaces } from './minorData.js';
import { placeCard, unrollMap } from './motion.js';
import { renderGames, renderGroupDetail, renderMinorDetail, renderMinorResults, renderPlaceDetail, renderPlaces } from './panel.js';
import { loadSettings, loadVisited, saveSettings, saveVisited } from './storage.js';

const WIDE_LAYOUT = window.matchMedia('(min-width: 760px)');
const byId = (id) => document.getElementById(id);
const ui = {
  svg: byId('map-svg'), status: byId('map-status'), detail: byId('detail'), about: byId('about'), panel: byId('panel'),
  progress: byId('progress'), search: byId('search'), games: byId('games'), allGames: byId('all-games'), noGames: byId('no-games'),
  time: byId('time'), timeLabel: byId('time-label'),
  places: byId('places'), placesTitle: byId('places-title'), minorResults: byId('minor-results'),
};

const gamesById = new Map(GAMES.map((game) => [game.id, game]));
const placesById = new Map(LOCATIONS.map((place) => [place.id, place]));
const stepByGame = Object.fromEntries(GAMES.map((game) => [game.id, game.step]));
const firstStep = GAMES[0].step;
const lastStep = GAMES.at(-1).step;
const settingLimits = { gameIds: [...gamesById.keys()], firstStep, lastStep, sheet: SHEET };
const gameOf = (place) => REGIONS[place.region].game;

// Small place ids look like "skyrim/Embershard Mine"; the first part names the marker file.
const minorMapsByFile = new Map(MARKER_MAPS.map((entry) => [entry.file, entry]));
const minorMapOf = (id) => minorMapsByFile.get(id.split('/', 1)[0]);
const gameOfId = (id) => gameOf(placesById.get(id) ?? minorMapOf(id));
const territories = Object.fromEntries(GAMES.map((game) => [game.id, Object.entries(REGIONS)
  .filter(([, region]) => region.game === game.id && !region.territory)
  .map(([id, region]) => ({ id, name: region.name }))]));
const totals = countByGame(LOCATIONS.map(gameOf));
for (const entry of MARKER_MAPS) totals[gameOf(entry)] += entry.count;
const grandTotal = Object.values(totals).reduce((sum, total) => sum + total, 0);

const state = {
  ...loadSettings(settingLimits), // games, maxStep and view
  query: '',
  selectedId: null,
  visited: loadVisited((id) => placesById.has(id) || (id.includes('/') && Boolean(minorMapOf(id)))),
};
let map;
let minorPlaces = []; // Every small place, loaded on the first search. The map still loads its own per area.
let minorRequest = null;

const setAddress = (id) => history.replaceState(null, '', id ? `#${id}` : location.pathname + location.search);
const scrollToMap = () => { if (!WIDE_LAYOUT.matches) window.scrollTo({ top: 0 }); };

function countByGame(gameIds) {
  const counts = Object.fromEntries(GAMES.map((game) => [game.id, 0]));
  for (const id of gameIds) counts[id] += 1;
  return counts;
}

function renderGameList() {
  renderGames(ui.games, GAMES, {
    active: state.games, maxStep: state.maxStep, totals, visitedCounts: countByGame([...state.visited].map(gameOfId)), territories,
  });
  ui.progress.textContent = state.visited.size ? `${state.visited.size} of ${grandTotal} places visited` : `${grandTotal} places to visit`;
}

function update() {
  const places = filterLocations(LOCATIONS, REGIONS, { ...state, stepByGame });
  if (state.selectedId && !places.some((place) => place.id === state.selectedId)) closeDetail();
  map.setVisible(places, {
    games: new Set([...state.games].filter((id) => stepByGame[id] <= state.maxStep)),
    query: state.query,
  });
  saveSettings(state, settingLimits);
  const latest = GAMES.find((game) => game.step === state.maxStep);
  ui.timeLabel.textContent = latest.date;
  ui.time.setAttribute('aria-valuetext', `${latest.date}, ${latest.name}`);
  ui.placesTitle.textContent = `Places (${places.length})`;
  renderPlaces(ui.places, places, REGIONS, {
    gamesById, visited: state.visited, selectedId: state.selectedId, openAll: Boolean(state.query.trim()),
  });
  renderSearchResults(places.length);
}

function renderSearchResults(mainCount) {
  if (state.query.trim().length >= MIN_MINOR_QUERY) loadMinorPlaces();
  const found = searchMinorPlaces(minorPlaces, state);
  renderMinorResults(ui.minorResults, found, state.visited);
  const hasOnlyMinor = !mainCount && found.length > 0;
  ui.places.hidden = hasOnlyMinor;
  ui.placesTitle.hidden = hasOnlyMinor;
}

function loadMinorPlaces() {
  if (minorRequest) return;
  minorRequest = Promise.all(MARKER_MAPS.map((entry) => fetchMinorPlaces(entry, gamesById.get(gameOf(entry)))))
    .then((lists) => {
      minorPlaces = lists.flat();
      update();
    })
    .catch((error) => {
      minorRequest = null; // Allows another try with the next letter typed.
      throw error;
    });
}

function showPlace(id, options) {
  const place = placesById.get(id);
  state.selectedId = id;
  renderPlaceDetail(ui.detail, {
    place, region: REGIONS[place.region], game: gamesById.get(gameOf(place)), isVisited: state.visited.has(id),
  });
  placeCard(ui.detail);
  map.selectMinor(null);
  map.select(id, options);
  setAddress(id);
  markCurrentInList();
}

function showMinorPlace(place) {
  closeDetail();
  renderMinorDetail(ui.detail, { place, region: REGIONS[place.region], isVisited: state.visited.has(place.id) });
  placeCard(ui.detail);
  map.selectMinor(place.id);
}

function handleMinorResultClick(event) {
  const button = event.target.closest('[data-minor]');
  if (!button) return;
  const place = minorPlaces.find(({ id }) => id === button.dataset.minor);
  showMinorPlace(place);
  map.showMinor(place);
  scrollToMap();
}

function closeDetail() {
  state.selectedId = null;
  ui.detail.hidden = true;
  map.selectMinor(null);
  map.select(null);
  setAddress('');
  markCurrentInList();
}

function markCurrentInList() {
  for (const button of ui.places.querySelectorAll('[data-place]')) {
    if (button.dataset.place === state.selectedId) {
      button.setAttribute('aria-current', 'true');
      button.closest('details').open = true;
    } else button.removeAttribute('aria-current');
  }
}

function resetFilters() {
  state.games = new Set(gamesById.keys());
  state.maxStep = lastStep;
  state.query = '';
  ui.time.value = lastStep;
  ui.search.value = '';
  renderGameList();
}

function openFromAddress(options) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!placesById.has(id)) return;
  revealGame(gameOfId(id));
  showPlace(id, options);
}

function handlePlaceClick(event) {
  const button = event.target.closest('[data-place]');
  if (!button) return;
  showPlace(button.dataset.place);
  scrollToMap();
}

// Lifts any filter that hides this game.
function revealGame(game) {
  state.games.add(game);
  if (stepByGame[game] > state.maxStep) {
    state.maxStep = stepByGame[game];
    ui.time.value = state.maxStep;
  }
  state.query = '';
  ui.search.value = '';
  renderGameList();
  update();
}

function goToTerritory(territory) {
  closeDetail();
  revealGame(REGIONS[territory].game);
  map.showTerritory(territory);
  scrollToMap();
}

function toggleVisited(id, isVisited) {
  if (isVisited) state.visited.add(id);
  else state.visited.delete(id);
  if (!saveVisited(state.visited)) {
    ui.status.textContent = 'Your browser blocked saving, so visited places will reset when you leave.';
    ui.status.hidden = false;
  }
  renderGameList();
  update();
}

function bindEvents() {
  ui.search.addEventListener('input', () => { state.query = ui.search.value; update(); });
  ui.time.addEventListener('input', () => { state.maxStep = Number(ui.time.value); renderGameList(); update(); });
  ui.games.addEventListener('change', ({ target }) => {
    if (target.checked) state.games.add(target.value);
    else state.games.delete(target.value);
    update();
  });
  ui.games.addEventListener('click', (event) => {
    const button = event.target.closest('[data-territory]');
    if (button) goToTerritory(button.dataset.territory);
  });
  ui.games.addEventListener('pointerover', ({ target, pointerType }) => {
    const row = target.closest('[data-game]');
    if (pointerType === 'mouse') map.highlight(row && state.games.has(row.dataset.game) ? row.dataset.game : null);
  });
  ui.games.addEventListener('pointerleave', () => map.highlight(null));
  ui.allGames.addEventListener('click', () => { resetFilters(); update(); });
  ui.noGames.addEventListener('click', () => { state.games.clear(); renderGameList(); update(); });
  ui.places.addEventListener('click', handlePlaceClick);
  ui.minorResults.addEventListener('click', handleMinorResultClick);
  ui.detail.addEventListener('click', (event) => {
    if (event.target.closest('.close')) closeDetail();
    else handlePlaceClick(event);
  });
  ui.detail.addEventListener('change', ({ target }) => {
    if (target.dataset.visited) toggleVisited(target.dataset.visited, target.checked);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !ui.detail.hidden && !ui.about.open) closeDetail();
  });
  byId('open-about').addEventListener('click', () => {
    ui.about.showModal();
    placeCard(ui.about);
  });
  ui.about.addEventListener('click', ({ target }) => {
    if (target === ui.about || target.closest('.close')) ui.about.close(); // The dialog itself is only hit outside its text.
  });
  byId('zoom-in').addEventListener('click', () => map.zoomBy(1.8));
  byId('zoom-out').addEventListener('click', () => map.zoomBy(1 / 1.8));
  byId('zoom-reset').addEventListener('click', () => map.showHome());
  window.addEventListener('hashchange', () => openFromAddress());
}

// Space covered by the panel and the open card, so the map centers in what is left.
function getPadding() {
  const isWide = WIDE_LAYOUT.matches;
  return {
    top: 0,
    right: isWide ? ui.detail.offsetWidth : 0,
    bottom: isWide ? 0 : ui.detail.offsetHeight,
    left: isWide ? ui.panel.offsetWidth + 16 : 0,
  };
}

async function start() {
  ui.time.min = firstStep;
  ui.time.max = lastStep;
  ui.time.value = state.maxStep;
  byId('time-stops').innerHTML = [GAMES[0], GAMES.at(-1)].map(({ date }) => `<span>${date}</span>`).join('');
  map = await createMap({
    svgNode: ui.svg,
    canvasNode: byId('map-canvas'),
    locations: LOCATIONS,
    regions: REGIONS,
    gamesById,
    getPadding,
    minorMaps: MARKER_MAPS,
    visited: state.visited,
    onViewChange: (view) => {
      state.view = view;
      saveSettings(state, settingLimits);
    },
    onSelect: (id) => showPlace(id),
    onSelectMinor: showMinorPlace,
    onOpenGroup: (places) => {
      closeDetail();
      renderGroupDetail(ui.detail, places, REGIONS, gamesById);
      placeCard(ui.detail);
    },
  });
  bindEvents();
  renderGameList();
  const isPlaceLink = placesById.has(decodeURIComponent(location.hash.slice(1)));
  if (state.view && !isPlaceLink) map.setView(state.view); // A link picks its own zoom.
  else map.showHome({ animate: false });
  update();
  ui.status.hidden = true;
  unrollMap(byId('map'));
  openFromAddress({ animate: false });
}

start().catch((error) => {
  ui.status.textContent = 'The map could not load. Check your connection and reload the page.';
  throw error;
});
