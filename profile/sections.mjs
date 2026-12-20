import { createHash } from 'node:crypto';
import { relativeDate } from './data.mjs';
import { Card, animate, at, edge, fit, icon, opacity, pixels, rect, repeat, square, symbol } from './svg.mjs';

export const messageHash = message => createHash('sha1').update(message).digest('hex').slice(0, 7);

export function about(config, theme, today) {
  const log = config.about.map(({ message, date }) => ({
    message, when: relativeDate(date, today), hash: messageHash(message)
  }));
  const c = new Card('about', 1280, 118 + 54 * log.length,
    'About · ' + log.map(row => row.when + ' — ' + row.message).join('. '), theme);
  c.title('branch', 'About');
  c.note('git log --graph');
  // One side branch rejoins the main line at the third commit.
  const x = 52, first = 115, step = 54;
  const branch = log.length >= 3;
  for (let i = 0; i < log.length - 1; i++) {
    c.add(rect(x - 2, first + i * step, 4, step + 1, c.s[2], 1, at(270 + i * 340, 'draw')));
  }
  if (branch) {
    c.add(`<path d="M52 115v12l27 17v50l-27 17v12" fill="none" stroke="${c.s[3]}" stroke-width="4" stroke-linejoin="round"${at(370, 'draw')}/>`);
  }
  log.forEach(({ hash, when, message }, i) => {
    const y = first + i * step, delay = 210 + i * 340;
    const nodeX = branch && i === 1 ? 79 : x;
    c.add(square(nodeX - 9, y - 9, 18, i === 0 ? c.s[3] : c.s[4], 4, edge(theme.card, 3) + at(delay)));
    if (!i) c.add(square(nodeX - 3, y - 3, 6, theme.card, 1, at(delay + 90)));
    let row = c.text(hash, 112, y + 8, 24, { color: c.accent, weight: 700 });
    if (!i) {
      row += rect(237, y - 20, 214, 39, c.s[1], 8, opacity(.65)) +
        c.text('(HEAD -> main)', 344, y + 7, 22, { anchor: 'middle', color: c.accent, weight: 700 });
    }
    const start = i === 0 ? 476 : 240;
    row += c.text(message, start, y + 8, 25, { max: 1066 - start });
    row += c.text(when, 1241, y + 8, 23, { anchor: 'end', max: 161, color: theme.secondary });
    c.add(animate(row, delay + 75));
  });
  return c;
}

export function stack(config, theme) {
  const tools = config.stack;
  if (tools.length < 1 || tools.length > 16) throw Error('Choose 1 to 16 tools');
  const c = new Card('stack', 1280, 112 + Math.ceil(tools.length / 8) * 153,
    'Tech stack · ' + tools.map(t => t.name).join(', '), theme);
  c.title('stack', 'Tech stack');
  const tile = 137, stride = 153;
  for (const [i, tool] of tools.entries()) {
    const x = 36 + i % 8 * stride, y = 92 + Math.floor(i / 8) * stride;
    const glyph = icon(tool.icon, x + 41, y + 23, 55, c.accent);
    const label = c.text(tool.name, x + tile / 2, y + 112, 21, { anchor: 'middle', max: tile - 14 });
    c.add(animate(square(x, y, tile, c.s[0], 15, opacity(.62) + edge(theme.border, 1.6)) +
      glyph + label, 160 + i * 97, 'flip'));
  }
  return c;
}

// Four small pixel illustrations, with a toolbox-independent fallback for new projects.
const artwork = {
  bot: [
    '.....22.....','.....22.....','......1.....','..11111111..',
    '.1444444441.','.14......41.','214.2..2.412','214.2..2.412',
    '.14......41.','.1442222441.','..11111111..','...22..22...'
  ],
  lotus: [
    '.....2......','....232.....','...23332....','1..23332..1.',
    '11.12321.11.','121.121.121.','1221.1.1221.','.1221.1221..',
    '33.12121.33.','.331111133..','...32223....','.....2......'
  ],
  case: [
    '............','....1111....','...1....1...','.2222222222.',
    '233333333332','233333333332','111112211111','24...22...42',
    '244444444442','244444444442','.1111111111.','............'
  ],
  paint: [
    '....1111....','..11222211..','.1222442221.','.1244422331.',
    '122224223321','133222222221','133222211221','1222211..121',
    '.12221....1.','.124421.....','..112221....','....111.....'
  ],
  code: [
    '............','.......1....','......11....','..22..1..22.',
    '.22...1...22','22...1.....2','22...1.....2','.22.1.....22',
    '..221....22.','...11.......','...1........','............'
  ]
};

