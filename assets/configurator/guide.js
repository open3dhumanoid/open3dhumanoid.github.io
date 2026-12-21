/* Build guide for one configuration.
   buildGuide() returns the same guide twice: as Markdown (BUILD_GUIDE.md) and as an illustrated
   HTML page (BUILD_GUIDE.html, also shown in the page's "Preview build guide" dialog).
   Pictures come in through ctx.pics; ctx.src(path) maps a zip path to a URL the reader can load. */
const { icon, kindOf, groupOf, GROUPS } = await import('./icons.js' + new URL(import.meta.url).search);
const TOC_ICONS = icon('M3×12 socket head', 'screw') + icon('6803-2RS bearing (17×26×5)', 'bearing');

export const FUNDING = 'OpenG1 is funded by the University of Sussex, Faculty of Science, Engineering and Medicine.';

export const fmtBytes = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB';
const dedent = (s) => (s || '').replace(/^\n+/, '').replace(/\s+$/, '');
const escMd = (s) => String(s).replace(/\|/g, '\\|');
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slug = (s) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const base = (p) => p.split('/').pop();

/* Merge every bundle's (and connection's) hardware into one list: same item → quantities added. */
/* Bought parts, merged across bundles. A bundle built several times (`count`, e.g. the leg
   actuator) keeps its parts together in a group of their own, with totals for every build. */
export function shoppingList(bundles, connections = []) {
  const rows = new Map();
  for (const b of [...bundles, ...connections]) {
    const unit = b.count?.unit || 'build';
    for (const h of b.hardware || []) {
      const key = (b.count ? b.id + '|' : '') + h.item;
      const r = rows.get(key) || { item: h.item, icon: h.icon, qty: 0, tbc: false, where: [], kit: b.count ? b : null };
      if (typeof h.qty === 'number') r.qty += h.qty * (h.per ? bundles.filter((x) => h.per.includes(x.id)).length : (b.n || 1)); else r.tbc = true;
      const where = h.where && b.count ? `${h.where}${typeof h.qty === 'number' ? ` · ${h.qty} per ${unit}` : ''}` : h.where;
      if (where && !r.where.includes(where)) r.where.push(where);
      rows.set(key, r);
    }
  }
  return [...rows.values()].map((r) => {
    const kind = r.icon || kindOf(r.item);
    const kit = r.kit && { id: 'kit:' + r.kit.id, title: `${r.kit.title}: bought parts${r.kit.n > 1 ? ` (for ${r.kit.n} ${r.kit.count.unit || 'build'}s)` : ''}` };
    return { item: r.item, kind, group: kit ? kit.id : groupOf(kind), groupTitle: kit?.title, qty: r.tbc ? (r.qty ? r.qty + ' + TBC' : 'TBC') : String(r.qty), where: r.where.join('; ') };
  });
}

/* Filament for each print colour, from the solid volume of the STLs in that colour.
   PLA is about 1.24 g/cm³; real prints with 4 walls and normal infill use less than solid. */
export function filament(files, colours, roleOf, volumes) {
  if (!colours || !roleOf) return [];
  const out = [];
  for (const [role, c] of Object.entries(colours)) {
    const parts = files.filter((f) => f.kind === 'part' && /\.stl$/i.test(f.path) && roleOf(f.path) === role);
    if (!parts.length) continue;
    const known = parts.filter((f) => volumes?.has(f.path));
    const cm3 = known.reduce((a, f) => a + volumes.get(f.path) * (f.qty || 1), 0);
    const count = parts.reduce((a, f) => a + (f.qty || 1), 0);
    const g = cm3 * 1.24;
    const kg = g >= 1000 ? (g / 1000).toFixed(1) + ' kg' : Math.round(g / 10) * 10 + ' g';
    out.push({
      item: `Filament, ${c.label.toLowerCase()}: ${c.name}`,
      kind: 'spool', group: 'filament', colour: c.hex,
      qty: known.length ? `≤ ${kg}` : 'TBC',
      where: `${count} parts, ${Math.round(cm3)} cm³ if printed solid (PLA)` +
        (known.length < parts.length ? `; ${parts.length - known.length} not measured` : '') +
        `. That's the most it could take; with 4 walls and 15–20 % infill expect very roughly half (about ${g / 2 >= 1000 ? (g / 2000).toFixed(1) + ' kg' : Math.round(g / 20) * 10 + ' g'}).`
    });
  }
  return out;
}

