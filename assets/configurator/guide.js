/* Build guide for one configuration: written as Markdown, plus a small Markdown → HTML
   renderer so the same text gives a readable HTML copy in the zip and on the page. */

const fmtBytes = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB';
export { fmtBytes };

const dedent = (s) => (s || '').replace(/^\n+/, '').replace(/\s+$/, '');

/* Merge every bundle's hardware into one list (same item → quantities added). */
export function shoppingList(bundles, connections = []) {
  const rows = new Map();
  for (const b of [...bundles, ...connections]) {
    for (const h of b.hardware || []) {
      const r = rows.get(h.item) || { item: h.item, qty: 0, tbc: false, where: [] };
      if (typeof h.qty === 'number') r.qty += h.qty * (h.per ? bundles.filter((x) => h.per.includes(x.id)).length : 1); else r.tbc = true;
      if (h.where && !r.where.includes(h.where)) r.where.push(h.where);
      rows.set(h.item, r);
    }
  }
  return [...rows.values()].map((r) => ({
    item: r.item,
    qty: r.tbc ? (r.qty ? r.qty + ' + TBC' : 'TBC') : String(r.qty),
    where: r.where.join('; ')
  }));
}

const esc = (s) => String(s).replace(/\|/g, '\\|');

export function buildGuide(ctx) {
  const { config, bundles, files, connections, source, date } = ctx;
  const L = [];
  const push = (...a) => L.push(...a);

  push(`# OpenG1 build guide`, '');
  push(`Generated for your configuration on ${date} from [${source.owner}/${source.name}](${source.url}) at commit \`${source.sha.slice(0, 7)}\`.`, '');
  push(`> OpenG1 is in development: check each fit on your printer before committing to the big prints. Items marked **TBC** haven't been measured or decided yet.`, '');

  push('## Your configuration', '', '| Option | Choice |', '|---|---|');
  for (const c of config) push(`| ${esc(c.row)} | ${esc(c.value)} |`);
  push('');

  // contents
  const sections = bundles.filter((b) => b.print || b.assemble);
  push('## Contents', '');
  push('1. [Before you start](#before-you-start)', '2. [What is in this zip](#what-is-in-this-zip)', '3. [Shopping list](#shopping-list)', '4. [Print list](#print-list)');
  let n = 5;
  for (const b of sections.filter((b) => b.assemble)) push(`${n++}. [${b.title}](#${slug(b.title)})`);
  if (connections.length) push(`${n++}. [Putting the sections together](#putting-the-sections-together)`);
  push(`${n++}. [Reference documents](#reference-documents)`, '');

  // before you start
  push('## Before you start', '');
  for (const b of bundles) if (b.id === 'common' && b.print) push(dedent(b.print), '');
  push('**Tools:** a soldering iron with a heat-set insert tip, metric hex keys (including a long 2.5 mm and a long 4 mm), small screwdrivers, flush cutters, CA glue.', '');

  // zip contents
  push('## What is in this zip', '');
  push('Files keep the same paths as in the repository, so the READMEs\' links and pictures work.', '', '```');
  for (const [dir, info] of folderSummary(files)) push(`${dir.padEnd(46)} ${String(info.n).padStart(3)} files  ${fmtBytes(info.bytes).padStart(9)}`);
  push('```', '');

  // shopping list
  push('## Shopping list', '');
  const shop = shoppingList(bundles, connections);
  if (shop.length) {
    push('Bought parts for everything you selected (printed parts are in the print list).', '', '| Item | Qty | Where |', '|---|---|---|');
    for (const s of shop) push(`| ${esc(s.item)} | ${s.qty} | ${esc(s.where)} |`);
  } else push('Nothing to buy for this selection.');
  push('');

  // print list
  push('## Print list', '');
  for (const b of bundles) {
    const own = files.filter((f) => f.bundle === b.id && /\.stl$/i.test(f.path) && f.kind === 'part');
    if (!own.length && !b.print) continue;
    if (b.id === 'common') continue;
    push(`### ${b.title}`, '');
    if (b.print) push(dedent(b.print), '');
    if (own.length) {
      push('| File | Size |', '|---|---|');
      for (const f of own) push(`| \`${f.path}\` | ${fmtBytes(f.size)} |`);
      push('');
    }
  }

  // assembly
  for (const b of sections.filter((b) => b.assemble)) {
    push(`## ${b.title}`, '', dedent(b.assemble), '');
  }
  if (connections.length) {
    push('## Putting the sections together', '');
    for (const c of connections) push(`### ${c.title}`, '', dedent(c.md), '');
  }

  // references
  push('## Reference documents', '');
  const docs = files.filter((f) => f.kind === 'doc');
  if (docs.length) for (const d of docs) push(`- [\`${d.path}\`](${d.path})`);
  else push('None for this selection.');
  const scad = files.filter((f) => /\.scad$/.test(f.path));
  if (scad.length) {
    push('', 'OpenSCAD: open ' + scad.map((f) => `\`${f.path}\``).join(' or ') + ' and press F5. It loads parts by relative path, so keep the zip\'s folders as they are; parts you didn\'t download will be missing from the view.');
  }
  push('', `Full list of files with sizes: \`config.json\`.`, '');
  return L.join('\n');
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

export function slug(s) {
  return s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
}

/* ---------------------------------------------------------- Markdown → HTML
   Enough for these guides and the repo READMEs: headings, paragraphs, lists,
   tables, fenced code, block quotes, images, links, bold, italics, code. */
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = escHtml(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\\\|/g, '|');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escHtml(codes[+i])}</code>`);
}

export function mdToHtml(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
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
      out.push(`<${tag}>` + items.map((it) => `<li>${inline(it.text)}${it.sub.length ? '<ul>' + it.sub.map((s) => `<li>${inline(s)}</li>`).join('') + '</ul>' : ''}</li>`).join('') + `</${tag}>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