function wrap(text, length) {
  const lines = [];
  for (const word of text.trim().split(/\s+/)) {
    if (!lines.length || (lines.at(-1) + ' ' + word).length > length) lines.push(word);
    else lines[lines.length - 1] += ' ' + word;
  }
  return lines;
}
export function projectHeading(theme) {
  const c = new Card('projects', 1280, 88, 'Selected projects', theme);
  c.title('folder', 'Selected projects', 55);
  c.add(repeat(5, i => square(1120 + i * 26, 34, 20, c.s[i], 4, at(i * 155 + 270))));
  return c;
}

export function project(p, index, theme, height = 254, color) {
  const c = new Card('project-' + (index + 1), 630, height,
    `${p.name} · ${p.description} ${p.language} · ${p.tags.join(', ')}`, theme);
  c.href = p.url;
  const titleSize = fit(p.name, 511, 31);
  c.add(animate(c.text(p.name, 34, 58, titleSize, { weight: 700 }) +
    icon('external', 565, 28, 33, c.accent), 70 + (index % 2) * 170));
  const art = artwork[p.art] ?? artwork.code;
  c.add(pixels(art, 504, 82, 7.7, [c.s[4], c.s[3], c.s[2], c.s[1]], 340, .94));
  const lines = wrap(p.description, 33);
  const lineHeight = Math.min(30, (height - 160) / Math.max(1, lines.length));
  lines.forEach((line, i) => c.add(animate(c.text(line, 35, 101 + i * lineHeight,
    Math.min(22, lineHeight * .8), { max: 446, color: theme.secondary }), 300 + 108 * i)));
  const mid = height - 46;
  const dot = color ?? c.s[3];
  c.add(animate(square(35, mid - 7, 15, dot, 4) + c.text(p.language, 61, mid + 7, 21,
    { weight: 700, max: 140 }), 640));
  let x = 596;
  const widths = p.tags.map(t => 24 + 11.6 * t.length);
  const scale = Math.min(1, 371 / widths.reduce((a, b) => a + b, 0));
  for (let i = p.tags.length - 1; i >= 0; i--) {
    const width = widths[i] * scale;
    x -= width;
    c.add(animate(rect(x, mid - 18, width, 36, c.s[0], 8, edge(theme.border, 1.2)) +
      c.text(p.tags[i], x + width / 2, mid + 6, 19, { max: width - 12, anchor: 'middle', color: c.accent }),
    825 + i * 135));
    x -= 9;
  }
  return c;
}
export function projectHeight(projects) {
  return Math.max(254, ...projects.map(p => 160 + wrap(p.description, 33).length * 30));
}

export function linkCard(link, index, theme) {
  const active = Boolean(link.url?.trim());
  const c = new Card('link-' + (index + 1), 294, 90,
    active ? link.label : `Set up ${link.label} in profile/config.json`, theme);
  c.href = !active ? './profile/config.json' :
    (link.icon === 'email' && !link.url.startsWith('mailto:') ? 'mailto:' + link.url : link.url);
  const label = active ? link.label : link.label + ' · set up';
  const size = fit(label, 178, 26), start = (294 - (size * .6 * label.length + 52)) / 2;
  c.add(animate(icon(link.icon, start, 26, 38, c.accent), index * 140, 'flip'),
    animate(c.text(label, start + 52, 45 + size * .34, size, { weight: 700 }), 190 + index * 140));
  return c;
}

export function footer(theme) {
  const c = new Card('footer', 1280, 100, 'git push origin main — Everything up-to-date', theme);
  c.add(symbol('prompt', 37, 36, 29, c.s[3], 40),
    animate(c.text('git push origin main', 84, 58, 24, { weight: 700 }), 95));
  c.add(repeat(25, i => square(407 + 19 * i, 42, 15, c.s[0], 3) +
    square(407 + 19 * i, 42, 15, c.s[1 + Math.floor(i * 4 / 25)], 3, at(260 + i * 58))));
  c.add(symbol('check', 908, 36, 27, c.s[3], 1590),
    animate(c.text('Everything up-to-date', 1244, 58, 23, { anchor: 'end', color: theme.secondary }), 1770));
  return c;
}
