import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
export const num = n => Number(n.toFixed(2));
export const fit = (s, width, size) => Math.min(size, num(width / (Math.max(1, [...s].length) * 0.605)));
export const rect = (x, y, w, h, color, r = 0, extra = '') =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${num(r)}" fill="${color}"${extra}/>`;
export const square = (x, y, size, color, radius = 3, extra = '') =>
  rect(x, y, size, size, color, radius, extra);
export const edge = (color, width = 2) => ` stroke="${color}" stroke-width="${width}"`;
export const at = (ms, effect = 'pop') =>
  ` class="${effect}" style="--d:${Math.round(ms)}ms"`;
export const animate = (body, ms, effect = 'rise') => `<g${at(ms, effect)}>${body}</g>`;
export const opacity = n => ` opacity="${n}"`;
export const group = (body, attrs) => `<g ${attrs}>${body}</g>`;
export const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

export function random(seed) {
  // Stable decoration prevents cosmetic diffs when the same snapshot is rendered twice.
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const fontBase = new URL('./', import.meta.resolve('@fontsource/jetbrains-mono'));
const ranges = JSON.parse(await readFile(new URL('unicode.json', fontBase), 'utf8'));
const fonts = new Map(), subsets = new Map();
async function embed(weight, text) {
  const chars = [...new Set(text)].sort();
  const key = weight + ':' + chars.join('');
  if (subsets.has(key)) return subsets.get(key);
  let css = '';
  for (const [region, range] of Object.entries(ranges)) {
    const bounds = range.split(',').map(s => s.trim().slice(2).split('-').map(x => parseInt(x, 16)));
    const glyphs = chars.filter(c => bounds.some(([lo, hi = lo]) => {
      const code = c.codePointAt(0);
      return code >= lo && code <= hi;
    })).join('');
    if (!glyphs) continue;
    const filename = `files/jetbrains-mono-${region}-${weight}-normal.woff2`;
    if (!fonts.has(filename)) fonts.set(filename, await readFile(new URL(filename, fontBase)));
    const font = await subsetFont(fonts.get(filename), glyphs, {
      targetFormat: 'woff2', keepFeatures: [], noHinting: true
    });
    const used = [...glyphs].map(c => 'U+' + c.codePointAt(0).toString(16)).join(',');
    css += `@font-face{font-family:'JetBrains Mono';font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');unicode-range:${used}}\n`;
  }
  subsets.set(key, css);
  return css;
}

// The unanimated DOM is the final composition. Delays apply only when motion is enabled.
const effects = {
  pop: 'scale(.18)', rise: 'translateY(10px)', drop: 'translateY(-56px) scale(.8)',
  flip: 'perspective(380px) rotateY(-86deg) scale(.9)', draw: 'scaleY(0)', light: 'scale(.55)'
};
function motion(used) {
  let css = `text{font-family:'JetBrains Mono',monospace;font-variant-ligatures:none}
.noise,.shine{opacity:0}
@media (prefers-reduced-motion:no-preference){
`;
  for (const [name, start] of Object.entries(effects)) {
    if (!used.has(name)) continue;
    const extra = name === 'drop' ? '3%{opacity:1;transform:translateY(3px)}' :
      name === 'pop' ? '2%{opacity:1;transform:scale(1.05)}' : '';
    css += `.${name}{transform-box:fill-box;transform-origin:${name === 'draw' ? 'top' : 'center'};animation:${name} 12s var(--d,0ms) cubic-bezier(.22,.7,.25,1) infinite both}
@keyframes ${name}{0%{opacity:0;transform:${start}}${extra}4%,84%{opacity:1;transform:none}88%,100%{opacity:0;transform:${name === 'draw' ? 'scaleY(0)' : 'scale(.93)'}}}
`;
  }
  if (used.has('noise')) css += `.noise{animation:noise 12s linear infinite}
@keyframes noise{0%,4%,100%{opacity:.94}17%,86%{opacity:0}}
.shine{animation:sweep 12s ease-in-out infinite}
@keyframes sweep{0%,16%{opacity:0;transform:translateX(-280px)}21%,29%{opacity:.68}34%,100%{opacity:0;transform:translateX(970px)}}
`;
  // The fragment also covers browsers that don't inherit the page's media query in an <img>.
  return css + '}\n@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}\n#still:target *{animation:none!important;transition:none!important}';
}

const fallback = {
  email: 'M2 5h20v14H2z M2 6l10 8L22 6',
  linkedin: 'M3 9h3v12H3z M3 3h3v3H3z M10 9h3v2q2-3 5-2t3 5v7h-3v-7q0-2-2-2t-3 2v7h-3z',
  playwright: 'M3 4l12 3-2 8q-2 5-7 6-4-3-4-8z M5 10l2 .5m3 .8 2 .5M5 14q2-2 5 1M15 5l6-2 1 9q0 4-5 7l-3-2 M17 9l2-.5m-3 6 3-2',
  pin: 'M12 22S4.5 14 4.5 9a7.5 7.5 0 1 1 15 0C19.5 14 12 22 12 22z M9.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  external: 'M6 18 18 6 M6 6h12v12',
  code: 'M7 6 1 12l6 6m10-12 6 6-6 6M14 3l-4 18'
};
export function icon(slug, x, y, size, color) {
  const logo = icons['si' + slug.charAt(0).toUpperCase() + slug.slice(1)];
  const attrs = logo ? `fill="${color}"` :
    `fill="none" stroke="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`;
  const path = logo?.path ?? fallback[slug] ?? fallback.code;
  return `<path transform="translate(${num(x)} ${num(y)}) scale(${(size / 24).toFixed(4)})" ${attrs} d="${esc(path)}"/>`;
}

const symbols = {
  branch: ['11...11','11...11','.1...1.','.1..11.','.1111..','11.....','11.....'],
  stack: ['...1...','.11111.','11...11','..111..','11...11','..111..','...1...'],
  stats: ['.....11','.....11','..11.11','..11.11','1.11.11','1.11.11','1.11.11'],
  language: ['..1.1..','.1...1.','1..1..1','1..1..1','1..1..1','.1...1.','..1.1..'],
  activity: ['...1...','...11..','.1.111.','.111111','111.111','11...11','.11.11.'],
  folder: ['111....','1111111','1.....1','1111111','1111111','1111111','.......'],
  check: ['.......','......1','.....11','1...11.','11.11..','.111...','..1....'],
  prompt: ['1......','.1.....','..1....','...1...','..1....','.1.....','1..1111']
};
export function pixels(rows, x, y, pitch, colors, delay = 0, gap = 0.6) {
  return rows.map((row, j) => [...row].map((cell, i) =>
    cell === '.' ? '' : square(x + i * pitch, y + j * pitch, pitch - gap, colors[+cell - 1],
      Math.min(1.5, pitch / 5), at(delay + 24 * i + 19 * j))).join('')).join('');
}
export const symbol = (name, x, y, size, c, delay) => pixels(symbols[name], x, y, size / 7, [c], delay, .36);

export class Card {
  constructor(id, width, height, alt, theme) {
    Object.assign(this, { id, width, height, alt, theme });
    this.defs = '';
    this.glyphs = new Map();
    this.body = '';
    this.s = theme.squares;
    this.accent = theme.squares[4];
  }
  text(label, x, y, size, options = {}) {
    const { color = this.theme.text, anchor = 'start', weight = 500, max = Infinity } = options;
    const value = String(label).normalize('NFC');
    this.glyphs.set(weight, (this.glyphs.get(weight) ?? '') + value);
    return `<text x="${num(x)}" y="${num(y)}" font-size="${fit(value, max, size)}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${esc(value)}</text>`;
  }
  add(...parts) { this.body += parts.join('') + '\n'; }
  title(mark, label, y = 60) {
    this.add(symbol(mark, 36, y - 28, 33, this.s[3]),
      animate(this.text(label, 85, y, 32, { weight: 700 }), 80));
  }
  note(label, x = this.width - 36, y = 57) {
    this.add(animate(this.text(label, x, y, 21, { anchor: 'end', color: this.theme.secondary }), 170));
  }
  async svg() {
    const used = new Set([...this.body.matchAll(/class="([a-z]+)"/g)].map(m => m[1]));
    let css = '';
    for (const [weight, text] of this.glyphs) css += await embed(weight, text);
    const frame = rect(1, 1, this.width - 2, this.height - 2, this.theme.card, this.width < 400 ? 17 : 23,
      edge(this.theme.border));
    return `<svg xmlns="http://www.w3.org/2000/svg" id="still" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}" role="img" aria-labelledby="title">
<title id="title">${esc(this.alt)}</title>
<defs><style>${css}${motion(used)}</style>${this.defs}</defs>
${frame}
${this.body}</svg>\n`;
  }
}
