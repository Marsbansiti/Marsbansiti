import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import sharp from 'sharp';
import { here, readJSON } from './data.mjs';

const config = await readJSON('config.json');
const readme = await readFile(here('../README.md'), 'utf8');
const readmeCards = [...readme.matchAll(/<picture>([\s\S]*?)<\/picture>/g)].map(m => m[1]);
const files = (await readdir(here('cards/'))).filter(f => f.endsWith('.svg')).sort();
const expected = new Set();
const allowed = new Set(['svg', 'title', 'defs', 'style', 'linearGradient', 'stop', 'clipPath', 'g', 'rect', 'path', 'text']);
const dataCards = new Set(['stats', 'languages', 'streak']);
const sampleCards = new Set();
const count = (svg, id) => (svg.match(new RegExp(`<g id="${id}">([\\s\\S]*?)</g>`))?.[1].match(/<rect /g) ?? []).length;
assert.equal(readmeCards.length, 12 + config.links.length);
assert.equal((readme.match(/<a href="[^"]+"><picture>/g) ?? []).length, config.projects.length + config.links.length);

for (const picture of readmeCards) {
  const [, id, width, alt] = picture.match(/<img src="\.\/profile\/cards\/([a-z0-9-]+)-light\.svg" width="(\d+)%" alt="([^"]+)">/) ?? [];
  assert(id && alt?.trim(), 'Missing image or alt text');
  const percent = id.startsWith('link-') ? '23' : /^(stats|languages|project-\d+)$/.test(id) ? '49' : '100';
  assert.equal(width, percent);
  for (const mode of ['light', 'dark']) {
    const filename = `${id}-${mode}.svg`;
    expected.add(filename);
    assert(picture.includes(`media="(prefers-color-scheme: ${mode})" srcset="./profile/cards/${filename}"`));
    assert(picture.includes(`${filename}#still`));
    const svg = await readFile(here('cards/' + filename), 'utf8');
    assert(svg.includes(`<title id="title">${alt}</title>`));
    assert(!/"NaN"|"undefined"|@import|:hover|<!DOCTYPE/i.test(svg), filename);
    const parser = new SaxesParser({ xmlns: true }), ids = new Set();
    let w, h, fontCount = 0;
    parser.on('opentag', tag => {
      assert.equal(tag.uri, 'http://www.w3.org/2000/svg');
      assert(allowed.has(tag.name), `Unsafe SVG element in ${filename}: ${tag.name}`);
      for (const key of Object.keys(tag.attributes)) assert(!/^(on|.*href)/i.test(key), key);
      const attr = key => tag.attributes[key]?.value;
      if (attr('id')) {
        assert(!ids.has(attr('id')), 'Duplicate id');
        ids.add(attr('id'));
      }
      if (tag.name === 'svg') {
        w = +attr('width'); h = +attr('height');
        assert.equal(w, { 100: 1280, 49: 630, 23: 294 }[width]);
        assert.equal(attr('viewBox'), `0 0 ${w} ${h}`);
        if (id === 'header') assert.equal(h, 420);
      }
      if (tag.name === 'rect' && attr('class') !== 'shine') {
        const x = +attr('x'), y = +attr('y'), rw = +attr('width'), rh = +attr('height');
        assert(x >= 0 && y >= 0 && rw > 0 && rh > 0 && x + rw <= w + .1 && y + rh <= h + .1,
          `Rect outside ${filename}: ${x}, ${y}, ${rw}, ${rh}`);
      }
    });
    parser.write(svg).close();
    for (const [, url] of svg.matchAll(/url\(([^)]+)\)/g)) {
      if (url.startsWith('#')) assert(ids.has(url.slice(1)), 'Unknown fragment');
      else {
        const prefix = 'data:font/woff2;base64,';
        assert(url.startsWith(prefix), `External reference in ${filename}`);
        const font = Buffer.from(url.slice(prefix.length), 'base64');
        assert.equal(font.toString('ascii', 0, 4), 'wOF2');
        assert.equal(font.readUInt32BE(8), font.length);
        fontCount++;
      }
    }
    assert(fontCount && svg.includes("font-family:'JetBrains Mono'"));
    assert(svg.includes('@keyframes') && svg.includes('12s') && svg.includes('infinite both'));
    assert(svg.includes('prefers-reduced-motion:reduce') && svg.includes('#still:target'));
    if (svg.includes('Sample data')) {
      assert(dataCards.has(id));
      assert(svg.includes('>Sample data</text>'));
      sampleCards.add(filename);
    }
    if (id === 'header') assert.equal(count(svg, 'portrait'), 1600);
    if (id === 'languages') assert.equal(count(svg, 'percent-grid'), 100);
    if (id === 'streak') assert.equal(count(svg, 'year'), 365);
    // Decode and paint the static fallback using a second SVG parser.
    await sharp(Buffer.from(svg)).resize({ width: Math.min(380, w) }).png().toBuffer();
  }
}
assert.deepEqual(files, [...expected].sort());
assert(sampleCards.size === 0 || sampleCards.size === 6, 'Inconsistent sample labels');
console.log(`Validated ${files.length} SVGs and ${readmeCards.length} README pictures. Sample labels: ${sampleCards.size}.`);
