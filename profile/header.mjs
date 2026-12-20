import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { here } from './data.mjs';
import { Card, animate, at, esc, group, icon, num, random, rect, repeat, square } from './svg.mjs';

// Each integer encodes one five-square row, most significant bit first.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31], ' ':[0,0,0,0,0,0,0]
};

export async function makePortrait(photo) {
  const input = await readFile(here(photo.file));
  let pipeline = sharp(input).autoOrient();
  if (photo.crop) {
    const { left, top, size } = photo.crop;
    pipeline = pipeline.extract({ left, top, width: size, height: size });
  }
  const pixels = await pipeline.resize(40, 40, { fit: 'cover', position: 'attention' })
    .sharpen({ sigma: .75, m1: 1.15, m2: 1.8 }).ensureAlpha().raw().toBuffer();
  const mask = photo.outline
    ? await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 100 100"><path d="${esc(photo.outline)}"/></svg>`))
      .ensureAlpha().raw().toBuffer()
    : null;
  const samples = Array.from({ length: 1600 }, (_, i) => {
    const p = i * 4;
    if (pixels[p + 3] < 128 || (mask && mask[p + 3] < 128)) return null;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    if (!mask && Math.hypot(r - pixels[0], g - pixels[1], b - pixels[2]) < 22) return null;
    return .2126 * r + .7152 * g + .0722 * b;
  });
  const values = samples.filter(x => x !== null).sort((a, b) => a - b);
  if (!values.length) throw Error('The photo mask has no visible pixels');
  const low = values[Math.floor(.035 * values.length)], high = values[Math.floor(.96 * values.length)];
  return samples.map(v => v === null ? null : Math.max(0, Math.min(6,
    Math.round(6 * (v - low) / Math.max(1, high - low)))));
}

export function header(config, theme, mode, portrait) {
  const { username, name, role, location } = config;
  const label = name.trim().toUpperCase();
  if (!/^[A-Z ]{1,8}$/.test(label)) throw Error('Use 1 to 8 Latin letters in name.');
  const c = new Card('header', 1280, 420, `${name} (@${username}) · ${role} · ${location}`, theme);
  const dark = mode === 'dark', rng = random(468);
  const pitch = 8.6;
  c.add(group(portrait.map((value, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    // Index by lightness in dark mode and by ink density in light mode.
    const fill = value === null ? c.s[0] : theme.portrait[dark ? value : 6 - value];
    return square(38.55 + x * pitch, 38.55 + y * pitch, 7.5, fill, 1.65,
      at(x * 13 + y * 12 + rng() * 110));
  }).join(''), 'id="portrait"'));

  const left = 430, width = 812;
  c.add(animate(icon('github', left, 36, 31, theme.text) +
    c.text('@' + username, left + 45, 60, 25, { weight: 700, max: 615 }), 100));
  c.add(repeat(5, i => square(1118 + i * 26, 41, 20, c.s[i], 4, at(250 + i * 110))));

  const step = label.length < 6 ? 7 : 6;
  const nameWidth = step * (label.length - 1) + 5;
  const cols = Math.max(26, nameWidth);
  const cell = width / cols, rowCount = Math.max(7, Math.floor(221 / cell));
  const top = 190 - (cell * rowCount) / 2;
  const offset = Math.floor((cols - nameWidth) / 2), vOffset = Math.floor((rowCount - 7) / 2);
  const side = cell * .864, pad = (cell - side) / 2;
  c.defs += `<linearGradient id="ink" x1="0" x2="0.35" y1="0" y2="1">
<stop stop-color="${dark ? c.s[4] : c.s[3]}"/><stop offset="1" stop-color="${dark ? c.s[3] : c.s[4]}"/></linearGradient>
<linearGradient id="gleam"><stop stop-color="${theme.card}" stop-opacity="0"/>
<stop offset=".5" stop-color="#FFF1DA" stop-opacity=".85"/><stop offset="1" stop-color="#FFF1DA" stop-opacity="0"/></linearGradient>`;
  let base = '', noise = '', lit = '', clip = '';
  for (let x = 0; x < cols; x++) for (let y = 0; y < rowCount; y++) {
    const px = left + x * cell + pad, py = top + y * cell + pad;
    const tile = (color, attrs = '') => square(px, py, side, color, side * .17, attrs);
    const col = x - offset, ch = label[Math.floor(col / step)], bit = col % step;
    const on = ch && bit < 5 && (letters[ch][y - vOffset] & (16 >> bit));
    base += tile(c.s[0]);
    const level = Math.floor(rng() ** 2 * 5);
    if (level) noise += tile(c.s[level]);
    if (on) {
      lit += tile('inherit', at(355 + x * 1240 / cols + y * 19));
      clip += tile('black');
    }
  }
  c.defs += `<clipPath id="name">${clip}</clipPath>`;
  c.add(base, group(noise, 'class="noise"'), group(lit, 'fill="url(#ink)"'),
    group(rect(left, num(top - 3), 255, 230, 'url(#gleam)', 0, ' class="shine"'), 'clip-path="url(#name)"'));
  c.add(animate(c.text(role, left, 344, 29, { max: width, weight: 700 }), 740),
    animate(icon('pin', left, 362, 26, c.accent) +
      c.text(location, left + 38, 383, 24, { max: width - 40, color: theme.secondary }), 920));
  return c;
}