/* ---------------------------------------------------------------- the guide */
export function buildGuide(ctx) {
  const { config, bundles, files, connections, source, date, stats, pics = {} } = ctx;
  const src = ctx.src || ((p) => p);
  const md = [];
  const html = [];
  const M = (...a) => md.push(...a);
  const H = (...a) => html.push(...a);

  const steps = bundles.filter((b) => b.assemble);
  const printable = bundles.filter((b) => b.id !== 'common' && (b.print || files.some((f) => f.bundle === b.id && f.kind === 'part' && /\.stl$/i.test(f.path))));
  const shop = [...filament(files, ctx.colours, ctx.roleOf, ctx.volumes), ...shoppingList(bundles, connections)];
  const roleOf = ctx.roleOf || (() => null);
  const chip = (path) => {
    const c = ctx.colours?.[roleOf(path)];
    return c ? `<span class="g-chip" style="--c:${c.hex}" title="${escHtml(c.label + ': ' + c.name)}"></span>` : '';
  };
  const docs = files.filter((f) => f.kind === 'doc');
  const scad = files.filter((f) => /\.scad$/.test(f.path));
  const figures = (b) => [...(b.figures || []).filter((fig) => files.some((f) => f.path === fig.src)), ...(b.extraFigures || [])];
  const times = (b) => b.n > 1 ? ` × ${b.n}` : '';
  const secPic = (b) => pics.sections?.[b.id] || b.extraFigures?.[0]?.src;
  const secFigs = (b) => pics.sections?.[b.id] ? figures(b) : figures(b).filter((f) => f.src !== b.extraFigures?.[0]?.src);
  // a selection with nothing on the robot (e.g. only the actuator kit) gets its first site picture on the cover
  if (!pics.overview?.length) {
    const f = bundles.map((b) => b.extraFigures?.[0]).find(Boolean);
    if (f) pics.overview = [{ path: f.src, caption: f.caption }];
  }
  const qtyOf = (f) => (f.qty || 1) > 1 ? ` ×${f.qty}` : '';
  const common = bundles.find((b) => b.id === 'common');

  const firstPart = files.map((f) => pics.parts?.[f.path]).find(Boolean);
  const toc = [
    ['before-you-start', 'Before you start', pics.overview?.[0]?.path],
    ['shopping-list', 'Shopping list', 'svg:hardware'],
    ['print-list', 'Print list', firstPart],
    ...steps.map((b) => [slug(b.title), b.title, secPic(b)]),
    ...(connections.length ? [['putting-the-sections-together', 'Putting the sections together', null]] : []),
    ['reference-documents', 'Reference documents', null]
  ];

  /* ---- cover */
  M('# OpenG1 build guide', '');
  M(`Generated for your configuration on ${date} from [${source.owner}/${source.name}](${source.url}) at commit \`${source.sha.slice(0, 7)}\`.`, '');
  for (const p of pics.overview || []) M(`![${p.caption}](${p.path})`, '');
  M('> OpenG1 is in development: check each fit on your printer before committing to the big prints. Items marked **TBC** haven\'t been measured or decided yet.', '');
  M('## Your configuration', '', '| Option | Choice |', '|---|---|');
  for (const c of config) M(`| ${escMd(c.row)} | ${escMd(c.value)} |`);
  M('', `${stats.files} files · ${stats.stl} STL · ${fmtBytes(stats.bytes)} · ${shop.length} items to buy`, '');

  H(`<header class="g-cover">`,
    `<div class="g-cover-text">`,
    `<p class="g-eyebrow"><span class="g-dot"></span>OpenG1 · build guide</p>`,
    `<h1>Your OpenG1</h1>`,
    `<dl class="g-config">${config.map((c) => `<div><dt>${escHtml(c.row)}</dt><dd>${c.swatch ? `<span class="g-chip" style="--c:${c.swatch}"></span>` : ''}${escHtml(c.value)}</dd></div>`).join('')}</dl>`,
    `<dl class="g-stats">`,
    `<div><dt>Files</dt><dd>${stats.files}</dd></div><div><dt>STL</dt><dd>${stats.stl}</dd></div>`,
    `<div><dt>Download</dt><dd>${fmtBytes(stats.bytes)}</dd></div><div><dt>To buy</dt><dd>${shop.length}</dd></div>`,
    `<div><dt>Steps</dt><dd data-g-total>${countSteps(steps, connections)}</dd></div>`,
    `</dl>`,
    `<p class="g-source">Generated ${date} from <a href="${source.url}">${source.owner}/${source.name}</a> at <code>${source.sha.slice(0, 7)}</code>.</p>`,
    `</div>`);
  if (pics.overview?.length) {
    H(`<div class="g-cover-pics">${pics.overview.map((p) => `<figure><img src="${src(p.path)}" alt="${escHtml(p.caption)}"><figcaption>${escHtml(p.caption)}</figcaption></figure>`).join('')}</div>`);
  }
  H(`</header>`);
  H(`<blockquote>OpenG1 is in development: check each fit on your printer before committing to the big prints. Items marked <strong>TBC</strong> haven't been measured or decided yet.</blockquote>`);

  /* ---- contents */
  M('## Contents', '');
  toc.forEach(([id, title], i) => M(`${i + 1}. [${title}](#${id})`));
  M('');
  H(`<nav class="g-toc" aria-label="Contents">`);
  toc.forEach(([id, title, pic], i) => H(`<a href="#${id}"><span class="g-num">${String(i + 1).padStart(2, '0')}</span>${
    pic === 'svg:hardware' ? `<span class="g-toc-blank g-toc-ico">${TOC_ICONS}</span>` : pic ? `<img src="${src(pic)}" alt="">` : '<span class="g-toc-blank"></span>'
  }<span class="g-toc-title">${escHtml(title)}</span></a>`));
  H(`</nav>`);
  H(`<div class="g-progress" data-g-progress hidden><div class="g-progress-bar"><span data-g-bar></span></div><span data-g-count></span></div>`);

  /* ---- before you start */
  M('## Before you start', '', dedent(common?.print), '');
  M('**Tools:** a soldering iron with a heat-set insert tip, metric hex keys (including a long 2.5 mm and a long 4 mm), small screwdrivers, flush cutters, CA glue.', '');
  H(`<section id="before-you-start"><h2><span class="g-h-num">01</span>Before you start</h2>`,
    `<div class="g-cols"><div>${mdToHtml(dedent(common?.print))}</div>`,
    `<div class="g-tools"><h3>Tools</h3><ul><li>Soldering iron with a heat-set insert tip</li><li>Metric hex keys, including a long 2.5 mm and a long 4 mm</li><li>Small screwdrivers</li><li>Flush cutters</li><li>CA glue</li></ul></div></div>`);
  for (const fig of figures(common || {})) { M(`![${fig.caption}](${fig.src})`, ''); }
  H(gallery(figures(common || {}), src));
  // what's in the zip
  M('### What is in this zip', '', 'Files keep the same paths as in the repository, so the READMEs\' links and pictures work.', '', '```');
  const folders = folderSummary(files);
  for (const [dir, info] of folders) M(`${dir.padEnd(46)} ${String(info.n).padStart(3)} files  ${fmtBytes(info.bytes).padStart(9)}`);
  M('```', '');
  const maxB = Math.max(1, ...folders.map(([, i]) => i.bytes));
  H(`<h3>What is in this zip</h3><p>Files keep the same paths as in the repository, so the READMEs' links and pictures work.</p>`,
    `<div class="g-tree">${folders.map(([dir, i]) => `<div><code>${escHtml(dir)}</code><span class="g-bar"><span style="width:${Math.max(1.5, i.bytes / maxB * 100).toFixed(1)}%"></span></span><span>${i.n} files · ${fmtBytes(i.bytes)}</span></div>`).join('')}</div></section>`);

  /* ---- shopping list */
  M('## Shopping list', '');
  H(`<section id="shopping-list"><h2><span class="g-h-num">02</span>Shopping list</h2>`);
  if (shop.length) {
    M('Bought parts for everything you selected (printed parts are in the print list).', '');
    H(`<p>Bought parts for everything you selected. Printed parts are in the print list.</p>`);
    // filament first, then each multi-build kit (e.g. the leg actuators) as its own group, then the rest by kind
    const kits = [...new Map(shop.filter((s) => s.group.startsWith('kit:')).map((s) => [s.group, s.groupTitle])).entries()];
    const groups = [GROUPS[0], ...kits, ...GROUPS.slice(1)];
    for (const [g, title] of groups) {
      const rows = shop.filter((s) => s.group === g);
      if (!rows.length) continue;
      M(`### ${title}`, '', '| Item | Qty | Where |', '|---|---|---|');
      for (const s of rows) M(`| ${escMd(s.item)} | ${s.qty} | ${escMd(s.where)} |`);
      M('');
      H(`<h3>${escHtml(title)}</h3><div class="g-hw">`);
      for (const s of rows) {
        H(`<div class="g-hw-card"><div class="g-hw-ico">${icon(s.item, s.kind, s.colour)}</div><div class="g-hw-qty">${s.qty === 'TBC' || /^≤/.test(s.qty) ? escHtml(s.qty) : '×' + escHtml(s.qty)}</div><div class="g-hw-name">${escHtml(s.item)}</div><div class="g-hw-where">${escHtml(s.where)}</div></div>`);
      }
      H(`</div>`);
    }
  } else {
    M('Nothing to buy for this selection.');
    H('<p>Nothing to buy for this selection.</p>');
  }
  M('');
  H(`</section>`);

  /* ---- print list */
  M('## Print list', '');
  H(`<section id="print-list"><h2><span class="g-h-num">03</span>Print list</h2>`);
  if (ctx.colours) {
    const legend = Object.values(ctx.colours).map((c) => `${c.label}: ${c.name}`).join(' · ');
    M(`Colours: ${legend}. Each part's colour is in the table.`, '');
    H(`<p class="g-legend">${Object.values(ctx.colours).map((c) => `<span><span class="g-chip" style="--c:${c.hex}"></span>${escHtml(c.label)}: ${escHtml(c.name)}</span>`).join('')}</p>`);
  }
  for (const b of printable) {
    const own = files.filter((f) => f.bundle === b.id && /\.stl$/i.test(f.path) && f.kind === 'part');
    M(`### ${b.title}${times(b)}`, '');
    if (b.print) M(dedent(b.print), '');
    if (own.length) {
      const withColour = !!ctx.colours;
      M(withColour ? '| File | Print | Colour | Size |' : '| File | Print | Size |', withColour ? '|---|---|---|---|' : '|---|---|---|');
      for (const f of own) {
        const c = ctx.colours?.[roleOf(f.path)];
        M(withColour ? `| \`${f.path}\` | ${f.qty || 1} | ${c ? c.name : ''} | ${fmtBytes(f.size)} |` : `| \`${f.path}\` | ${f.qty || 1} | ${fmtBytes(f.size)} |`);
      }
      M('');
    }
    H(`<h3 id="print-${slug(b.title)}">${escHtml(b.title + times(b))}</h3>`);
    if (b.print) H(`<div class="g-note">${mdToHtml(dedent(b.print))}</div>`);
    if (own.length) {
      H(`<div class="g-parts">`);
      for (const f of own) {
        const t = pics.parts?.[f.path];
        H(`<label class="g-part"><input type="checkbox" class="g-tick" data-g-step="print:${escHtml(f.path)}">${t ? `<img src="${src(t)}" alt="" loading="lazy">` : '<span class="g-part-none">no preview</span>'}<span class="g-part-name">${chip(f.path)}${escHtml(base(f.path).replace(/\.stl$/i, ''))}${qtyOf(f) ? `<b class="g-part-qty">${qtyOf(f)}</b>` : ''}</span><span class="g-part-meta">${escHtml(f.path.split('/').slice(0, -1).join('/'))}/ · ${fmtBytes(f.size)}</span></label>`);
      }
      H(`</div>`);
    }
  }
  H(`</section>`);

  /* ---- assembly, one section per bundle */
  steps.forEach((b, i) => {
    const pic = secPic(b);
    const many = b.n > 1 ? `Build ${b.n} of these, one ${b.count?.unit || 'set'} at a time. Build and test the first one completely before printing the rest.` : '';
    M(`## ${b.title}${times(b)}`, '');
    if (many) M(`> ${many}`, '');
    if (pic) M(`![${b.title}](${pic})`, '');
    M(dedent(b.assemble), '');
    for (const fig of secFigs(b)) M(`![${fig.caption}](${fig.src})`, '');
    H(`<section id="${slug(b.title)}" class="g-asm"><h2><span class="g-h-num">${String(i + 4).padStart(2, '0')}</span>${escHtml(b.title + times(b))}</h2>`,
      many ? `<blockquote>${escHtml(many)}</blockquote>` : '',
      `<div class="g-asm-body"><div class="g-steps">${mdToHtml(dedent(b.assemble), { checks: b.id })}</div>`,
      pic ? (pics.sections?.[b.id]
        ? `<figure class="g-asm-pic"><img src="${src(pic)}" alt="${escHtml(b.title)}, highlighted on your robot"><figcaption>${escHtml(b.title)} on your robot</figcaption></figure>`
        : `<figure class="g-asm-pic"><img src="${src(pic)}" alt="${escHtml(b.extraFigures[0].caption)}"><figcaption>${escHtml(b.extraFigures[0].caption)}</figcaption></figure>`) : '',
      `</div>`, gallery(secFigs(b), src), `</section>`);
  });

  if (connections.length) {
    const n = steps.length + 4;
    M('## Putting the sections together', '');
    H(`<section id="putting-the-sections-together"><h2><span class="g-h-num">${String(n).padStart(2, '0')}</span>Putting the sections together</h2>`);
    for (const c of connections) {
      M(`### ${c.title}`, '', dedent(c.md), '');
      H(`<div class="g-join"><h3>${escHtml(c.title)}</h3>${mdToHtml(dedent(c.md), { checks: 'join-' + slug(c.title) })}</div>`);
    }
    H(`</section>`);
  }

  /* ---- references */
  M('## Reference documents', '');
  H(`<section id="reference-documents"><h2><span class="g-h-num">${String(toc.length).padStart(2, '0')}</span>Reference documents</h2>`);
  if (docs.length) {
    for (const d of docs) M(`- [\`${d.path}\`](${d.path})`);
    H(`<ul>${docs.map((d) => `<li><a href="${src(d.path)}"><code>${escHtml(d.path)}</code></a></li>`).join('')}</ul>`);
  } else {
    M('None for this selection.');
    H('<p>None for this selection.</p>');
  }
  if (scad.length) {
    const t = 'OpenSCAD: open ' + scad.map((f) => `\`${f.path}\``).join(' or ') + ' and press F5. It loads parts by relative path, so keep the zip\'s folders as they are; parts you didn\'t download will be missing from the view.';
    M('', t);
    H(mdToHtml(t));
  }
  M('', 'Full list of files with sizes: `config.json`.', '', '---', '', FUNDING, '');
  H(`<p>Full list of files with sizes: <code>config.json</code>.</p></section>`,
    `<footer class="g-foot"><p>${escHtml(FUNDING)}</p><p>OpenG1 is an open-source humanoid based on the Unitree G1. Not affiliated with Unitree.</p></footer>`);

  return { md: md.join('\n'), html: html.join('\n') };
}