export function guideHtmlDocument(md, title) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<style>${GUIDE_CSS}</style>
</head>
<body>
<main class="guide">
${mdToHtml(md)}
</main>
</body>
</html>
`;
}

export const GUIDE_CSS = `
.guide{--ink:#1e1c17;--muted:#5a5240;--accent:#b5391a;--accent-2:#2f4f9f;--paper:#eee4c3;--panel:#f6f0dc;
  max-width:980px;margin:0 auto;padding:32px clamp(16px,4vw,48px) 64px;color:var(--ink);
  font:16px/1.55 "Share Tech",system-ui,sans-serif}
body:has(> .guide){margin:0;background:#eee4c3}
.guide h1,.guide h2,.guide h3{font-family:"Share Tech Mono",ui-monospace,monospace;font-weight:400;text-transform:uppercase;letter-spacing:.04em;line-height:1.1}
.guide h1{font-size:40px;margin:0 0 16px;border-bottom:1px solid var(--ink);padding-bottom:12px}
.guide h2{font-size:24px;margin:48px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--ink)}
.guide h3{font-size:17px;margin:28px 0 8px;color:var(--accent)}
.guide p,.guide li{color:#2e2a21}
.guide a{color:var(--accent-2)}
.guide code{font-family:"Share Tech Mono",ui-monospace,monospace;font-size:.92em;background:rgba(30,28,23,.07);padding:0 4px}
.guide pre{background:var(--panel);border:1px solid var(--ink);padding:14px 16px;overflow-x:auto;line-height:1.45}
.guide pre code{background:none;padding:0}
.guide blockquote{margin:16px 0;padding:10px 16px;border-left:4px solid var(--accent);background:var(--panel)}
.guide .tbl{overflow-x:auto;margin:12px 0}
.guide table{border-collapse:collapse;width:100%;background:var(--panel)}
.guide th,.guide td{border:1px solid rgba(30,28,23,.45);padding:6px 10px;text-align:left;vertical-align:top}
.guide th{font-family:"Share Tech Mono",ui-monospace,monospace;font-weight:400;text-transform:uppercase;font-size:12px;letter-spacing:.12em;background:#e5d8af}
.guide img{max-width:100%;height:auto;border:1px solid var(--ink);margin:8px 0;background:#fff}
`;
