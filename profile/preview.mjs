import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { here, readJSON } from './data.mjs';
import { esc } from './svg.mjs';

// The same HTML works over localhost and from a file, with zero network requests.
async function page() {
  const { username, links } = await readJSON('config.json');
  const readme = await readFile(here('../README.md'), 'utf8');
  const sections = [];
  for (const mode of ['light', 'dark']) {
    let html = readme.replace(/<source[^>]+>\n?/g, '').replaceAll('href="./profile/config.json"', 'href="#configure"');
    for (const [, path, id] of html.matchAll(/src="(\.\/profile\/cards\/([a-z0-9-]+)-light\.svg)"/g)) {
      const file = await readFile(here(`cards/${id}-${mode}.svg`));
      const src = 'data:image/svg+xml;base64,' + file.toString('base64');
      html = html.replace('<img src="' + path + '"',
        `<source media="(prefers-reduced-motion: reduce)" srcset="${src}#still"><img src="${src}"`);
    }
    sections.push(`<section class="${mode}" aria-label="${mode} theme"><div class="readme">
      <h2>${esc(username)} <span>/</span> README.md <small>${mode}</small></h2>
      ${html}</div></section>`);
  }
  const setup = links.some(l => !l.url.trim()) ?
    '<aside id="configure">To activate a link, enter its URL or email address in <code>profile/config.json</code> and run <code>npm run render</code>.</aside>' : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(username)} · README preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;font:14px/1.5 system-ui,sans-serif;background:#f6f8fa;color:#1f2328}
header,nav,h2{display:flex;align-items:center}
header{position:sticky;z-index:1;top:0;padding:13px max(16px,calc((100vw - 880px)/2));background:#fff;border-bottom:1px solid #d1d9e0;justify-content:space-between}
header b{font-size:15px;letter-spacing:-.3px}
header b::before{content:"";display:inline-block;background:#e1141a;width:10px;height:10px;border-radius:2px;margin-right:10px}
nav{background:#eff2f5;border:1px solid #d1d9e0;padding:3px;border-radius:9px}
label{cursor:pointer;padding:4px 16px;font-weight:600;font-size:13px;border-radius:6px;color:#59636e}
input{position:absolute;width:1px;height:1px;opacity:0}
#light:checked~header [for=light],#dark:checked~header [for=dark],#both:checked~header [for=both]{color:#fff;background:#25292e}
#light:focus-visible~header [for=light],#dark:focus-visible~header [for=dark],#both:focus-visible~header [for=both]{outline:3px solid #0969da}
#light:checked~main .dark,#dark:checked~main .light{display:none}
section{padding:26px 16px 38px;--paper:#fff;--line:#d1d9e0;--muted:#59636e;background:var(--paper)}
section.dark{--paper:#0d1117;--line:#3d444d;--muted:#9198a1;color:#f0f6fc}
.readme{max-width:882px;margin:auto;border:1px solid var(--line);border-radius:8px;padding:20px 24px 24px}
h2{font:600 13px ui-monospace,monospace;margin:0 0 20px;gap:8px}
h2 span,small{color:var(--muted)}
small{margin-left:auto;font-size:12px}
p{margin:0 0 13px;line-height:0;font-size:0}
p:last-child{margin:0}
img{vertical-align:middle;max-width:100%;height:auto}
picture+picture img,a+a img{margin-left:2%}
aside{padding:24px;text-align:center;line-height:1.75}
@media(max-width:640px){section{padding:14px 6px}.readme{padding:12px 8px}p{margin-bottom:7px}label{padding:4px 10px}header b{font-size:13px}h2{font-size:11px;margin-bottom:12px}}
</style></head>
<body>
<input id="light" type="radio" name="theme"><input id="dark" type="radio" name="theme"><input id="both" type="radio" name="theme" checked>
<header><b>README preview</b><nav aria-label="Theme"><label for="light">Light</label><label for="dark">Dark</label><label for="both">Both</label></nav></header>
<main>${sections.join('\n')}</main>${setup}</body></html>`;
}

if (process.argv.includes('--export')) {
  await mkdir(here('data/'), { recursive: true });
  await writeFile(here('data/preview.html'), await page());
  console.log('Saved profile/data/preview.html');
} else {
  const port = Number(process.env.PORT ?? 4173);
  const server = createServer(async (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method) || !['/', '/index.html'].includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const html = await page();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html);
    } catch (error) {
      console.error(error);
      res.writeHead(500).end('Render the cards first with npm run render.');
    }
  });
  server.listen(port, '127.0.0.1', () => console.log(`Preview at http://127.0.0.1:${server.address().port}/`));
}
