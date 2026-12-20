import { readFile } from 'node:fs/promises';

export const here = file => new URL(file, import.meta.url);
export const readJSON = async file => JSON.parse(await readFile(here(file), 'utf8'));
export const iso = date => date.toISOString().slice(0, 10);
export const addDays = (date, count) => iso(new Date(Date.parse(date) + count * 86_400_000));
export const windowFor = now => ({ from: addDays(iso(now), -364), to: iso(now) });
export const pretty = value => value.toLocaleString('en-US');

export function verifyData(data) {
  const count = n => Number.isSafeInteger(n) && n >= 0;
  for (const key of ['commits', 'prs', 'issues', 'repos', 'stars', 'followers']) {
    if (!count(data.stats[key])) throw Error(`Missing or invalid statistic: ${key}`);
  }
  if (!Object.values(data.languages).every(count)) throw Error('Invalid language byte counts');
  const { days, total } = data.calendar;
  // A row is [UTC date, contribution count, GitHub quartile 0..4].
  if (days.length !== 365 || days.at(-1)[0] !== data.to ||
      days.some(([date, n, level], i) => date !== addDays(data.from, i) ||
        !count(n) || !count(level) || level > 4 || (level === 0) !== (n === 0)) ||
      days.reduce((sum, day) => sum + day[1], 0) !== total) {
    throw Error('Incomplete or inconsistent GitHub calendar');
  }
  return data;
}

export async function loadData(login, file = 'data/github.json') {
  try {
    const data = await readJSON(file);
    if (data.login.toLowerCase() === login.toLowerCase()) return verifyData({ ...data, sample: false });
    console.warn('Cached data belongs to another account. Run npm run fetch to refresh it.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  // Frozen public example. Missing days in this compact fixture are zero days.
  const { activeDays, ...fixture } = await readJSON('sample.json');
  const active = new Map(activeDays.map(row => [row[0], row]));
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = addDays(fixture.from, i);
    return active.get(date) ?? [date, 0, 0];
  });
  const total = days.reduce((sum, day) => sum + day[1], 0);
  return verifyData({ ...fixture, sample: true, calendar: { total, days } });
}

// Ties show the latest run. A day without activity today doesn't end yesterday's run yet.
export function streaks(days) {
  let run = [], current = [], longest = [];
  for (const [i, [date, n]] of days.entries()) {
    if (n > 0) {
      run.push(date);
      if (run.length >= longest.length) longest = run;
    } else {
      run = [];
    }
    if (i !== days.length - 1 || n > 0) current = run;
  }
  return { current, longest };
}

// Largest remainders keep the sum exactly 100 without inventing a cell for tiny shares.
export function splitLanguages(bytes) {
  const sorted = Object.entries(bytes).filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'));
  if (!sorted.length) return [];
  const sum = entries => entries.reduce((acc, [, n]) => acc + n, 0);
  const total = sum(sorted);
  if (sorted.length > 6) sorted.push(['Other', sum(sorted.splice(5))]);
  const parts = sorted.map(([name, n]) => ({
    name, bytes: n, percent: 100 * n / total, cells: Math.floor(100 * n / total)
  }));
  const remaining = 100 - parts.reduce((acc, p) => acc + p.cells, 0);
  const rank = parts.slice().sort((a, b) => (b.percent - b.cells) - (a.percent - a.cells));
  for (let i = 0; i < remaining; i++) rank[i].cells++;
  return parts;
}

export function percent(n) {
  return n > 0 && n < 0.01 ? '<0.01%' : `${Number(n.toFixed(2))}%`;
}

export function relativeDate(date, today) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return date;
  const age = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  if (age === 0) return 'today';
  if (age === 1) return 'yesterday';
  if (age > 1 && age < 7) return 'this week';
  if (date.slice(0, 7) === addDays(today.slice(0, 8) + '01', -1).slice(0, 7)) return 'last month';
  return new Date(date).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
