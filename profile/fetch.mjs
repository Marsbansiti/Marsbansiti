import { mkdir, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { here, readJSON, verifyData, windowFor } from './data.mjs';

const languageFields = `
  edges { size node { name } }
  pageInfo { hasNextPage endCursor }
`;
export const activityQuery = `query Activity($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;
export const repoQuery = `query Repositories($login: String!, $after: String) {
  user(login: $login) {
    repositories(first: 50, after: $after, privacy: PUBLIC, ownerAffiliations: [OWNER],
                 orderBy: {field: NAME, direction: ASC}) {
      totalCount
      nodes {
        id isFork stargazerCount
        languages(first: 100) { ${languageFields} }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;
export const languagesQuery = `query Languages($id: ID!, $after: String!) {
  node(id: $id) { ... on Repository { languages(first: 100, after: $after) { ${languageFields} } } }
}`;

function client(token) {
  return async (query, variables) => {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'profile-cards'
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(45_000)
    });
    if (!response.ok) throw Error(`GitHub GraphQL request failed (HTTP ${response.status})`);
    const result = await response.json();
    if (result.errors?.length) throw Error(result.errors.map(e => e.message).join('\n'));
    return result.data;
  };
}

function next(connection) {
  const { hasNextPage, endCursor } = connection.pageInfo;
  if (hasNextPage && !endCursor) throw Error('Missing GitHub pagination cursor');
  return hasNextPage ? endCursor : null;
}

export async function collect(login, request, now = new Date()) {
  const { from, to } = windowFor(now);
  const { user } = await request(activityQuery, { login, from: from + 'T00:00:00Z', to: now.toISOString() });
  if (!user) throw Error(`No GitHub user ${login}`);
  const c = user.contributionsCollection;
  const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  const days = c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
    .filter(d => d.date >= from && d.date <= to)
    .map(d => [d.date, d.contributionCount, levels.indexOf(d.contributionLevel)]);
  const stats = {
    commits: c.totalCommitContributions, prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions, stars: 0, repos: 0, followers: user.followers.totalCount
  };
  const languages = new Map(), seen = new Set();
  let after = null;
  do {
    const page = (await request(repoQuery, { login, after })).user.repositories;
    stats.repos = page.totalCount;
    for (const repo of page.nodes) {
      if (seen.has(repo.id)) throw Error('Repo list changed during pagination. Retry the fetch.');
      seen.add(repo.id);
      stats.stars += repo.stargazerCount;
      if (repo.isFork) continue;
      let lang = repo.languages;
      for (;;) {
        for (const { size, node: { name } } of lang.edges) {
          languages.set(name, (languages.get(name) ?? 0) + size);
        }
        const cursor = next(lang);
        if (!cursor) break;
        lang = (await request(languagesQuery, { id: repo.id, after: cursor })).node.languages;
      }
    }
    after = next(page);
  } while (after);
  if (stats.repos !== seen.size) throw Error('Incomplete GitHub repository list');
  return verifyData({
    login: user.login, source: 'GitHub GraphQL', from, to, stats,
    languages: Object.fromEntries(languages),
    calendar: { total: c.contributionCalendar.totalContributions, days }
  });
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN. Skipping fetch. Render will use the saved snapshot or labeled sample data.');
    return;
  }
  const { username } = await readJSON('config.json');
  const data = await collect(username, client(token));
  await mkdir(here('data/'), { recursive: true });
  const temp = here(`data/github-${process.pid}.tmp`);
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n');
  await rename(temp, here('data/github.json'));
  console.log(`Updated @${username} through ${data.to}.`);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
