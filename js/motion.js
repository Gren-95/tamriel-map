const WORD_DELAY_MS = 26;

// Unrolls the map sideways from the middle, like a scroll.
export function unrollMap(element) {
  element.animate([
    { clipPath: 'inset(3% 49% 3% 49%)', filter: 'brightness(0.55)', easing: 'cubic-bezier(.5,0,.15,1)' },
    { clipPath: 'inset(0)', filter: 'brightness(1)' },
  ], { duration: 1200 });
}

// Lays the card on the map, then writes its description word by word.
export function placeCard(card) {
  card.animate([
    { clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-14px)' },
    { clipPath: 'inset(-40px)', transform: 'none' },
  ], { duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)' });
  const text = card.querySelector('.detail-text');
  if (!text) return;
  const words = text.textContent.split(' ').map((word) => {
    const span = document.createElement('span');
    span.textContent = `${word} `;
    return span;
  });
  text.replaceChildren(...words);
  words.forEach((span, index) => span.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 160, delay: 220 + index * WORD_DELAY_MS, fill: 'backwards',
  }));
}
