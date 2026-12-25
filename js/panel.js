import { sealIcon } from './seal.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => ESCAPES[character]);

export function renderGames(container, games, { active, maxStep, totals, visitedCounts, territories }) {
  container.innerHTML = games.map((game) => {
    const total = totals[game.id];
    const visited = visitedCounts[game.id];
    const [mainMap, ...addOnMaps] = territories[game.id];
    return `<div class="game-row${game.step > maxStep ? ' is-later' : ''}" data-game="${game.id}" style="--game:${game.color}">
      <label class="game">
        <input type="checkbox" value="${game.id}" ${active.has(game.id) ? 'checked' : ''}>
        ${sealIcon(game)}
        <span class="game-name">${escapeHtml(game.name)}
          <small>${game.date}, ${visited ? `${visited} of ${total} visited` : `${total} places`}</small></span>
      </label>
      ${visited ? `<div class="progress" aria-hidden="true"><span style="width:${Math.max(2, (visited / total) * 100)}%"></span></div>` : ''}
      <div class="game-maps">
        <button type="button" class="go" data-territory="${mainMap.id}" aria-label="Go to the ${escapeHtml(game.name)} map">Go to map</button>
        ${addOnMaps.map(({ id, name }) => `<button type="button" class="add-on" data-territory="${id}">${escapeHtml(name)}</button>`).join('')}
      </div></div>`;
  }).join('');
}

const MINOR_RESULT_LIMIT = 40;

export function renderMinorResults(container, places, visited) {
  container.hidden = !places.length;
  const rest = places.length - MINOR_RESULT_LIMIT;
  container.innerHTML = `<h2>Small places (${places.length})</h2>
    <ul>${places.slice(0, MINOR_RESULT_LIMIT).map(({ id, name, game }) => (
    `<li><button type="button" class="minor-result" data-minor="${escapeHtml(id)}">${sealIcon(game)}<span>${escapeHtml(name)}${
      visited.has(id) ? ' <span class="visited-mark">visited</span>' : ''}<small>${escapeHtml(game.name)}</small></span></button></li>`)).join('')}</ul>
    ${rest > 0 ? `<p class="empty">And ${rest} more. Keep typing to narrow it down.</p>` : ''}`;
}

const openedRegions = new WeakMap(); // The regions the reader has open, per list. Kept while a search unfolds them all.

// Regions fold. `openAll` unfolds them for a search or a short list; otherwise the reader's own choice is kept.
export function renderPlaces(container, places, regions, { gamesById, visited, selectedId, openAll }) {
  const isSearchResult = container.querySelector('details[data-auto], .empty');
  if (!isSearchResult) {
    openedRegions.set(container, new Set([...container.querySelectorAll('details[open]')].map((node) => node.dataset.region)));
  }
  if (!places.length) {
    container.innerHTML = '<p class="empty">No places match. Try a shorter search, or turn more games on.</p>';
    return;
  }
  const opened = openedRegions.get(container);
  container.innerHTML = [...groupByTerritory(places, regions)].map(([regionId, items]) => {
    const isOpen = openAll || opened.has(regionId) || items.some((place) => place.id === selectedId);
    const visitedCount = items.filter((place) => visited.has(place.id)).length;
    return `<details data-region="${regionId}" ${isOpen ? 'open' : ''} ${openAll ? 'data-auto' : ''}>
    <summary>${sealIcon(gamesById.get(regions[regionId].game))}<h3>${escapeHtml(regions[regionId].name)}</h3>
      <span class="region-count">${visitedCount ? `${visitedCount} of ` : ''}${items.length}</span></summary>
    <ul>${items.map((place) => `<li><button type="button" data-place="${place.id}"
      ${place.id === selectedId ? 'aria-current="true"' : ''}>${escapeHtml(place.name)}${
  visited.has(place.id) ? ' <span class="visited-mark">visited</span>' : ''}</button></li>`).join('')}</ul></details>`;
  }).join('');
}

function linkMarkup(wiki, article) {
  const url = `https://en.uesp.net/wiki/${wiki}:${encodeURIComponent(article.replaceAll(' ', '_'))}`;
  return `<h3>Read more</h3><p class="read-more"><a href="${url}" target="_blank" rel="noopener">${escapeHtml(article)}</a> on UESP</p>`;
}

function visitedMarkup(id, isVisited) {
  return `<label class="visited"><input type="checkbox" data-visited="${escapeHtml(id)}" ${isVisited ? 'checked' : ''}>
      I have been here</label>`;
}

export function renderPlaceDetail(container, { place, region, game, isVisited }) {
  container.style.setProperty('--game', game.color);
  container.innerHTML = `
    <button type="button" class="close" aria-label="Close">&times;</button>
    <div class="detail-head">${sealIcon(game)}<h2 tabindex="-1">${escapeHtml(place.name)}</h2></div>
    <p class="detail-text">${escapeHtml(place.text)}</p>
    <dl>
      <dt>Game</dt><dd>${escapeHtml(game.name)}</dd>
      ${region.title ? `<dt>Title</dt><dd>${escapeHtml(region.title)}</dd>` : ''}
      ${region.addOn ? `<dt>Add-on</dt><dd>${escapeHtml(region.addOn)}</dd>` : ''}
      <dt>Set in</dt><dd>${region.date ?? game.date}</dd>
      <dt>Area</dt><dd>${escapeHtml(place.area)}</dd>
      ${place.isApproximate ? '<dt>Position</dt><dd>Placed by eye</dd>' : ''}
    </dl>
    ${linkMarkup(region.wiki, place.article)}
    ${visitedMarkup(place.id, isVisited)}`;
  container.hidden = false;
}

export function renderMinorDetail(container, { place, region, isVisited }) {
  container.style.setProperty('--game', place.game.color);
  container.innerHTML = `
    <button type="button" class="close" aria-label="Close">&times;</button>
    <div class="detail-head">${sealIcon(place.game)}<h2 tabindex="-1">${escapeHtml(place.name)}</h2></div>
    <dl>
      <dt>Game</dt><dd>${escapeHtml(place.game.name)}</dd>
      <dt>Region</dt><dd>${escapeHtml(region.name)}</dd>
      ${region.addOn ? `<dt>Add-on</dt><dd>${escapeHtml(region.addOn)}</dd>` : ''}
      <dt>Position</dt><dd>Fitted from the in-game map</dd>
    </dl>
    ${place.article ? linkMarkup(region.wiki, place.article) : ''}
    ${visitedMarkup(place.id, isVisited)}`;
  container.hidden = false;
}

export function renderGroupDetail(container, places, regions, gamesById) {
  container.style.setProperty('--game', 'var(--wax)');
  container.innerHTML = `
    <button type="button" class="close" aria-label="Close">&times;</button>
    <div class="detail-head"><h2 tabindex="-1">${places.length} places at this spot</h2></div>
    <ul class="group">${places.map((place) => `<li><button type="button" data-place="${place.id}">${
  sealIcon(gamesById.get(regions[place.region].game))}${escapeHtml(place.name)}</button></li>`).join('')}</ul>`;
  container.hidden = false;
}

function groupByTerritory(places, regions) {
  const groups = new Map();
  for (const place of places) {
    const territory = regions[place.region].territory ?? place.region;
    groups.set(territory, [...(groups.get(territory) ?? []), place]);
  }
  return groups;
}
