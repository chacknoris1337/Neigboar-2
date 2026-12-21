// Все иконки — собственные inline SVG с тёмной обводкой (никаких эмодзи).
const wrap = (body, vb = '0 0 64 64') =>
  `<svg viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:100%;display:block">${body}</svg>`;

const S = 'stroke="#293247" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  play: wrap(`<path d="M20 12 L52 32 L20 52 Z" fill="#fff8e7" ${S}/>`),
  levels: wrap(`<rect x="10" y="10" width="18" height="18" rx="5" fill="#ffd166" ${S}/><rect x="36" y="10" width="18" height="18" rx="5" fill="#55b8ff" ${S}/><rect x="10" y="36" width="18" height="18" rx="5" fill="#38d9b8" ${S}/><rect x="36" y="36" width="18" height="18" rx="5" fill="#ff6262" ${S}/>`),
  shop: wrap(`<path d="M14 24 H50 L46 52 H18 Z" fill="#55b8ff" ${S}/><path d="M23 24 V18 C23 10 41 10 41 18 V24" ${S}/><path d="M25 34 H39" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`),
  trophy: wrap(`<path d="M20 12 H44 V28 C44 38 36 42 32 42 C28 42 20 38 20 28 Z" fill="#ffd166" ${S}/><path d="M20 17 H11 C11 30 18 32 22 32" ${S}/><path d="M44 17 H53 C53 30 46 32 42 32" ${S}/><path d="M32 42 V50 M21 52 H43" ${S}/><path d="M26 19 H34" stroke="#fff8e7" stroke-width="3.5" stroke-linecap="round"/>`),
  gift: wrap(`<rect x="12" y="24" width="40" height="30" rx="6" fill="#ff6262" ${S}/><rect x="9" y="16" width="46" height="11" rx="4" fill="#ff9090" ${S}/><path d="M32 16 V54" stroke="#ffd166" stroke-width="8" stroke-linecap="round"/><path d="M32 16 C20 14 20 4 28 7 C32 9 32 16 32 16 Z M32 16 C44 14 44 4 36 7 C32 9 32 16 32 16 Z" fill="#ffd166" ${S}/>`),
  sandbox: wrap(`<path d="M32 8 L54 20 L32 32 L10 20 Z" fill="#38d9b8" ${S}/><path d="M10 20 V42 L32 55 V32" fill="#26ae95" ${S}/><path d="M54 20 V42 L32 55" fill="#5ef2d4" ${S}/>`),
  settings: wrap(`<circle cx="32" cy="32" r="11" fill="#fff8e7" ${S}/><path d="M32 8 V17 M32 47 V56 M8 32 H17 M47 32 H56 M15 15 L21 21 M43 43 L49 49 M49 15 L43 21 M21 43 L15 49" ${S}/>`),
  star: wrap(`<path d="M32 6 L40 23 L59 25 L45 39 L49 57 L32 48 L15 57 L19 39 L5 25 L24 23 Z" fill="#ffd166" ${S}/><path d="M24 23 L32 12 L38 24" stroke="#fff4c2" stroke-width="3" stroke-linecap="round"/>`),
  starEmpty: wrap(`<path d="M32 6 L40 23 L59 25 L45 39 L49 57 L32 48 L15 57 L19 39 L5 25 L24 23 Z" fill="#b8bfd1" ${S}/>`),
  coin: wrap(`<circle cx="32" cy="32" r="23" fill="#ffd166" ${S}/><circle cx="32" cy="32" r="16" fill="#ffe59b" stroke="#c98b24" stroke-width="3"/><path d="M32 22 V42 M26 26 H35 C40 26 40 32 35 32 H29 C24 32 24 38 29 38 H38" stroke="#a86e18" stroke-width="3.6" stroke-linecap="round" fill="none"/>`),
  soundOn: wrap(`<path d="M10 25 H21 L33 14 V50 L21 39 H10 Z" fill="#55b8ff" ${S}/><path d="M41 23 C45 27 45 37 41 41 M48 16 C55 25 55 39 48 48" ${S}/>`),
  soundOff: wrap(`<path d="M10 25 H21 L33 14 V50 L21 39 H10 Z" fill="#a8b1c4" ${S}/><path d="M43 24 L56 40 M56 24 L43 40" ${S}/>`),
  pause: wrap(`<rect x="15" y="12" width="12" height="40" rx="4" fill="#fff8e7" ${S}/><rect x="37" y="12" width="12" height="40" rx="4" fill="#fff8e7" ${S}/>`),
  restart: wrap(`<path d="M14 28 A19 19 0 1 1 15 40" ${S}/><path d="M12 14 L13 29 L28 26" fill="#ffd166" ${S}/>`),
  hint: wrap(`<path d="M20 30 C20 15 44 15 44 30 C44 37 39 40 39 45 H25 C25 40 20 37 20 30 Z" fill="#ffd166" ${S}/><path d="M26 52 H38" ${S}/><path d="M27 30 L31 35 L37 27" ${S}/>`),
  rotate: wrap(`<path d="M46 24 A16 16 0 1 0 48 38" ${S}/><path d="M44 11 L48 25 L34 23" fill="#ffd166" ${S}/>`),
  trash: wrap(`<path d="M16 20 H48 L45 53 H19 Z" fill="#ff7878" ${S}/><path d="M12 20 H52 M25 20 V14 H39 V20 M27 28 V44 M37 28 V44" ${S}/>`),
  home: wrap(`<path d="M8 30 L32 10 L56 30" ${S}/><path d="M15 26 V53 H49 V26" fill="#ffd166" ${S}/><rect x="27" y="36" width="10" height="17" rx="2" fill="#ff6262" ${S}/>`),
  next: wrap(`<path d="M12 32 H50 M35 17 L50 32 L35 47" ${S}/>`),
  close: wrap(`<path d="M17 17 L47 47 M47 17 L17 47" stroke="#293247" stroke-width="9" stroke-linecap="round"/><path d="M17 17 L47 47 M47 17 L17 47" stroke="#fff8e7" stroke-width="4.5" stroke-linecap="round"/>`),
  check: wrap(`<path d="M12 33 L26 47 L52 17" stroke="#293247" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 33 L26 47 L52 17" stroke="#38d9b8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`),
  lock: wrap(`<rect x="15" y="27" width="34" height="28" rx="7" fill="#9da7bd" ${S}/><path d="M22 27 V20 C22 9 42 9 42 20 V27" ${S}/><circle cx="32" cy="40" r="4" fill="#293247"/>`),
  skip: wrap(`<path d="M12 15 L32 32 L12 49 Z" fill="#fff" ${S}/><path d="M30 15 L50 32 L30 49 Z" fill="#fff" ${S}/>`),
  clock: wrap(`<circle cx="32" cy="34" r="21" fill="#fff8e7" ${S}/><path d="M32 22 V34 L40 39 M23 9 L15 15 M41 9 L49 15" ${S}/>`),
  zap: wrap(`<path d="M36 6 L15 36 H30 L26 58 L49 26 H33 Z" fill="#ffd166" ${S}/>`),
  video: wrap(`<rect x="8" y="17" width="33" height="30" rx="6" fill="#ff6262" ${S}/><path d="M41 26 L56 18 V46 L41 38 Z" fill="#ffb4a2" ${S}/>`),
  magnet: wrap(`<path d="M16 14 V34 C16 52 48 52 48 34 V14" stroke="#ff4f58" stroke-width="14" stroke-linecap="butt" fill="none"/><path d="M16 14 V22 M48 14 V22" stroke="#dce6f2" stroke-width="14"/><path d="M16 14 V34 C16 52 48 52 48 34 V14 M10 11 H22 M42 11 H54" ${S}/>`),
  hand: wrap(`<g transform="rotate(-12 32 32)"><path d="M25 54 C15 54 12 46 14 38 L12 31 C11 26 17 25 20 29 L22 33 V15 C22 10 29 10 29 15 V28 H32 V13 C32 8 39 8 39 13 V29 H42 V17 C42 12 49 12 49 17 V34 C49 48 39 54 31 54 Z" fill="#ffd0a6" ${S}/><path d="M22 37 L28 43" ${S}/></g>`)
};

export function icon(name, cls = '') {
  return `<span class="ic ${cls}" aria-hidden="true">${ICONS[name] || ICONS.star}</span>`;
}
