// Loads the minor places of one in-game map. Rows are described in data/markerMaps.js.
export async function fetchMinorPlaces({ file, region }, game) {
  const response = await fetch(`data/markers/${file}.json`);
  if (!response.ok) throw new Error(`Could not load ${file} markers: ${response.status}`);
  const rows = await response.json();
  return rows.map(([name, x, y, article]) => ({
    id: `${file}/${name}`, file, name, region, game, x, y,
    article: article === 0 ? name : article, searchText: name.toLowerCase(),
  }));
}
