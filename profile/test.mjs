import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { activityQuery, collect, languagesQuery, repoQuery } from './fetch.mjs';
import { addDays, here, loadData, percent, readJSON, splitLanguages, streaks, verifyData, windowFor } from './data.mjs';
import { linkCard, messageHash } from './sections.mjs';

test('no token is a successful skip', () => {
  const output = execFileSync(process.execPath, [fileURLToPath(here('fetch.mjs'))],
    { env: { ...process.env, GITHUB_TOKEN: '' }, encoding: 'utf8' });
  assert.match(output, /Skipping fetch/);
});

test('both repository and language pages are collected, excluding fork bytes', async () => {
  const now = new Date('2024-12-31T12:00:00Z'), { from } = windowFor(now);
  assert.equal(from, '2024-01-02');
  const contributionDays = Array.from({ length: 365 }, (_, i) => ({
    date: addDays(from, i), contributionCount: i === 100 ? 1 : 0,
    contributionLevel: i === 100 ? 'FIRST_QUARTILE' : 'NONE'
  }));
  const pageInfo = endCursor => ({ endCursor, hasNextPage: !!endCursor });
  const languages = (name, size, cursor = null) =>
    ({ edges: [{ node: { name }, size }], pageInfo: pageInfo(cursor) });
  const repo = (id, name, size, isFork = false) => ({
    id, isFork, stargazerCount: 1, languages: languages(name, size, id === 'a' ? 'more' : null)
  });
  const calls = [];
  const data = await collect('someone', async (query, vars) => {
    calls.push(query);
    if (query === activityQuery) {
      assert.equal(vars.from, from + 'T00:00:00Z');
      return { user: { login: vars.login, followers: { totalCount: 0 }, contributionsCollection: {
        totalCommitContributions: 1, totalIssueContributions: 0, totalPullRequestContributions: 0,
        contributionCalendar: { totalContributions: 1, weeks: [{ contributionDays }] }
      } } };
    }
    if (query === languagesQuery) {
      assert.deepEqual(vars, { id: 'a', after: 'more' });
      return { node: { languages: languages('Rust', 3) } };
    }
    assert.equal(query, repoQuery);
    if (vars.after) assert.equal(vars.after, 'next');
    return { user: { repositories: {
      totalCount: 3, nodes: vars.after ? [repo('c', 'Python', 2)] :
        [repo('a', 'Python', 7), repo('b', 'Go', 120, true)], pageInfo: pageInfo(vars.after ? null : 'next')
    } } };
  }, now);
  assert.deepEqual(calls, [activityQuery, repoQuery, languagesQuery, repoQuery]);
  assert.deepEqual(data.languages, { Python: 9, Rust: 3 });
  assert.deepEqual(data.stats, { commits: 1, issues: 0, prs: 0, stars: 3, repos: 3, followers: 0 });
  assert.equal(data.calendar.days[58][0], '2024-02-29');
  assert.equal(data.calendar.total, 1);
});

test('missing data is labeled and corrupt data never becomes fabricated zeros', async () => {
  const d = await loadData('test', 'data/nonexistent-for-tests.json');
  assert.equal(d.sample, true);
  assert.equal(d.calendar.days.length, 365);
  const bad = structuredClone(d);
  bad.calendar.days.splice(14, 1);
  assert.throws(() => verifyData(bad), /calendar/);
  assert.throws(() => verifyData({ ...d, stats: { ...d.stats, commits: -1 } }), /commits/);
});

test('streaks cover empty runs, ties, grace today, and an unbroken year', () => {
  const calc = ns => streaks(ns.map((n, i) => [i, n]));
  assert.deepEqual(calc([0, 0]), { current: [], longest: [] });
  assert.deepEqual(calc([1, 2, 0, 1, 1, 0]), { current: [3, 4], longest: [3, 4] });
  assert.deepEqual(calc([1, 0, 0]), { current: [], longest: [0] });
  assert.deepEqual(calc([1, 0, 1, 2]), { current: [2, 3], longest: [2, 3] });
  assert.equal(calc(Array(365).fill(1)).longest.length, 365);
});

test('percentages allocate 100 squares, even for many tiny languages', () => {
  assert.deepEqual(splitLanguages({}), []);
  assert.deepEqual(splitLanguages({ A: 1, B: 1, C: 1 }).map(p => p.cells), [34, 33, 33]);
  assert.equal(percent(0.004), '<0.01%');
  for (let count = 1; count <= 20; count++) {
    const bytes = Object.fromEntries(Array.from({ length: count }, (_, i) => ['x' + i, 2 ** i]));
    const parts = splitLanguages(bytes);
    assert.equal(parts.reduce((n, p) => n + p.cells, 0), 100);
    assert.equal(parts.reduce((n, p) => n + p.bytes, 0), 2 ** count - 1);
    assert(parts.length <= 6);
  }
});

test('hash depends on the message and email activates only when configured', async () => {
  assert.match(messageHash('hello'), /^[a-f0-9]{7}$/);
  assert.notEqual(messageHash('hello'), messageHash('goodbye'));
  const { colors } = await readJSON('config.json');
  const button = url => linkCard({ icon: 'email', label: 'Email', url }, 0, colors.light);
  assert.equal(button('').href, './profile/config.json');
  assert.equal(button('me@example.org').href, 'mailto:me@example.org');
  assert.equal(button('mailto:me@example.org').href, 'mailto:me@example.org');
});
