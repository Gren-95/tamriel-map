// Made by scripts/buildMarkers.js: the small places of each game map, fetched only when zoomed in.
// Rows in data/markers/ are [name, x, y, UESP article]: 0 means the article has the same name, null means none.
export const MARKER_MAPS = [
  { file: 'skyrim', region: 'skyrim', count: 330, x0: 742, x1: 1119.23, y0: 231.91, y1: 490.01 },
  { file: 'dawnguard', region: 'dawnguard', count: 9, x0: 754.6, x1: 1102.01, y0: 249.34, y1: 441.74 },
  { file: 'dragonborn', region: 'solstheimNew', count: 47, x0: 1069.97, x1: 1129.62, y0: 224.44, y1: 296.06 },
  { file: 'morrowind', region: 'vvardenfell', count: 378, x0: 1159.43, x1: 1317.13, y0: 281.23, y1: 460.05 },
  { file: 'bloodmoon', region: 'solstheimOld', count: 59, x0: 1067.27, x1: 1128.31, y0: 224.48, y1: 292.44 },
];
