// Wax seals with the number of the game pressed into them. Places put on the map by eye get a dashed ring.
const DRIP = 'M-13.6,-2C-14.6,-7 -10.6,-9 -8.6,-11.4C-5.6,-14.6 -1.4,-12.6 2,-13.8C6.6,-14.6 9.4,-10.6 11.8,-8C14.8,-5 12.8,-1.4 14,2C15,6.6 11,8.6 8.8,11.2C6,14.4 2,12.8 -1.6,14C-6,15 -8.6,11.4 -11.2,9C-14.4,6 -13,2 -13.6,-2Z';
const BONE = '#f0e2bd';

export function sealMarkup(game, { isApproximate = false } = {}) {
  return `<path d="${DRIP}" transform="translate(1.2,2)" fill="#1d120a" opacity="0.4"/>`
    + `<path d="${DRIP}" fill="${game.color}" stroke="#1d120a" stroke-width="1.3"/>`
    + `<path d="M-10.4,-3.4C-9,-8 -5,-10.8 0,-10.8" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/>`
    + `<circle r="9.4" fill="none" stroke="${BONE}" stroke-width="${isApproximate ? 1.3 : 0.9}" ${isApproximate ? 'stroke-dasharray="2.4 2.5"' : ''}/>`
    + `<text y="0.6" class="seal-code" data-length="${game.code.length}" fill="${BONE}">${game.code}</text>`;
}

export function sealIcon(game) {
  return `<svg class="seal-icon" viewBox="-16 -16 33 34" aria-hidden="true">${sealMarkup(game)}</svg>`;
}
