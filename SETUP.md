# Mars Bansiti’s GitHub profile

The rendered profile is in `README.md`. Edit **`profile/config.json`** for the name, role, location, About log, tools, projects, links, portrait crop and colors. Running the renderer replaces the README and generated cards.

## Open the preview

Open the supplied `Marsbansiti-Preview.html` directly for a standalone preview. Light, Dark and Both select the theme at an 832-pixel desktop content width. Narrow screens scale down to fit. The preview honors reduced motion.

For a local server, use Node.js 24 and run these commands from the directory containing `package.json`.

```sh
npm ci
npm run preview
```

Open [the local preview](http://127.0.0.1:4173/). Leave the terminal running. To change the port, set the `PORT` environment variable. After an edit, run `npm run render` and reload the preview. To regenerate the standalone page, run `npm run preview -- --export`. It writes `profile/data/preview.html`.

## Personalize the profile

- Set the Email entry’s `url` to the email address you want public. A blank entry links to setup. Delete the entry to hide that button. The renderer accepts up to four links.
- Use one to eight letters A–Z for the pixel name. Choose up to 16 tools. The `icon` values are Simple Icons slugs. Unavailable icons use line art.
- Keep four projects, with two or three tags each. Available `art` values include `bot`, `lotus`, `case`, `paint` and `code`.
- Put the newest About entry first. ISO dates turn into relative labels near the current date. Other date labels display verbatim. Each seven-character hash comes from its message. These are personal milestones, separate from the Git history.
- The supplied [GitHub avatar](https://avatars.githubusercontent.com/u/194808391?v=4) is stored locally. For another photo, set `photo.file` relative to `profile/`, then remove the old `crop` and `outline`. Sharp can crop automatically, or use `left`, `top` and `size` in pixels. The optional outline is an SVG path in a 100 × 100 coordinate system covering that crop. A transparent background also works.

## Refresh and verify

```sh
npm run fetch
npm run render
npm test
```

With `GITHUB_TOKEN` set in the environment, the fetcher reads GitHub GraphQL and saves `profile/data/github.json`. A missing token leaves any previous snapshot intact. Without a matching snapshot the renderer uses the dated example in `profile/sample.json` and prints **Sample data** on each affected card. Keep the token out of configuration and source control.

The ZIP includes an ignored public snapshot for the first local render. It covers December 21, 2025 through December 20, 2026 UTC. The snapshot uses the [public calendar](https://github.com/users/Marsbansiti/contributions), [profile](https://api.github.com/users/Marsbansiti), [repositories](https://api.github.com/users/Marsbansiti/repos?per_page=100), each repository’s language endpoint and GitHub’s public author searches for [commits](https://api.github.com/search/commits?q=author%3AMarsbansiti%20is%3Apublic%20author-date%3A2025-12-21..2026-12-20), [pull requests](https://api.github.com/search/issues?q=author%3AMarsbansiti%20is%3Apublic%20is%3Apr%20created%3A2025-12-21..2026-12-20) and [issues](https://api.github.com/search/issues?q=author%3AMarsbansiti%20is%3Apublic%20is%3Aissue%20created%3A2025-12-21..2026-12-20). GitHub’s contribution rules can give different totals from author searches on a subsequent GraphQL refresh.

| Card | Calculation |
| --- | --- |
| GitHub stats | Commits, PRs and issues span the trailing 365 UTC days. Stars and repository counts cover owned public repositories. Followers are saved in the cache. Tower heights use log(1 + count). |
| Languages | Bytes from owned public non-forks. The largest remainders distribute 100 cells. The legend retains smaller percentages. One large HTML project dominates the initial snapshot. |
| Activity | Each cell represents one day. Today may still be in progress, so a streak active yesterday is current until today ends. Ties for longest streak favor the latest run. |

## When you publish

Use the contents of the `Marsbansiti` directory at the root of your public `Marsbansiti/Marsbansiti` repository, including `.github` and `.gitignore`. See [GitHub’s profile README guide](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme). The separate `Marsbansiti.bundle` in the ZIP contains the original local commit if you want to preserve its history. You can clone that bundle into a fresh directory with `git clone Marsbansiti.bundle profile-from-history`. The ignored snapshot is only in the unpacked source folder.

The included workflow uses the built-in GitHub token. It runs daily at 03:17 UTC, on manual dispatch and on pushes affecting `profile/` outside `profile/cards/`. It validates the result and commits only changed cards and README content. The local preview and render commands never push.

JetBrains Mono subsets are embedded in each SVG. The font license is included in `profile/assets/JetBrainsMono-OFL.txt`. Logos come from [Simple Icons](https://simpleicons.org/) and custom line drawings.
