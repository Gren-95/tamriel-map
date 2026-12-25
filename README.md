# Tamriel

An interactive map of Tamriel with the places you can visit in the Elder Scrolls games, from Arena to Skyrim.

**[Open the map](https://gren-95.github.io/tamriel-map/)**

![The whole map with wax seals on the main places](docs/map.jpg)

## What it does

- 145 main places from eight games, each with a short description and a link to UESP
- 823 small places from Skyrim and Morrowind that appear when you zoom in
- Search, a time slider from 2E 582 to 4E 201, and a filter per game
- Ticks for the places you have been to, saved only in your browser

## Where the positions come from

| Games | Source |
| --- | --- |
| Skyrim, Dawnguard, Dragonborn | Map marker positions from the game |
| Morrowind, Bloodmoon | UESP map cells, good to about one cell |
| All other games, Mournhold and Fort Dawnguard | Placed by eye |

Each game draws its province at its own scale, so all positions are fitted to this map. The outlines of the coasts and borders closely follow the official Elder Scrolls Online map.

## Run it yourself

You need Node.js. There is nothing to install.

```bash
npm run dev      # http://localhost:5179, reloads when a file changes
npm test
npm run markers  # rebuild the marker files after changing scripts/fitting.js
```

## Support

If you enjoy this map, you can [donate with PayPal](https://paypal.me/gren9559).

## Credits

- Morrowind place names and map cells are adapted from [UESP](https://en.uesp.net/), [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/). This covers `scripts/sources/morrowind.json`, `scripts/sources/bloodmoon.json` and the marker files made from them.
- Lettering: IM Fell English by Igino Marini, SIL Open Font License.
- Map engine: [D3](https://d3js.org/).

Unofficial fan project, not affiliated with Bethesda. The Elder Scrolls is a trademark of its owner.
