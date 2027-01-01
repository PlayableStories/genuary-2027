// Generates the homepage, the 31 day pages, the template demo page and the
// README table from data/entries.json. No dependencies: `node scripts/build.mjs`.
// Files you write yourself (sketch.js, style.css, assets) are never overwritten.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STATUSES = ['pending', 'in-progress', 'published'];
const STATUS_LABEL = { pending: 'Coming soon', 'in-progress': 'Work in progress', published: 'Published' };
const DISPLAY_TYPES = ['module', 'iframe', 'media'];
const CONTROLS = ['fullscreen', 'restart', 'playpause', 'save', 'hide-ui'];
const MONTH_DAYS = 31;

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const pad = (n) => String(n).padStart(2, '0');
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonForHtml = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
const isRemote = (path) => /^https?:\/\//.test(path);

function writeIfChanged(path, content) {
  const full = join(ROOT, path);
  if (existsSync(full) && readFileSync(full, 'utf8') === content) return 0;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  return 1;
}

function longDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

// "16 / 9", "16:9", 1.5 → a number the stylesheet can use for sizing.
function parseRatio(value) {
  if (value === undefined) return 1;
  const parts = String(value).split(/[/:]/).map(Number);
  const ratio = parts.length === 2 ? parts[0] / parts[1] : parts[0];
  return parts.length <= 2 && Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

// ---------------------------------------------------------------- validation

function validateEntry(entry, dir, label, needsThumbnail = true) {
  const errors = [];
  const fail = (message) => errors.push(`${label}: ${message}`);
  const local = (path) => isRemote(path) || existsSync(join(ROOT, dir, path));
  const display = entry.display || {};
  const type = display.type || 'module';

  for (const key of ['theme', 'credit', 'themeUrl']) if (!entry[key]) fail(`"${key}" is missing`);
  if (!STATUSES.includes(entry.status)) fail(`status "${entry.status}" must be one of: ${STATUSES.join(', ')}`);
  if (!Array.isArray(entry.technologies)) fail('"technologies" must be a list');
  if (!DISPLAY_TYPES.includes(type)) fail(`display.type "${type}" must be one of: ${DISPLAY_TYPES.join(', ')}`);
  if (parseRatio(display.aspectRatio) === null) fail(`display.aspectRatio "${display.aspectRatio}" should look like "16 / 9"`);
  if (display.fit && !['contained', 'full-bleed'].includes(display.fit)) fail('display.fit must be "contained" or "full-bleed"');
  for (const control of entry.controls || []) {
    if (!CONTROLS.includes(control)) fail(`control "${control}" must be one of: ${CONTROLS.join(', ')}`);
  }
  if (entry.thumbnail && !local(entry.thumbnail)) fail(`thumbnail ${dir}/${entry.thumbnail} does not exist`);

  if (entry.status === 'published') {
    if (needsThumbnail && !entry.thumbnail) fail('a published entry needs a thumbnail');
    if (type === 'media') {
      if (!(display.media || []).length) fail('display.media needs at least one image or video');
      for (const item of display.media || []) {
        if (!item.src || !local(item.src)) fail(`media file ${dir}/${item.src} does not exist`);
        if (!item.alt) fail(`media file ${item.src} needs "alt" text`);
      }
    } else {
      const src = display.src || (type === 'iframe' ? 'artwork.html' : 'sketch.js');
      if (!local(src)) fail(`artwork file ${dir}/${src} does not exist`);
    }
  }
  return errors;
}

function validateAll(entries) {
  const errors = [];
  const seen = new Set();
  for (const entry of entries) {
    const label = `Day ${entry.day}`;
    if (!Number.isInteger(entry.day) || entry.day < 1 || entry.day > MONTH_DAYS) {
      errors.push(`${label}: "day" must be a whole number from 1 to ${MONTH_DAYS}`);
      continue;
    }
    if (seen.has(entry.day)) errors.push(`${label}: appears more than once`);
    seen.add(entry.day);
    if (entry.date !== `2027-01-${pad(entry.day)}`) errors.push(`${label}: date should be 2027-01-${pad(entry.day)}`);
    errors.push(...validateEntry(entry, `days/${pad(entry.day)}`, label));
  }
  for (let day = 1; day <= MONTH_DAYS; day += 1) if (!seen.has(day)) errors.push(`Day ${day}: missing`);
  return errors;
}

// ------------------------------------------------------------- shared markup

const external = (url, label, className = '') =>
  `<a${className ? ` class="${className}"` : ''} href="${esc(url)}" rel="noopener">${esc(label)}</a>`;

function head({ site, root, title, description, url, image, imageAlt, largeImage, styles = [], noindex }) {
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(site.artist)}">
<meta name="theme-color" content="#f3f3f1">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(`${site.title}, ${site.artist}`)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:card" content="${largeImage ? 'summary_large_image' : 'summary'}">
<link rel="icon" href="${root}assets/images/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}assets/css/style.css">${styles.map((s) => `\n<link rel="stylesheet" href="${s}">`).join('')}
</head>`;
}

const defaultAlt = (entry) => entry.thumbnailAlt || `${entry.title || 'Untitled artwork'}, made for the theme “${entry.theme}”`;

// ------------------------------------------------------------------ homepage

function card(entry) {
  const nn = pad(entry.day);
  const published = entry.status === 'published';
  const thumbnail = isRemote(entry.thumbnail || '') ? entry.thumbnail : `days/${nn}/${entry.thumbnail}`;
  const face = published
    ? `<img src="${esc(thumbnail)}" alt="${esc(defaultAlt(entry))}" loading="lazy" decoding="async">`
    : `<span class="numeral" aria-hidden="true">${entry.day}</span>`;
  const state = entry.status === 'in-progress' ? '<span class="state">In progress</span>' : '';
  return `<li class="card card--${entry.status}" data-status="${entry.status}">
<a href="days/${nn}/">
<span class="tile">${face}${state}</span>
<span class="caption"><span class="day"><span class="visually-hidden">Day </span>${nn}</span>
<span class="theme">${esc(entry.theme)}</span>${entry.title ? `\n<span class="artwork-title">${esc(entry.title)}</span>` : ''}</span>
</a>
</li>`;
}

function homepage(site, entries) {
  const done = entries.filter((e) => e.status === 'published').length;
  const title = `${site.title}, ${site.artist}`;
  return `<!DOCTYPE html>
<html lang="en">
<!-- Generated by scripts/build.mjs from data/entries.json. Edit those, not this file. -->
${head({ site, root: '', title, description: site.intro, url: site.url, image: site.url + site.defaultImage, imageAlt: title, largeImage: true })}
<body class="home">
<a class="skip" href="#gallery">Skip to gallery</a>
<header class="masthead">
<h1>GENUARY <span>2027</span></h1>
<div class="masthead-row">
<p class="artist">${esc(site.artist)}</p>
<p class="intro">${esc(site.intro)}</p>
<nav class="links" aria-label="Project links">
${external(site.genuary, 'Official Genuary website')}
${external(site.repo, 'GitHub repository')}
</nav>
<p class="progress"><span class="count">${done} / ${MONTH_DAYS}</span> <span>completed</span></p>
</div>
</header>
<main id="gallery" tabindex="-1">
<div class="gallery-bar">
<h2>Gallery</h2>
<label class="filter" hidden><input type="checkbox" id="published-only"> Published only</label>
</div>
<p class="empty" role="status" hidden>Nothing published yet. Clear the filter to see all 31 themes.</p>
<ol class="grid" role="list">
${entries.map(card).join('\n')}
</ol>
</main>
<footer class="colophon">
<p>Themes by the ${external(site.genuary, 'Genuary')} contributors, credited on each page.</p>
<p>Artworks © ${esc(site.artist)}.</p>
</footer>
<script type="module" src="assets/js/gallery.js"></script>
</body>
</html>
`;
}

// --------------------------------------------------------------- entry pages

function creditHtml(entry) {
  let html = esc(entry.credit);
  for (const { label, url } of entry.creditLinks || []) html = html.replace(esc(label), () => external(url, label));
  return html;
}

function entryPage(site, entry, { root, path, label, number, nav, noindex }) {
  const published = entry.status === 'published';
  const display = { type: 'module', fit: 'contained', background: '', ...entry.display };
  const ratio = parseRatio(display.aspectRatio);
  const url = site.url + path;
  const name = published && entry.title ? entry.title : entry.theme;
  const title = `${name.replace(/\.$/, '')} (${label}), ${site.title}, ${site.artist}`;
  const description = entry.description
    || `${label} of ${site.title} by ${site.artist}. Theme: “${entry.theme}” Suggested by ${entry.credit}.`;
  const image = entry.thumbnail ? (isRemote(entry.thumbnail) ? entry.thumbnail : url + entry.thumbnail) : site.url + site.defaultImage;
  const source = `${site.repo}/tree/${site.branch}/${path.replace(/\/$/, '')}`;

  const config = {
    status: entry.status,
    label,
    title: entry.title || entry.theme,
    slug: `genuary-2027-${number}`,
    interactive: Boolean(entry.interactive),
    controls: entry.controls || null,
    seed: entry.seed ?? null,
    display: {
      type: display.type,
      src: display.src || (display.type === 'iframe' ? 'artwork.html' : 'sketch.js'),
      allow: display.allow || '',
      media: display.media || [],
    },
  };

  // Unfinished days show a picture where the artwork will go. ?preview replaces it.
  const placeholder = published ? ''
    : `<img class="placeholder" src="${root}assets/images/placeholders/${number}.png" width="1200" height="1200" alt="Placeholder for ${esc(label.toLowerCase())}. The artwork is not finished yet.">`;
  const stageStyle = [`--ratio: ${Number(ratio.toFixed(5))}`, display.background && `--stage-background: ${display.background}`]
    .filter(Boolean).join('; ');
  const stage = `<section class="stage-wrap stage-wrap--${display.fit}" id="stage-wrap" aria-label="Artwork" style="${esc(stageStyle)}">
<div class="stage stage--${display.type}" id="stage">${placeholder}</div>
<div class="controls" id="controls" role="group" aria-label="Artwork controls" hidden></div>
<p class="visually-hidden" id="announcer" role="status"></p>${published && entry.thumbnail ? `
<noscript><img class="fallback" src="${esc(entry.thumbnail)}" alt="${esc(defaultAlt(entry))}"></noscript>` : ''}
</section>`;

  const themeText = `${esc(entry.theme)}${entry.themeNote ? ` ${esc(entry.themeNote)}` : ''}`;
  const references = (entry.themeLinks || []).map((l) => external(l.url, l.label)).join(', ');
  const facts = [
    ['Date', `<time datetime="${entry.date}">${longDate(entry.date)}</time>`],
    published && entry.title && ['Theme', themeText],
    ['Theme by', creditHtml(entry)],
    references && ['Reference', references],
    entry.technologies.length && ['Made with', esc(entry.technologies.join(', '))],
    ['Links', `${external(source, 'Source code')}<br>${external(entry.themeUrl, 'Original Genuary theme')}`],
  ].filter(Boolean);

  const heading = `<h1>${esc(name)}</h1>${!published && entry.title ? `\n<p class="working-title">${esc(entry.title)}</p>` : ''}`;
  const themeNote = entry.themeNote && !(published && entry.title) ? `\n<p class="theme-note">${esc(entry.themeNote)}</p>` : '';
  const info = `<section class="info" aria-label="About this entry">
<div class="info-main">
${heading}${themeNote}${published ? '' : `\n<p class="status status--${entry.status}">${STATUS_LABEL[entry.status]}</p>`}${entry.description ? `\n<p class="description">${esc(entry.description)}</p>` : ''}${entry.statement ? `
<h2>Statement</h2>
${[].concat(entry.statement).map((p) => `<p>${esc(p)}</p>`).join('\n')}` : ''}${entry.instructions ? `
<h2>How to interact</h2>
<p>${esc(entry.instructions)}</p>` : ''}
</div>
<dl class="facts">
${facts.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('\n')}
</dl>
</section>`;

  return `<!DOCTYPE html>
<html lang="en">
<!-- Generated by scripts/build.mjs. Edit the metadata or sketch files, not this file. -->
${head({
    site, root, title, description, url, image, noindex,
    imageAlt: entry.thumbnail ? defaultAlt(entry) : `${site.title}, ${site.artist}`,
    largeImage: !entry.thumbnail,
    styles: ['style.css'],
  })}
<body class="entry entry--${entry.status}">
<a class="skip" href="#content">Skip to content</a>
<header class="entry-bar">
<a href="${root || './'}">Back to gallery</a>
<p>${esc(label)}${nav ? ` / ${MONTH_DAYS}` : ''}</p>
</header>
<main id="content" tabindex="-1">
${info}
${stage}
</main>
${nav || ''}
<script type="application/json" id="entry-data">${jsonForHtml(config)}</script>
<script type="module" src="${root}assets/js/entry.js"></script>
</body>
</html>
`;
}

function dayNav(entries, index) {
  const link = (entry, rel, text) => (entry
    ? `<a rel="${rel}" href="../${pad(entry.day)}/"><span>${text}</span> <strong>${pad(entry.day)}</strong> <em>${esc(entry.theme)}</em></a>`
    : '<span></span>');
  return `<nav class="day-nav" aria-label="Previous and next day">
${link(entries[index - 1], 'prev', 'Previous day')}
${link(entries[index + 1], 'next', 'Next day')}
</nav>`;
}

// -------------------------------------------------------------------- README

function readmeTable(site, entries) {
  const cell = (text) => String(text).replace(/\|/g, '\\|');
  const rows = entries.map((e) => {
    const nn = pad(e.day);
    const theme = [e.theme, e.themeNote].filter(Boolean).join(' ');
    return `| ${nn} | ${cell(theme)} | ${cell(e.title)} | ${e.status} | [Live](${site.url}days/${nn}/) | [Source](days/${nn}/) |`;
  });
  return ['| Day | Theme | Artwork | Status | Page | Code |', '| --- | --- | --- | --- | --- | --- |', ...rows].join('\n');
}

// --------------------------------------------------------------------- build

const SKETCH_STUB = `// Copy templates/entry/sketch.js here to start from a working example,
// or write your own. The README explains what the returned object can contain.

export default function create({ container }) {
  return {};
}
`;

export function build() {
  const site = JSON.parse(read('data/site.json'));
  const entries = JSON.parse(read('data/entries.json'));
  const template = JSON.parse(read('templates/entry/entry.json'));

  const errors = [...validateAll(entries), ...validateEntry(template, 'templates/entry', 'Template', false)];
  if (errors.length) throw new Error(`Nothing was written. Fix these first:\n  ${errors.join('\n  ')}`);
  entries.sort((a, b) => a.day - b.day);

  let changed = writeIfChanged('index.html', homepage(site, entries));
  entries.forEach((entry, index) => {
    const nn = pad(entry.day);
    const dir = `days/${nn}`;
    for (const [file, content] of [['sketch.js', SKETCH_STUB], ['style.css', `/* Styles for day ${nn} only. */\n`], ['assets/.gitkeep', '']]) {
      if (!existsSync(join(ROOT, dir, file))) changed += writeIfChanged(`${dir}/${file}`, content);
    }
    changed += writeIfChanged(`${dir}/index.html`, entryPage(site, entry, {
      root: '../../', path: `${dir}/`, label: `Day ${nn}`, number: nn, nav: dayNav(entries, index),
    }));
  });
  changed += writeIfChanged('templates/entry/index.html', entryPage(site, template, {
    root: '../../', path: 'templates/entry/', label: 'Template', number: 'template', noindex: true,
  }));

  const readme = read('README.md');
  const marked = /(<!-- entries:start -->)[\s\S]*(<!-- entries:end -->)/;
  if (!marked.test(readme)) throw new Error('README.md has lost its <!-- entries:start --> and <!-- entries:end --> markers.');
  changed += writeIfChanged('README.md', readme.replace(marked, (_, start, end) => `${start}\n${readmeTable(site, entries)}\n${end}`));

  return { changed, published: entries.filter((e) => e.status === 'published').length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { changed, published } = build();
    console.log(`Built 32 pages. ${published} / ${MONTH_DAYS} published, ${changed} file(s) changed.`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