function countSteps(steps, connections) {
  const n = (s) => (dedent(s).match(/^\d+\.\s/gm) || []).length;
  return steps.reduce((a, b) => a + n(b.assemble), 0) + connections.reduce((a, c) => a + n(c.md), 0);
}

function gallery(figs, src) {
  if (!figs.length) return '';
  return `<div class="g-gallery">${figs.map((f) => `<figure><a href="${src(f.src)}"><img src="${src(f.src)}" alt="${escHtml(f.caption)}" loading="lazy"></a><figcaption>${escHtml(f.caption)}</figcaption></figure>`).join('')}</div>`;
}

function folderSummary(files) {
  const m = new Map();
  for (const f of files) {
    const dir = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/') + 1) : './';
    const r = m.get(dir) || { n: 0, bytes: 0 };
    r.n++; r.bytes += f.size || 0;
    m.set(dir, r);
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

/* ---------------------------------------------------------- Markdown → HTML
   Enough for these guides: headings, paragraphs, lists, tables, fenced code, quotes, images,
   links, bold, italics, code. With { checks: id }, items of top-level numbered lists get a
   tick box (saved in the browser by wireProgress). */
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = escHtml(s).replace(/&quot;/g, '"')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\\\|/g, '|');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escHtml(codes[+i])}</code>`);
}

export function mdToHtml(md, opts = {}) {
  const lines = (md || '').split('\n');
  const out = [];
  let i = 0;
  let olCount = 0;
  const splitRow = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${escHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length} id="${slug(h[2])}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const body = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) body.push(splitRow(lines[i++]));
      out.push('<div class="tbl"><table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i++];
        const m = l.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (m && m[1].length < 2) items.push({ text: m[3], sub: [] });
        else if (m) items[items.length - 1].sub.push(m[3]);
        else items[items.length - 1].text += ' ' + l.trim();
      }
      const tag = ordered ? 'ol' : 'ul';
      const list = olCount++;
      out.push(`<${tag}${ordered && opts.checks ? ' class="g-steplist"' : ''}>` + items.map((it, k) => {
        const tick = ordered && opts.checks ? `<input type="checkbox" class="g-tick" data-g-step="${escHtml(opts.checks)}:${list}.${k}" aria-label="Done">` : '';
        return `<li>${tick}<div>${inline(it.text)}${it.sub.length ? '<ul>' + it.sub.map((s) => `<li>${inline(s)}</li>`).join('') + '</ul>' : ''}</div></li>`;
      }).join('') + `</${tag}>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

