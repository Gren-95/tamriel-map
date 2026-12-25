// `step` orders the games in time for the slider; `date` is when each one begins.
export const GAMES = [
  { id: 'online', code: 'ON', name: 'Online', step: 1, date: '2E 582', color: '#6a3fa3' },
  { id: 'redguard', code: 'R', name: 'Redguard', step: 2, date: '2E 864', color: '#b03a78' },
  { id: 'arena', code: 'I', name: 'Arena', step: 3, date: '3E 389', color: '#2b2a2c' },
  { id: 'travels', code: 'T', name: 'Travels', step: 4, date: '3E 397', color: '#0e7a78' },
  { id: 'daggerfall', code: 'II', name: 'Daggerfall', step: 5, date: '3E 405', color: '#477a1c' },
  { id: 'morrowind', code: 'III', name: 'Morrowind', step: 6, date: '3E 427', color: '#96620a' },
  { id: 'oblivion', code: 'IV', name: 'Oblivion', step: 7, date: '3E 433', color: '#b01f1c' },
  { id: 'skyrim', code: 'V', name: 'Skyrim', step: 8, date: '4E 201', color: '#2262a6' },
];

// `wiki` is the UESP section with the articles. `territory` lists a region under another one.
// `title` and `date` are for the three phone games that share the Travels entry.
export const REGIONS = {
  online: { game: 'online', name: 'Tamriel', wiki: 'Online' },
  redguard: { game: 'redguard', name: "Stros M'Kai", wiki: 'Redguard' },
  arena: { game: 'arena', name: 'Tamriel', wiki: 'Arena' },
  westernReach: { game: 'travels', name: 'Western Reach', title: 'Shadowkey', wiki: 'Shadowkey' },
  stormhold: { game: 'travels', name: 'Stormhold', title: 'Stormhold', date: 'Third Era', wiki: 'Stormhold' },
  dawnstar: { game: 'travels', name: 'Dawnstar', title: 'Dawnstar', date: 'Third Era', wiki: 'Dawnstar' },
  iliacBay: { game: 'daggerfall', name: 'Iliac Bay', wiki: 'Daggerfall' },
  vvardenfell: { game: 'morrowind', name: 'Vvardenfell', wiki: 'Morrowind' },
  mournhold: { game: 'morrowind', name: 'Mournhold', addOn: 'Tribunal', wiki: 'Tribunal' },
  solstheimOld: { game: 'morrowind', name: 'Solstheim', addOn: 'Bloodmoon', wiki: 'Bloodmoon' },
  cyrodiil: { game: 'oblivion', name: 'Cyrodiil', wiki: 'Oblivion' },
  shivering: { game: 'oblivion', name: 'Cyrodiil', addOn: 'Shivering Isles', wiki: 'Shivering', territory: 'cyrodiil' },
  knights: { game: 'oblivion', name: 'Cyrodiil', addOn: 'Knights of the Nine', wiki: 'Oblivion', territory: 'cyrodiil' },
  skyrim: { game: 'skyrim', name: 'Skyrim', wiki: 'Skyrim' },
  dawnguard: { game: 'skyrim', name: 'Skyrim', addOn: 'Dawnguard', wiki: 'Skyrim', territory: 'skyrim' },
  solstheimNew: { game: 'skyrim', name: 'Solstheim', addOn: 'Dragonborn', wiki: 'Skyrim' },
};
