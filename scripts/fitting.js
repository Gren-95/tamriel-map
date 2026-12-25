// How positions inside each game are fitted onto the drawn map. After changing the coasts, adjust these and run
// `npm run markers`. Everything here is in map units.

// Skyrim: places whose spot on the map was chosen by hand. The rest is stretched to fit between them.
export const SKYRIM_ANCHORS = {
  Solitude: [824, 262], Dawnstar: [918, 269], Winterhold: [984, 271], Windhelm: [1062, 328], Riften: [1105, 466],
  Whiterun: [925, 364], Markarth: [750, 352], Falkreath: [890, 429], Morthal: [868, 306], 'Castle Volkihar': [722, 241],
  'Dead Crone Rock': [742, 372], "Stendarr's Beacon": [1111, 486], 'Bloodlet Throne': [922, 448], Largashbur: [1072, 477],
  'Northwatch Keep': [768, 253], "Widow's Watch Ruins": [796, 249], Kagrenzel: [1108, 392],
  'Shrine of Azura': [1002, 285], 'Bleakcoast Cave': [1014, 293], 'Snow Veil Sanctum': [1050, 313],
};

// Places inside a small game world of their own, given the game position of their entrance.
export const SKYRIM_ENTRANCES = { 'Sky Haven Temple': [-131500, 7500], 'Fort Dawnguard': [194000, -104000] };

// Straight fits: map x = x0 + game x * scaleX, map y = y0 + game y * scaleY.
export const STRAIGHT_FITS = {
  morrowind: { x0: 1229, scaleX: 4.6, y0: 391, scaleY: -4.55, spread: 1.7 }, // Known only to the nearest map cell.
  bloodmoon: { x0: 1239.5, scaleX: 6.4, y0: 411, scaleY: -7, spread: 2.6 },
  dragonborn: { x0: 1053, scaleX: 0.00092, y0: 306, scaleY: -0.00088, spread: 0 },
};

// Morrowind towns by map cell.
export const MORROWIND_TOWNS = {
  'Seyda Neen': [-2, -9], Balmora: [-3, -2], Vivec: [3, -11], "Ald'ruhn": [-2, 6], Caldera: [-2, 2], Pelagiad: [0, -7],
  Ebonheart: [1, -13], Suran: [6, -6], Gnisis: [-11, 11], 'Sadrith Mora': [17, 4], 'Tel Branora': [14, -13], 'Dagon Fel': [7, 22],
  'Molag Mar': [12, -8], Ghostgate: [2, 4], 'Dagoth Ur': [2, 8], 'Urshilaku Camp': [-4, 18],
};
export const BLOODMOON_TOWNS = { 'Fort Frostmoth': [-22, 17], 'Skaal Village': [-20, 25], 'Raven Rock': [-25, 19] };

// Placed by eye.
export const PLACED = {
  'online-daggerfall': [400, 462],
  'online-wayrest': [566, 406],
  'online-camlorn': [446, 384],
  'online-shornhelm': [524, 311],
  'online-northpoint': [568, 264],
  'online-evermore': [668, 386],
  'online-orsinium': [664, 316],
  'online-betnikh': [420, 522],
  'online-sentinel': [494, 474],
  'online-bergama': [535, 502],
  'online-hallin-s-stand': [647, 446],
  'online-belkarth': [822, 468],
  'online-dragonstar': [757, 404],
  'online-abah-s-landing': [597, 594],
  'online-bleakrock-isle': [1130, 320],
  'online-windhelm': [1063, 328],
  'online-riften': [1105, 466],
  'online-solitude': [824, 262],
  'online-markarth': [750, 352],
  'online-davon-s-watch': [1236, 526],
  'online-kragenmoor': [1152, 562],
  'online-mournhold': [1226, 604],
  'online-narsis': [1178, 612],
  'online-vivec-city': [1243, 440],
  'online-sadrith-mora': [1306, 374],
  'online-necrom': [1436, 464],
  'online-stormhold': [1216, 657],
  'online-gideon': [1120, 745],
  'online-lilmoth': [1205, 936],
  'online-imperial-city': [969, 574],
  'online-kvatch': [775, 646],
  'online-anvil': [722, 684],
  'online-leyawiin': [1032, 790],
  'online-elden-root': [838, 848],
  'online-haven': [866, 892],
  'online-marbruk': [745, 812],
  'online-woodhearth': [680, 842],
  'online-velyn-harbor': [704, 738],
  'online-silvenar': [792, 722],
  'online-arenthia': [864, 680],
  'online-rawl-kha': [862, 742],
  'online-rimmen': [972, 745],
  'online-senchal': [990, 914],
  'online-mistral': [922, 945],
  'online-firsthold': [540, 741],
  'online-skywatch': [592, 800],
  'online-vulkhel-guard': [598, 868],
  'online-alinor': [384, 830],
  'online-shimmerene': [503, 822],
  'online-crystal-tower': [450, 800],
  'redguard-stros-m-kai': [515, 650],
  'redguard-isle-of-n-gasta': [455, 631],
  'arena-imperial-dungeons': [969, 574],
  'arena-stonekeep': [622, 505],
  'arena-fang-lair': [742, 446],
  'arena-labyrinthian': [878, 319],
  'arena-elden-grove': [806, 828],
  'arena-halls-of-colossus': [945, 768],
  'arena-crystal-tower': [450, 800],
  'arena-crypt-of-hearts': [556, 335],
  'arena-murkwood': [1190, 840],
  'arena-dagoth-ur': [1238, 357],
  'westernreach-azra-s-crossing': [712, 424],
  'westernreach-snowline': [800, 391],
  'westernreach-dragonstar': [757, 404],
  'westernreach-lakvan-s-stronghold': [818, 374],
  'westernreach-glacier-crawl': [704, 372],
  'stormhold-stormhold-prison': [1216, 657],
  'dawnstar-dawnstar': [918, 269],
  'iliacbay-daggerfall': [400, 462],
  'iliacbay-wayrest': [566, 406],
  'iliacbay-sentinel': [494, 474],
  'iliacbay-orsinium': [664, 316],
  'iliacbay-privateer-s-hold': [392, 482],
  'iliacbay-castle-necromoghan': [424, 424],
  'iliacbay-castle-llugwych': [468, 394],
  'iliacbay-direnni-tower': [521, 403],
  'iliacbay-lysandus-tomb': [604, 392],
  'iliacbay-shedungent': [640, 333],
  'iliacbay-scourg-barrow': [700, 440],
  'mournhold-mournhold': [1222, 603], 'cyrodiil-imperial-city': [969, 574], 'cyrodiil-bruma': [980, 507], 'cyrodiil-cloud-ruler-temple': [968, 495],
  'cyrodiil-chorrol': [908, 556], 'cyrodiil-weynon-priory': [917, 562], 'cyrodiil-sancre-tor': [934, 527], 'cyrodiil-hackdirt': [896, 588],
  'cyrodiil-cheydinhal': [1040, 552], 'cyrodiil-skingrad': [872, 622], 'cyrodiil-kvatch': [775, 646], 'cyrodiil-anvil': [722, 684],
  'cyrodiil-bravil': [1012, 658], 'cyrodiil-leyawiin': [1032, 790], 'cyrodiil-vilverin': [986, 558], 'cyrodiil-miscarcand': [838, 632],
  'cyrodiil-pale-pass': [1002, 474], 'cyrodiil-frostcrag-spire': [1052, 512], 'cyrodiil-battlehorn-castle': [812, 612],
  'cyrodiil-deepscorn-hollow': [1068, 838], 'shivering-strange-door': [1040, 684], 'knights-priory-of-the-nine': [806, 652],
};