/* Tick boxes on steps and parts, remembered in the browser, with a progress bar. */
export function wireProgress(root, key) {
  const boxes = [...root.querySelectorAll('[data-g-step]')];
  const wrap = root.querySelector('[data-g-progress]');
  if (!boxes.length || !wrap) return;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { saved = {}; }
  const bar = wrap.querySelector('[data-g-bar]');
  const count = wrap.querySelector('[data-g-count]');
  const show = () => {
    const done = boxes.filter((b) => b.checked).length;
    bar.style.width = (done / boxes.length * 100).toFixed(1) + '%';
    count.textContent = done + ' / ' + boxes.length + ' done';
  };
  boxes.forEach((b) => {
    b.checked = !!saved[b.dataset.gStep];
    b.addEventListener('change', () => {
      saved[b.dataset.gStep] = b.checked;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) { /* private mode */ }
      show();
    });
  });
  wrap.hidden = false;
  show();
}

export function guideHtmlDocument(body, title, key, { autoprint = false } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Share+Tech&amp;family=Share+Tech+Mono&amp;display=swap">
<style>${GUIDE_CSS}</style>
</head>
<body>
<div class="g-toolbar"><span>This is your build guide. To keep it as a PDF, print it and choose <b>Save as PDF</b> as the printer.</span><button type="button" onclick="window.print()">Print or save as PDF</button></div>
<main class="guide">
${body}
</main>
<script>
(${wireProgress.toString()})(document, ${JSON.stringify(key)});
${autoprint ? "addEventListener('load', () => setTimeout(() => print(), 300));" : ''}
</script>
</body>
</html>
`;
}

export const GUIDE_CSS = `
.guide{--ink:#1e1c17;--muted:#5a5240;--accent:#b5391a;--accent-2:#2f4f9f;--paper:#eee4c3;--panel:#f6f0dc;--band:#e5d8af;
  max-width:1120px;margin:0 auto;padding:32px clamp(16px,4vw,48px) 64px;color:var(--ink);
  font:16px/1.55 "Share Tech",system-ui,sans-serif}
body:has(> .guide){margin:0;background:#eee4c3;
  background-image:linear-gradient(rgba(30,28,23,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(30,28,23,.06) 1px,transparent 1px);background-size:24px 24px}
.guide h1,.guide h2,.guide h3,.guide .g-eyebrow,.guide dt,.guide .g-num,.guide .g-hw-qty,.guide figcaption,.guide .g-part-name,.guide .g-progress{font-family:"Share Tech Mono",ui-monospace,monospace}
.guide h1,.guide h2,.guide h3{font-weight:400;text-transform:uppercase;letter-spacing:.04em;line-height:1.1}
.guide h1{font-size:clamp(40px,6vw,72px);margin:8px 0 20px;line-height:.95}
.guide h2{display:flex;align-items:baseline;gap:14px;font-size:26px;margin:64px 0 18px;padding-bottom:10px;border-bottom:1px solid var(--ink)}
.guide .g-h-num{font-size:13px;letter-spacing:.2em;color:var(--accent)}
.guide h3{font-size:16px;margin:30px 0 10px;color:var(--accent)}
.guide p,.guide li{color:#2e2a21}
.guide a{color:var(--accent-2)}
.guide code{font-family:"Share Tech Mono",ui-monospace,monospace;font-size:.92em;background:rgba(30,28,23,.07);padding:0 4px;overflow-wrap:anywhere}
.guide pre{background:var(--panel);border:1px solid var(--ink);padding:14px 16px;overflow-x:auto;line-height:1.45}
.guide pre code{background:none;padding:0}
.guide blockquote{margin:20px 0;padding:12px 18px;border-left:4px solid var(--accent);background:var(--panel)}
.guide .tbl{overflow-x:auto;margin:12px 0}
.guide table{border-collapse:collapse;width:100%;background:var(--panel)}
.guide th,.guide td{border:1px solid rgba(30,28,23,.45);padding:6px 10px;text-align:left;vertical-align:top}
.guide th{font-family:"Share Tech Mono",ui-monospace,monospace;font-weight:400;text-transform:uppercase;font-size:12px;letter-spacing:.12em;background:var(--band)}
.guide img{max-width:100%;height:auto}
.guide figure{margin:0}
.guide figcaption{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);padding-top:6px}

/* cover */
.g-cover{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:32px;align-items:center;border:1px solid var(--ink);background:rgba(246,240,220,.7);padding:clamp(18px,3vw,36px)}
.g-eyebrow{display:flex;align-items:center;gap:10px;margin:0;font-size:12px;letter-spacing:.2em;text-transform:uppercase}
.g-dot{width:10px;height:10px;background:var(--accent)}
.g-config{margin:0 0 18px;border-top:1px solid var(--ink)}
.g-config div{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-bottom:1px solid rgba(30,28,23,.3)}
.g-config dt{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.g-config dd{margin:0;text-align:right}
.g-stats{display:grid;grid-template-columns:repeat(5,1fr);margin:0;border-top:1px solid var(--ink);border-left:1px solid var(--ink)}
.g-stats div{padding:8px 10px;border-right:1px solid var(--ink);border-bottom:1px solid var(--ink)}
.g-stats dt{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.g-stats dd{margin:2px 0 0;font:20px "Share Tech Mono",monospace}
.g-source{font-size:13px;color:var(--muted);margin:14px 0 0}
.g-cover-pics{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.g-cover-pics figure{border:1px solid var(--ink);background:radial-gradient(circle at 50% 60%,#fbf7ea,#f1e8cc 75%);padding:8px}
.g-cover-pics img{display:block;width:100%}

/* contents */
.g-toc{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:28px 0}
.g-toc a{display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid var(--ink);background:var(--panel);color:var(--ink);text-decoration:none}
.g-toc a:hover{background:var(--band)}
.g-toc img,.g-toc-blank{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fbf7ea;border:1px solid rgba(30,28,23,.15)}
.g-toc-blank{background:repeating-linear-gradient(135deg,transparent 0 8px,rgba(30,28,23,.06) 8px 9px)}
.g-toc-ico{display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fbf7ea}
.g-toc-ico svg{width:60%;height:auto}
.g-num{font-size:12px;color:var(--accent);letter-spacing:.16em}
.g-toc-title{font-size:14px;line-height:1.2}

/* progress */
.g-progress{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:14px;padding:10px 14px;margin:0 0 8px;border:1px solid var(--ink);background:var(--band);font-size:12px;letter-spacing:.14em;text-transform:uppercase}
.g-progress[hidden]{display:none}
.g-progress-bar{flex:1;height:10px;border:1px solid var(--ink);background:var(--panel)}
.g-progress-bar span{display:block;height:100%;width:0;background:var(--accent);transition:width .2s}

/* before you start */
.g-cols{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:24px;align-items:start}
.g-tools{border:1px solid var(--ink);background:var(--panel);padding:4px 18px 8px}
.g-tree{border:1px solid var(--ink);background:var(--panel)}
.g-tree div{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(60px,1fr) auto;gap:14px;align-items:center;padding:6px 12px;border-bottom:1px solid rgba(30,28,23,.2);font-size:14px}
.g-tree div:last-child{border-bottom:0}
.g-tree code{background:none}
.g-bar{height:8px;background:rgba(30,28,23,.08)}
.g-bar span{display:block;height:100%;background:var(--accent-2)}

/* shopping list */
.g-hw{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.g-hw-card{display:grid;grid-template-columns:96px 1fr;grid-template-rows:auto auto 1fr;column-gap:12px;padding:10px;border:1px solid var(--ink);background:var(--panel)}
.g-hw-ico{grid-row:1/4;display:flex;align-items:center;justify-content:center;background:#fbf7ea;border:1px solid rgba(30,28,23,.15)}
.g-hw-qty{font-size:22px;color:var(--accent);line-height:1}
.g-hw-name{font-size:15px;line-height:1.25;margin-top:4px}
.g-hw-where{font-size:12.5px;line-height:1.3;color:var(--muted);margin-top:4px}

/* print list */
.g-note{border-left:3px solid var(--accent-2);padding-left:14px}
.g-parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0 4px}
.g-part{position:relative;display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid var(--ink);background:var(--panel);cursor:pointer}
.g-part img,.g-part-none{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#fbf7ea;border:1px solid rgba(30,28,23,.15)}
.g-part-none{display:flex;align-items:center;justify-content:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.g-part-name{font-size:12.5px;line-height:1.2;overflow-wrap:anywhere}
.g-part-qty{margin-left:6px;padding:0 5px;background:var(--ink);color:var(--panel);font-weight:400}
.g-toolbar{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 20px;padding:10px clamp(16px,4vw,48px);
  background:#1e1c17;color:#f6f0dc;font:14px/1.4 "Share Tech",system-ui,sans-serif}
.g-toolbar button{min-height:40px;padding:0 16px;border:1px solid #f6f0dc;background:#b5391a;color:#fff;font:15px "Share Tech Mono",ui-monospace,monospace;letter-spacing:.06em;cursor:pointer}
.g-chip{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;background:var(--c);border:1px solid var(--ink);border-radius:50%}
.g-legend{display:flex;flex-wrap:wrap;gap:6px 20px;font-family:"Share Tech Mono",ui-monospace,monospace;font-size:13px;letter-spacing:.06em}
.g-part-meta{font-size:11px;line-height:1.2;color:var(--muted);overflow-wrap:anywhere}
.g-part .g-tick{position:absolute;top:12px;left:12px;margin:0}
.g-part:has(.g-tick:checked){background:#e3ead9}
.g-part:has(.g-tick:checked) img{opacity:.55}

/* assembly */
.g-asm-body{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:28px;align-items:start}
.g-asm-pic{position:sticky;top:56px;border:1px solid var(--ink);background:radial-gradient(circle at 50% 60%,#fbf7ea,#f1e8cc 75%);padding:8px}
.g-asm-pic img{display:block;width:100%}
.g-steplist{list-style:none;padding:0;margin:0;counter-reset:step}
.g-steplist>li{counter-increment:step;position:relative;display:flex;gap:12px;margin:0 0 10px;padding:12px 14px 12px 60px;border:1px solid var(--ink);background:var(--panel);min-height:80px;box-sizing:border-box}
.g-toolbar~.guide [id]{scroll-margin-top:72px}
.g-toolbar~.guide .g-asm-pic{top:76px}
.g-steplist>li::before{content:counter(step);position:absolute;left:12px;top:10px;width:34px;height:34px;display:flex;align-items:center;justify-content:center;border:1px solid var(--accent);color:var(--accent);font:18px "Share Tech Mono",monospace;border-radius:50%}
.g-steplist>li>.g-tick{position:absolute;left:21px;top:52px;margin:0}
.g-steplist>li>div>p:first-child{margin-top:0}
.g-steplist>li:has(>.g-tick:checked){background:#e3ead9}
.g-steplist>li:has(>.g-tick:checked)::before{content:"✓";background:var(--accent);color:var(--panel)}
.g-join{border:1px dashed var(--ink);padding:4px 18px 10px;margin:14px 0;background:rgba(246,240,220,.6)}
.g-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:18px}
.g-gallery figure{border:1px solid var(--ink);background:#fff;padding:6px}
.g-gallery img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain}
.g-foot{margin-top:64px;padding-top:16px;border-top:1px solid var(--ink);font-size:14px;color:var(--muted)}
.g-foot p:first-child{color:var(--ink)}
@media (max-width:760px){
  .g-cover,.g-cols,.g-asm-body{grid-template-columns:1fr}
  .g-stats{grid-template-columns:repeat(3,1fr)}
  .g-asm-pic{position:static;order:-1}
}
@media print{
  @page{margin:14mm}
  body:has(> .guide){background:#fff}
  .guide{max-width:none;padding:0;font-size:11pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .g-toolbar,.g-progress{display:none}
  .guide h2{break-before:page;margin-top:0}
  .guide h2,.guide h3{break-after:avoid}
  .g-asm-body{grid-template-columns:1fr}
  .g-asm-pic{position:static;max-width:12cm;margin:0 auto}
  .g-gallery img,.g-cover-pics img{max-height:9cm;object-fit:contain}
  .g-hw-card,.g-part,.g-steplist>li,.g-gallery figure,.g-tree,.guide figure,.guide blockquote{break-inside:avoid}
  .guide a{color:inherit;text-decoration:none}
}
`;
