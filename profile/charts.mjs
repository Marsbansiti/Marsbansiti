import { pretty, percent, splitLanguages, streaks } from './data.mjs';
import { Card, animate, at, edge, opacity, rect, repeat, square } from './svg.mjs';

const fullDate = date => new Date(date).toLocaleDateString('en-US',
  { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
function span(start, end) {
  if (start === end) return fullDate(end);
  const a = start.slice(0, 4) === end.slice(0, 4) ? fullDate(start).split(',')[0] : fullDate(start);
  return a + ' – ' + fullDate(end);
}
const withSource = (d, alt) => (d.sample ? 'Sample data · ' : '') + alt;
const wide = 630, high = 396;

export function stats(data, theme) {
  const values = ['commits', 'prs', 'issues', 'stars', 'repos'].map(k => data.stats[k]);
  const labels = ['Commits', 'PRs', 'Issues', 'Stars', 'Repos'];
  const c = new Card('stats', wide, high, withSource(data,
    `Last 365 days · ${values[0]} commits, ${values[1]} PRs, ${values[2]} issues. ${values[3]} ${values[3] === 1 ? 'star' : 'stars'} on ${values[4]} public repositories.`), theme);
  c.title('stats', 'GitHub stats');
  if (data.sample) c.note('Sample data');
  const logMax = Math.log1p(Math.max(1, ...values)), rows = 10, step = 18, bottom = 298;
  values.forEach((value, i) => {
    const middle = 83 + i * 116;
    const blocks = value === 0 ? 0 : Math.max(1, Math.round(rows * Math.log1p(value) / logMax));
    for (let y = 0; y < rows; y++) {
      const colY = bottom - (y + 1) * step;
      for (let x = 0; x < 4; x++) {
        const colX = middle - 34.5 + x * step;
        if (y < blocks || y >= blocks + 2) c.add(square(colX, colY, 15, c.s[0], 3, opacity(.65)));
        if (y < blocks) {
          const level = Math.min(4, 2 + Math.floor(2.7 * (y + .5) / blocks));
          c.add(square(colX, colY, 15, c.s[level], 3, at(175 + i * 142 + y * 84 + x * 23, 'drop')));
        }
      }
    }
    const valueY = bottom - blocks * step - (value === 0 ? 8 : 10);
    const label = pretty(value);
    c.add(animate(c.text(label, middle, valueY, 30, { anchor: 'middle', weight: 700, max: 104 }),
      280 + i * 142 + blocks * 84));
    c.add(animate(c.text(labels[i], middle, 327, 22, { anchor: 'middle', weight: 700 }), 170 + i * 128));
  });
  const caption = (x1, x2, text) => {
    const mid = (x1 + x2) / 2, pad = 13 + text.length * 5.7;
    return rect(x1, 359, mid - pad - x1, 2, theme.border) +
      rect(mid + pad, 359, x2 - mid - pad, 2, theme.border) +
      c.text(text, mid, 366, 18, { color: theme.secondary, anchor: 'middle' });
  };
  c.add(animate(caption(36, 363, '365 days') + caption(389, 594, 'Total'), 720));
  return c;
}

export function languageColors(data, theme) {
  const parts = splitLanguages(data.languages);
  const colors = [theme.squares[3], theme.squares[4], theme.squares[2], theme.text,
    theme.secondary, theme.squares[1]];
  return Object.fromEntries(parts.map(({ name }, i) => [name, colors[i]]));
}

export function languages(data, theme) {
  const parts = splitLanguages(data.languages), colors = languageColors(data, theme);
  const alt = parts.length ? parts.map(p => p.name + ' ' + percent(p.percent)).join(', ') : 'No language data';
  const c = new Card('languages', wide, high, withSource(data, 'Languages by bytes · ' + alt), theme);
  c.title('language', 'Languages');
  c.note(data.sample ? 'Sample data' : '1 square = 1%');
  const cells = parts.flatMap(p => Array(p.cells).fill(colors[p.name]));
  c.add(`<g id="percent-grid">${repeat(100, i => {
    const x = 36 + (i % 10) * 27, y = 93 + Math.floor(i / 10) * 27;
    return square(x, y, 23.5, cells[i] ?? c.s[0], 4.2, at(165 + i * 15));
  })}</g>`);
  const spacing = Math.min(49, 259 / Math.max(1, parts.length));
  if (!parts.length) c.add(animate(c.text('No code detected', 336, 230, 22, { color: theme.secondary }), 500));
  parts.forEach((part, i) => {
    const y = 226 + (i - (parts.length - 1) / 2) * spacing;
    c.add(animate(square(337, y - 9, 18, colors[part.name], 3.8) +
      c.text(part.name, 369, y + 7, 21, { max: 136 }) +
      c.text(percent(part.percent), 596, y + 7, 21, { color: theme.secondary, max: 82, anchor: 'end' }),
    275 + 183 * i));
  });
  return c;
}

export function streak(data, theme) {
  const { days, total } = data.calendar;
  const { current, longest } = streaks(days);
  const runDates = run => run.length ? span(run[0], run.at(-1)) : 'As of ' + fullDate(data.to);
  const range = span(data.from, data.to);
  const c = new Card('streak', 1280, 328, withSource(data,
    `${pretty(total)} contributions, ${range}. Current streak: ${current.length} days. Longest streak: ${longest.length} days, ${runDates(longest)}.`), theme);
  c.title('activity', 'Activity');
  if (data.sample) c.note('Sample data', 861);
  const offset = new Date(data.from).getUTCDay(), columns = Math.ceil((days.length + offset) / 7);
  const x = 88, y = 125, step = 778 / columns, side = step - 2.25;
  const active = new Map(longest.map((date, i) => [date, i]));
  const glow = (x, y, side, attrs) =>
    square(x, y, side, c.s[3], 2.5, edge(theme.text, 1.65) + attrs);
  ['Mon','Wed','Fri'].forEach((label, i) => c.add(animate(c.text(label, 36, y + step * (i * 2 + 1) + 12,
    18, { color: theme.secondary }), 160 + i * 100)));
  let month = '', previous = -5, dots = '', lit = '';
  for (const [i, [date, , level]] of days.entries()) {
    const col = Math.floor((i + offset) / 7), row = (i + offset) % 7;
    const px = x + col * step, py = y + row * step;
    const m = date.slice(0, 7);
    if (m !== month && (i > 0 || Number(date.slice(-2)) <= 10)) {
      if (col - previous >= 3 && col < columns - 2) {
        const label = new Date(date).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
        c.add(animate(c.text(label, px, 108, 18, { color: theme.secondary }), 115 + col * 16));
        previous = col;
      }
    }
    month = m;
    dots += square(px, py, side, c.s[level], 2.5, at(100 + col * 17 + row * 12));
    if (active.has(date)) {
      lit += glow(px, py, side, at(1410 + active.get(date) * Math.min(118, 650 / longest.length), 'light'));
    }
  }
  c.add(`<g id="year">${dots}</g><g id="longest">${lit}</g>`);
  c.add(animate(glow(37, 271, 16, '') + c.text('Longest streak', 66, 286, 19, { color: theme.secondary }), 780));
  c.add(animate(c.text('Less', 634, 286, 19, { anchor: 'end', color: theme.secondary }) +
    repeat(5, i => square(649 + i * 28, 268, 21, c.s[i], 4)) +
    c.text('More', 799, 286, 19, { color: theme.secondary }), 580));
  c.add(rect(898, 35, 2, 258, theme.border, 1, at(260, 'draw')));
  const items = [[total, 'Contributions', range], [current.length, 'Current streak', runDates(current)],
    [longest.length, 'Longest streak', runDates(longest)]];
  items.forEach(([n, name, dates], i) => {
    const top = 60 + i * 94;
    c.add(animate(c.text(name, 935, top, 23, { weight: 700 }) +
      c.text(pretty(n), 1243, top + 2, 34, { color: c.accent, weight: 700, anchor: 'end', max: 103 }) +
      c.text(dates, 935, top + 32, 19.5, { color: theme.secondary, max: 309 }), 460 + i * 480));
  });
  return c;
}
