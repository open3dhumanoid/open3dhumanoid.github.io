/* ==========================================================================
   Parts configurator on the main page: pick options, see the robot, download
   a zip of the matching files from the parts repo plus a build guide.
   What the options are and which files they add lives in options.js.
   ========================================================================== */
// The page loads this file as configurator.js?v=…; everything else is loaded with the same ?v=, so
// after a deploy browsers never mix new and cached old files. Bump the ?v= in index.html when any
// file in this folder (or the preview packs) changes.
const V = new URL(import.meta.url).search;
const { REPO, ROWS, BUNDLES, ALWAYS, CONNECTIONS, COLOURS } = await import('./options.js' + V);
const { buildGuide, guideHtmlDocument, wireProgress, fmtBytes, shoppingList, GUIDE_CSS } = await import('./guide.js' + V);

const HERE = new URL('./', import.meta.url).href;

/* ---------------------------------------------------------------- globs */
const globCache = new Map();
function globRe(g) {
  if (!globCache.has(g)) {
    let re = '';
    let depth = 0;
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      if (c === '*' && g[i + 1] === '*') { re += g[i + 2] === '/' ? '(?:.*/)?' : '.*'; i += g[i + 2] === '/' ? 2 : 1; }
      else if (c === '*') re += '[^/]*';
      else if (c === '?') re += '[^/]';
      else if (c === '{') { re += '(?:'; depth++; }
      else if (c === '}' && depth) { re += ')'; depth--; }
      else if (c === ',' && depth) re += '|';
      else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
    }
    globCache.set(g, new RegExp('^' + re + '$'));
  }
  return globCache.get(g);
}
const matchAny = (path, globs) => (globs || []).some((g) => globRe(g).test(path));

/* ---------------------------------------------------------------- state */
/* ---------------------------------------------------------------- colours */
const HEX = /^#?([0-9a-f]{6})$/i;
const presetHex = (id) => COLOURS.presets.find((c) => c.id === id)?.hex;
const colourName = (hex) => COLOURS.presets.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.label || 'Custom';
// dark tick on light colours, light tick on dark ones
const tickFor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#1e1c17' : '#f5eed8';
};
const colourRows = () => ROWS.filter((r) => r.type === 'colour');
const isStyle = (r) => r.type === 'colour' || r.type === 'design';
const minColours = () => colourRows().filter((r) => !r.extra).length;
const activeColourRows = (state) => colourRows().slice(0, state.ncolours);
const coloursOf = (state) => Object.fromEntries(activeColourRows(state).map((r) => [r.id, state[r.id]]));
const designOf = (state) => COLOURS.designs.find((d) => d.id === state.design) || COLOURS.designs[0];

/* Which colour a part prints in: its group (COLOURS.groups), its side, and the design's rules. */
const sideOf = (path) => /(^|[\/_])left([\/_.]|$)|_L\.stl$/i.test(path) ? 'L' : /(^|[\/_])right([\/_.]|$)|_R\.stl$/i.test(path) ? 'R' : '';
const groupOf = (path) => COLOURS.groups.find((g) => matchAny(path, g.parts))?.id;
function slotOf(design, n, path) {
  const group = groupOf(path), side = sideOf(path);
  for (const r of design.rules) {
    if (r.parts ? !matchAny(path, r.parts) : !(r.groups || []).includes(group)) continue;
    if (r.side && r.side !== side) continue;
    const c = Array.isArray(r.colour) ? r.colour[Math.min(n, r.colour.length + 1) - 2] : r.colour % n;
    return Math.max(0, Math.min(c ?? 0, n - 1));
  }
  return 0;
}
// role(path) -> colour row id, one function per (number of colours, design) so the viewer only
// regroups its batches when one of those changes, not on every colour tweak
const roleCache = new Map();
function roleFor(state) {
  const key = state.ncolours + ':' + state.design;
  if (!roleCache.has(key)) {
    const rows = colourRows(), d = designOf(state), n = state.ncolours, memo = new Map();
    roleCache.set(key, (path) => {
      let v = memo.get(path);
      if (v === undefined) memo.set(path, v = rows[slotOf(d, n, path)].id);
      return v;
    });
  }
  return roleCache.get(key);
}

/* The little robot on each colour design card: front view, robot's right on the left. Each shape
   stands for a part (its path decides the colour), and is mirrored for the other side. */
const MINI = [
  // rectangles: ['r', x, y, w, h, corner, path, centre?]   circles: ['c', cx, cy, r, path]
  ['r', 20, 18, 20, 23, 2, 'STL/torso/torso_body00.stl', true],
  ['r', 21.5, 26, 3.5, 9, 0.8, 'STL/torso_frame/hatch_R.stl'],
  ['r', 25, 41, 10, 4, 1, 'STL/legs/waist_yaw_link_integrated.stl', true],
  ['r', 21, 45, 9, 6, 1.5, 'STL/legs/pelvis_right_half_integrated.stl'],
  ['r', 13, 25, 7, 15, 2, 'STL/arms/right/links/right_shoulder_yaw_link.stl'],
  ['r', 13.5, 44.5, 6, 12, 2, 'STL/arms/right/links/right_elbow_link.stl'],
  ['r', 14, 57.5, 5, 7, 1.5, 'STL/arms/right/links/right_wrist_yaw_link.stl'],
  ['r', 22, 56, 6.5, 15, 2, 'STL/legs/right_hip_yaw_link_knee_integrated_yaw.stl'],
  ['r', 22.5, 75, 5.5, 14, 2, 'STL/legs/right_knee_link_integrated.stl'],
  ['r', 20.5, 90, 9, 4, 1.5, 'STL/legs/right_ankle_roll_link_ears.stl'],
  ['c', 16.5, 21.5, 4, 'STL/arms/right/links/right_shoulder_roll_link.stl'],
  ['c', 16.5, 42.2, 2.8, 'STL/arms/right/actuators/elbow/right_elbow_horn_hub.stl'],
  ['c', 25.2, 53.5, 3, 'STL/legs/right_hip_roll_link_integrated_yaw.stl'],
  ['c', 25.2, 73, 2.8, 'STL/legs/actuator/Housing_-_Bambu_-_Housing_Front.stl'],
  ['r', 21, 3, 18, 10, 5, 'STL/head/panel_0_mm.stl', true],
  ['r', 22.5, 8.5, 15, 7.5, 2, 'STL/head/frame_mm.stl', true],
  ['r', 24, 10.5, 12, 1.8, 0.6, 'STL/head/brow_left_mm.stl', true]
];
const mirrorPath = (p) => p.replace(/right/g, 'left').replace(/_R\./, '_L.');
function miniRobot() {
  const out = [];
  for (const s of MINI) {
    if (s[0] === 'c') {
      const [, cx, cy, r, path] = s;
      out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" data-path="${path}"/>`, `<circle cx="${60 - cx}" cy="${cy}" r="${r}" data-path="${mirrorPath(path)}"/>`);
    } else {
      const [, x, y, w, h, rx, path, centre] = s;
      out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" data-path="${path}"/>`);
      if (!centre) out.push(`<rect x="${60 - x - w}" y="${y}" width="${w}" height="${h}" rx="${rx}" data-path="${mirrorPath(path)}"/>`);
    }
  }
  return `<svg class="cfg-mini" viewBox="0 0 60 96" aria-hidden="true">${out.join('')}</svg>`;
}

function defaults() {
  const s = {};
  for (const r of ROWS) {
    if (r.type === 'colour') { s[r.id] = presetHex(r.default) || '#cccccc'; continue; }
    if (r.type === 'design') { s[r.id] = r.default; continue; }
    const def = r.options.filter((o) => o.default && !o.disabled).map((o) => o.id);
    s[r.id] = r.type === 'multi' ? new Set(def) : (def[0] || r.options.find((o) => !o.disabled)?.id);
  }
  s.ncolours = minColours();
  fixChoices(s);
  return s;
}

function fromQuery(state) {
  const q = new URLSearchParams(location.search);
  let any = false;
  if (q.has('colours')) {
    any = true;
    state.ncolours = Math.max(minColours(), Math.min(colourRows().length, parseInt(q.get('colours'), 10) || 0));
  }
  for (const r of ROWS) {
    if (!q.has(r.id)) continue;
    any = true;
    if (r.type === 'colour') {
      const v = q.get(r.id);
      const hex = presetHex(v) || (HEX.test(v) ? '#' + v.replace('#', '').toLowerCase() : null);
      if (hex) state[r.id] = hex;
      continue;
    }
    if (r.type === 'design') {
      if (COLOURS.designs.some((d) => d.id === q.get(r.id))) state[r.id] = q.get(r.id);
      continue;
    }
    const vals = q.get(r.id).split(',').filter((v) => r.options.some((o) => o.id === v && !o.disabled));
    if (r.type === 'multi') state[r.id] = new Set(vals);
    else if (vals[0]) state[r.id] = vals[0];
  }
  // a link that names an option but not the row it depends on (camera=skull from before head types
  // existed) switches that row over, rather than losing the option
  for (const r of ROWS) {
    const o = r.type === 'single' && q.has(r.id) && r.options.find((x) => x.id === state[r.id]);
    if (!o || !o.showIf || optVisible(state, o)) continue;
    for (const [rid, ids] of Object.entries(o.showIf)) if (!q.has(rid)) state[rid] = ids[0];
  }
  fixChoices(state);
  return any;
}

// chosen option ids, in the order the options are listed
const chosen = (state, row) => row.type === 'multi'
  ? row.options.map((o) => o.id).filter((id) => state[row.id].has(id))
  : [state[row.id]]; // single: option id; colour: #rrggbb

/* Options can depend on another row too (the cameras each head type takes). */
function optVisible(state, o) {
  if (!o.showIf) return true;
  return Object.entries(o.showIf).every(([rid, ids]) => {
    const r = ROWS.find((x) => x.id === rid);
    return r && chosen(state, r).some((v) => ids.includes(v));
  });
}
const offered = (state, r) => r.options.filter((o) => !o.disabled && optVisible(state, o));
// a single choice that is no longer offered falls back to the row's first offered default
function fixChoices(state) {
  for (const r of ROWS) {
    if (r.type !== 'single') continue;
    const ok = offered(state, r);
    if (!ok.length || ok.some((o) => o.id === state[r.id])) continue;
    state[r.id] = (ok.find((o) => o.default) || ok[0]).id;
  }
}

function rowVisible(state, row) {
  if (!row.showIf) return true;
  return Object.entries(row.showIf).every(([rid, ids]) => {
    const r = ROWS.find((x) => x.id === rid);
    return r && rowVisible(state, r) && chosen(state, r).some((v) => ids.includes(v));
  });
}

/* Which bundles and flags the current choices add up to. */
function resolve(state) {
  const ids = new Set(ALWAYS);
  const flags = new Set();
  for (const r of ROWS) {
    if (!rowVisible(state, r) || isStyle(r)) continue;
    for (const v of chosen(state, r)) {
      const o = r.options.find((x) => x.id === v);
      if (!o) continue;
      (o.bundles || []).forEach((b) => ids.add(b));
      (o.flags || []).forEach((f) => flags.add(f));
    }
  }
  const bundles = [...ids].filter((id) => BUNDLES[id]).map((id) => ({ id, ...BUNDLES[id] }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  // how many of each bundle to build (e.g. 12 actuators for the legs + 1 for the waist)
  for (const b of bundles) {
    if (!b.count) continue;
    const n = Object.entries(b.count.per || {}).reduce((a, [id, k]) => a + (ids.has(id) ? k : 0), 0);
    b.n = Math.max(b.count.min || 1, n);
  }
  return { bundles, flags };
}

/* Files for a set of bundles, against a repo tree [{path,size}]. */
function collect(tree, bundles, flags) {
  const byPath = new Map(tree.map((f) => [f.path, f]));
  const out = new Map();
  const add = (f, bundle, kind, qty = 1) => { if (!out.has(f.path)) out.set(f.path, { path: f.path, size: f.size, bundle, kind, qty }); };
  for (const b of bundles) {
    const excl = b.exclude || [];
    const qty = (path) => (b.n || 1) * (Object.entries(b.copies || {}).find(([g]) => matchAny(path, [g]))?.[1] || 1);
    for (const d of b.docs || []) if (byPath.has(d)) add(byPath.get(d), b.id, 'doc');   // before parts, so a README inside a parts folder counts as a doc
    for (const f of tree) if (matchAny(f.path, b.files) && !matchAny(f.path, excl)) add(f, b.id, 'part', qty(f.path));
    for (const flag of flags) {
      const globs = b.extras?.[flag];
      if (globs) for (const f of tree) if (matchAny(f.path, globs) && !matchAny(f.path, excl)) add(f, b.id, flag);
    }
    for (const fig of b.figures || []) if (byPath.has(fig.src)) add(byPath.get(fig.src), b.id, 'image');
  }
  if (flags.has('assembly') && byPath.has('STL/robot_assembly.scad')) add(byPath.get('STL/robot_assembly.scad'), 'common', 'assembly');
  return { files: [...out.values()], byPath };
}

/* Pictures and animations from this website that a bundle shows in its guide section
   (siteFigures). They go into the zip under guide/site/, so the guide works offline. */
const SITE = new URL('../../', import.meta.url);
const siteCache = new Map();
async function addSiteFigures(bundles, blobs) {
  for (const b of bundles) {
    b.extraFigures = [];
    for (const fig of b.siteFigures || []) {
      const path = 'guide/site/' + fig.src.split('/').pop();
      try {
        if (!siteCache.has(fig.src)) {
          siteCache.set(fig.src, fetch(new URL(fig.src, SITE)).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }));
        }
        blobs.set(path, await siteCache.get(fig.src));
        b.extraFigures.push({ src: path, caption: fig.caption });
      } catch (e) {
        siteCache.delete(fig.src);
        console.warn('Could not fetch', fig.src, e);
      }
    }
  }
}

/* A plain note at the top of the zip, for people who don't know where to begin. */
function startHere(name) {
  return [
    `OpenG1 parts: ${name}`,
    '',
    '1. Unzip everything first (the guide loads its pictures from the guide/ folder).',
    '2. Open BUILD_GUIDE.html in a web browser. It is the illustrated build guide:',
    '   shopping list, print list with colours and quantities, and every assembly step',
    '   with tick boxes that remember your progress.',
    '3. To get a PDF, press "Print or save as PDF" at the top of the guide and choose',
    '   "Save as PDF" as the printer.',
    '',
    'BUILD_GUIDE.md is the same guide as plain text. config.json lists every file and',
    'the commit it came from. The STL folders keep the same layout as the repository:',
    `https://github.com/${REPO.owner}/${REPO.name}`,
    '',
    'Animated guides: https://open3dhumanoid.github.io/guides.html',
    ''
  ].join('\r\n');
}

/* Pictures the included READMEs link to (relative paths), so they render offline. */
function docImages(docTexts, byPath) {
  const imgs = new Set();
  for (const [path, text] of docTexts) {
    const dir = path.split('/').slice(0, -1);
    const refs = [...text.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g), ...text.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^[a-z]+:/i.test(ref) || ref.startsWith('/')) continue;
      const parts = [...dir];
      for (const seg of ref.split('/')) {
        if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg);
      }
      const p = parts.join('/');
      if (byPath.has(p)) imgs.add(p);
    }
  }
  return [...imgs];
}

function previewIds(allIds, bundles) {
  const on = new Set();
  for (const b of bundles) {
    const globs = b.preview || b.files;
    const excl = b.exclude || [];
    for (const id of allIds) if ((id.startsWith('box:') ? globs.includes(id) : matchAny(id, globs) && !matchAny(id, excl))) on.add(id);
  }
  return on;
}

/* Parts of the alternatives you didn't pick (the other head frames and panel sets, the other knee
   links...), so the preview leaves them out instead of drawing their outlines on top of yours. */
function alternativeIds(allIds, state, on) {
  const bundlesOf = (opts) => opts.flatMap((o) => o.bundles || []).map((id) => ({ id, ...BUNDLES[id] })).filter((b) => b.files);
  const off = new Set();
  for (const r of ROWS) {
    if (r.type !== 'single' || !r.options) continue;
    // a row switched off by another choice (the panels when the head is a skull) hides all its options
    const ruledOut = r.showIf && Object.entries(r.showIf).some(([rid, ids]) =>
      rid !== 'sections' && !chosen(state, ROWS.find((x) => x.id === rid)).some((v) => ids.includes(v)));
    const pick = ruledOut ? [] : r.options.filter((o) => o.id === state[r.id]);
    const keep = previewIds(allIds, bundlesOf(pick));   // e.g. "both arms" covers the left and right arm
    for (const id of previewIds(allIds, bundlesOf(r.options.filter((o) => !pick.includes(o))))) if (!keep.has(id)) off.add(id);
  }
  return new Set([...off].filter((id) => !on.has(id)));
}

/* Pictures for the build guide, drawn by the 3D viewer: the whole configuration from two sides,
   each section highlighted on the robot, and a thumbnail of every part in the print list.
   Drawn one at a time with a pause between, so the page stays responsive; if the preview isn't
   available (no WebGL, or the browser dropped it) the guide is made without pictures. */
const thumbCache = new Map(); // part id + colour -> Blob
const pause = () => new Promise((r) => setTimeout(r, 0));
async function makePictures(viewer, bundles, files, colours, roleOf, onStep) {
  const pics = { overview: [], sections: {}, parts: {} };
  const blobs = new Map();
  if (!viewer) return { pics, blobs };
  try {
    await Promise.race([viewer.ready, new Promise((_, no) => setTimeout(() => no(new Error('preview not ready')), 20000))]);
  } catch (e) {
    console.warn('Guide made without pictures:', e.message);
    return { pics, blobs };
  }
  const draw = async (opts) => {
    if (viewer.isLost()) return null;
    try { const b = await viewer.picture(opts); await pause(); return b; } catch (e) { console.warn('picture failed', e); return null; }
  };
  const all = [...previewIds(viewer.ids(), bundles)];
  const steps = bundles.filter((b) => b.assemble);
  const parts = files.filter((f) => f.kind === 'part' && /\.stl$/i.test(f.path));
  const total = 2 + steps.length + parts.length;
  let n = 0;
  const tick = () => onStep && onStep(++n, total);
  const put = (path, blob) => { if (blob) blobs.set(path, blob); return !!blob; };

  if (put('guide/robot-front.png', await draw({ full: all, size: [760, 1000], margin: 1.06 }))) pics.overview.push({ path: 'guide/robot-front.png', caption: 'Your robot, front' });
  tick();
  if (put('guide/robot-back.png', await draw({ full: all, size: [760, 1000], dir: [-1, 0.45, -1.25], margin: 1.06 }))) pics.overview.push({ path: 'guide/robot-back.png', caption: 'Your robot, back' });
  tick();
  for (const b of steps) {
    const group = bundles.filter((x) => x.id === b.id || (b.picture?.with || []).includes(x.id));
    const ids = [...previewIds(viewer.ids(), group)];
    const path = `guide/section-${b.id}.png`;
    if (ids.length && put(path, await draw({ full: ids, ghost: all, size: [700, 820], dir: b.picture?.dir || [1, 0.55, 1.1], margin: 1.12 }))) pics.sections[b.id] = path;
    tick();
  }
  if (thumbCache.size > 400) thumbCache.clear();
  const ids = parts.map((f) => viewer.pieceFor(f.path));
  for (let i = 0; i < parts.length; i++) {
    const id = ids[i];
    if (id) {
      const key = id + colours[roleOf(id)];
      if (!thumbCache.has(key)) {
        const blob = await draw({ full: [id], size: [320, 320], dir: [1, 0.85, 1.3], fov: 18, margin: 1.1 });
        if (blob) thumbCache.set(key, blob);
      }
      const path = 'guide/parts/' + parts[i].path.replace(/^STL\//, '').replace(/\//g, '__').replace(/\.stl$/i, '.png');
      if (put(path, thumbCache.get(key))) pics.parts[parts[i].path] = path;
    }
    tick();
  }
  return { pics, blobs };
}

const activeConnections = (bundles) => CONNECTIONS.filter((c) => c.need.every((n) => bundles.some((b) => b.id === n)));

function zipName(state) {
  const parts = [];
  for (const r of ROWS) {
    if (!rowVisible(state, r) || r.id === 'extras' || r.id === 'headtype' || isStyle(r)) continue;
    const vals = chosen(state, r);
    const def = r.options.filter((o) => o.default).map((o) => o.id);
    if (r.type === 'multi') { if (vals.length) parts.push(vals.join('-')); }
    else if (r.id === 'camera' || vals[0] !== def[0]) parts.push((r.id === 'camera' ? '' : r.id + '_') + vals[0]);
  }
  return `${REPO.zipPrefix}_${parts.join('_') || 'empty'}`.replace(/[^A-Za-z0-9_-]+/g, '-');
}

function configRows(state) {
  const rows = [];
  for (const r of ROWS) {
    if (!rowVisible(state, r)) continue;
    if (r.type === 'colour') {
      if (colourRows().indexOf(r) < state.ncolours) rows.push({ row: r.label, value: `${colourName(state[r.id])} (${state[r.id]})`, swatch: state[r.id] });
      continue;
    }
    if (r.type === 'design') { rows.push({ row: r.label, value: designOf(state).label }); continue; }
    const labels = chosen(state, r).map((v) => r.options.find((o) => o.id === v)?.label).filter(Boolean);
    rows.push({ row: r.label, value: labels.join(', ') || 'none' });
  }
  return rows;
}

/* ---------------------------------------------------------------- repo tree */
async function snapshotTree() {
  const t = await (await fetch(HERE + 'repo-tree.json' + V)).json();
  return { sha: t.sha, live: false, files: t.files.map(([path, size, vol]) => ({ path, size, vol })) };
}

async function liveTree() {
  const api = `https://api.github.com/repos/${REPO.owner}/${REPO.name}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const br = await fetch(`${api}/commits/${encodeURIComponent(REPO.ref)}`, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } });
    if (!br.ok) throw new Error('commit ' + br.status);
    const c = await br.json();
    const tr = await fetch(`${api}/git/trees/${c.commit.tree.sha}?recursive=1`, { signal: ctl.signal });
    if (!tr.ok) throw new Error('tree ' + tr.status);
    const t = await tr.json();
    if (t.truncated) throw new Error('tree truncated');
    return { sha: c.sha, live: true, files: t.tree.filter((x) => x.type === 'blob').map((x) => ({ path: x.path, size: x.size })) };
  } finally {
    clearTimeout(timer);
  }
}

const rawUrl = (sha, path) => `https://raw.githubusercontent.com/${REPO.owner}/${REPO.name}/${sha}/${path.split('/').map(encodeURIComponent).join('/')}`;

/* ---------------------------------------------------------------- UI */
function init(el) {
  const css = document.createElement('style');
  css.textContent = GUIDE_CSS;
  document.head.append(css);
  const state = defaults();
  const fromUrl = fromQuery(state);
  const grid = el.querySelector('[data-cfg-rows]');
  const out = el.querySelector('[data-cfg-out]');
  const btn = el.querySelector('[data-cfg-download]');
  const guideBtn = el.querySelector('[data-cfg-guide]');
  const demoBtn = el.querySelector('[data-cfg-demo]');
  const linkBtn = el.querySelector('[data-cfg-link]');
  const status = el.querySelector('[data-cfg-status]');
  const bar = el.querySelector('[data-cfg-bar]');
  const moreBtn = el.querySelector('[data-cfg-more]');
  const view = el.querySelector('[data-cfg-view]');
  const viewStatus = el.querySelector('[data-cfg-viewstatus]');
  const dialog = el.querySelector('[data-cfg-dialog]');
  let tree = null;
  let viewer = null;
  let viewerReady = false;
  let busy = false;
  let showAdvanced = ROWS.some((r) => r.advanced && fromUrl && new URLSearchParams(location.search).has(r.id));

  /* rows */
  function renderRows() {
    grid.textContent = '';
    for (const r of ROWS) {
      if (r.advanced && !showAdvanced) continue;
      const vis = rowVisible(state, r);
      if (r.type === 'colour') {
        const i = colourRows().indexOf(r);
        if (i < state.ncolours) grid.append(colourRow(r, i));
        if (i === state.ncolours - 1 && state.ncolours < colourRows().length) grid.append(addColourRow());
        continue;
      }
      if (r.type === 'design') { grid.append(designRow(r)); continue; }
      const row = document.createElement('div');
      row.className = 'cfg-row' + (vis ? '' : ' is-off');
      row.setAttribute('role', r.type === 'multi' ? 'group' : 'radiogroup');
      row.setAttribute('aria-labelledby', `cfg-${r.id}-label`);
      const lg = document.createElement('div');
      lg.className = 'cfg-label';
      lg.id = `cfg-${r.id}-label`;
      lg.innerHTML = `<span>${r.label}</span><small>${!vis ? 'n/a' : r.type === 'multi' ? 'pick any' : 'pick one'}</small>`;
      row.append(lg);
      const opts = document.createElement('div');
      opts.className = 'cfg-opts';
      const shownOpts = r.options.filter((o) => optVisible(state, o));
      opts.style.setProperty('--n', shownOpts.length);
      if (shownOpts.some((o) => o.art)) opts.classList.add('cfg-opts--art');
      for (const o of shownOpts) {
        const id = `cfg-${r.id}-${o.id}`;
        const input = document.createElement('input');
        input.type = r.type === 'multi' ? 'checkbox' : 'radio';
        input.name = `cfg-${r.id}`;
        input.id = id;
        input.value = o.id;
        input.disabled = !!o.disabled || !vis;
        input.checked = r.type === 'multi' ? state[r.id].has(o.id) : state[r.id] === o.id;
        input.addEventListener('change', () => {
          if (r.type === 'multi') input.checked ? state[r.id].add(o.id) : state[r.id].delete(o.id);
          else state[r.id] = o.id;
          fixChoices(state);
          renderRows();
          update(r.id === 'sections' || r.id === 'arms');
          document.getElementById(id)?.focus();
        });
        const label = document.createElement('label');
        label.htmlFor = id;
        label.className = 'cfg-opt';
        label.innerHTML = `<span class="cfg-tick" aria-hidden="true"></span>` + (o.art ? `<span class="cfg-art">${o.art}</span>` : '') +
          `<span class="cfg-name">${o.label}</span>` + (o.sub || o.note ? `<small>${o.note || o.sub}</small>` : '');
        if (o.art) label.classList.add('cfg-opt--art');
        opts.append(input, label);
      }
      row.append(opts);
      if (r.note && vis) {
        const note = document.createElement('p');
        note.className = 'cfg-rownote';
        note.textContent = r.note;
        if (r.link) {
          const a = document.createElement('a');
          a.href = r.link.href;
          a.textContent = r.link.text;
          note.append(' ', a);
        }
        const box = document.createElement('div');   // the options and their note share the row's second column
        opts.replaceWith(box);
        box.append(opts, note);
      }
      grid.append(row);
    }
    if (moreBtn) {
      const n = ROWS.filter((r) => r.advanced).length;
      moreBtn.hidden = !n;
      moreBtn.textContent = showAdvanced ? 'Fewer options' : `More options (${n})`;
      moreBtn.setAttribute('aria-expanded', String(showAdvanced));
    }
  }

  moreBtn?.addEventListener('click', () => { showAdvanced = !showAdvanced; renderRows(); });

  /* a colour row: preset swatches plus a custom colour picker. The last of the extra colours
     can be removed again. */
  function colourRow(r, i) {
    const row = document.createElement('div');
    row.className = 'cfg-row cfg-row--colour';
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-labelledby', `cfg-${r.id}-label`);
    const removable = r.extra && i === state.ncolours - 1;
    row.innerHTML = `<div class="cfg-label" id="cfg-${r.id}-label"><span>${r.label}</span><small data-name></small>` +
      (removable ? `<button type="button" class="cfg-remove" aria-label="Remove ${r.label.toLowerCase()}">Remove</button>` : '') +
      `</div><div class="cfg-swatches"></div>`;
    row.querySelector('.cfg-remove')?.addEventListener('click', () => {
      state.ncolours--;
      renderRows();
      coloursChanged();
      grid.querySelector('.cfg-add, .cfg-remove')?.focus();
    });
    const box = row.querySelector('.cfg-swatches');
    const swatch = (id, title, hex, custom) => {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `cfg-${r.id}`;
      input.id = `cfg-${r.id}-${id}`;
      input.dataset.hex = hex || '';
      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.className = 'cfg-swatch' + (custom ? ' cfg-swatch--custom' : '');
      label.title = title;
      label.innerHTML = `<span class="sr">${title}</span>`;
      if (!custom) {
        label.style.setProperty('--c', hex);
        label.style.setProperty('--tick', tickFor(hex));
        input.addEventListener('change', () => setColour(r, hex));
      }
      box.append(input, label);
      return { input, label };
    };
    COLOURS.presets.forEach((c) => swatch(c.id, c.label, c.hex));
    const cu = swatch('custom', 'Custom colour', null, true);
    const pick = document.createElement('input');
    pick.type = 'color';
    pick.setAttribute('aria-label', `Custom ${r.label.toLowerCase()}`);
    cu.label.append(pick);
    pick.addEventListener('input', () => setColour(r, pick.value, false));
    pick.addEventListener('change', () => setColour(r, pick.value));
    cu.input.addEventListener('change', () => setColour(r, pick.value));
    row.sync = () => {
      const hex = state[r.id];
      const preset = COLOURS.presets.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
      box.querySelectorAll('input[type=radio]').forEach((i) => { i.checked = preset ? i.dataset.hex === preset.hex : i === cu.input; });
      cu.label.style.setProperty('--c', preset ? 'transparent' : hex);
      cu.label.style.setProperty('--tick', tickFor(hex));
      el.style.setProperty(`--cfg-${r.id}`, hex);
      cu.label.classList.toggle('is-set', !preset);
      pick.value = hex;
      row.querySelector('[data-name]').textContent = preset ? preset.label : hex;
    };
    row.dataset.row = r.id;
    row.sync();
    return row;
  }

  function setColour(r, hex, commit = true) {
    state[r.id] = hex.toLowerCase();
    grid.querySelector(`[data-row="${r.id}"]`)?.sync();
    coloursChanged(commit);
  }

  /* "Add a colour", under the last colour row */
  function addColourRow() {
    const row = document.createElement('div');
    row.className = 'cfg-row cfg-row--add';
    const next = colourRows()[state.ncolours];
    row.innerHTML = `<div class="cfg-label"><span>More colours</span><small>${state.ncolours} of ${colourRows().length}</small></div>` +
      `<div class="cfg-addbox"><button type="button" class="cfg-add">+ Add ${next.label.toLowerCase()}</button>` +
      `<small>The colour design decides which parts print in it.</small></div>`;
    row.querySelector('.cfg-add').addEventListener('click', () => {
      state.ncolours++;
      renderRows();
      coloursChanged();
      grid.querySelector(`[data-row="${next.id}"] input:checked`)?.focus();
    });
    return row;
  }

  /* colour designs: one card each, with a little robot painted in the current colours */
  function designRow(r) {
    const row = document.createElement('div');
    row.className = 'cfg-row cfg-row--design';
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-labelledby', `cfg-${r.id}-label`);
    row.innerHTML = `<div class="cfg-label" id="cfg-${r.id}-label"><span>${r.label}</span><small>pick one</small></div><div class="cfg-opts cfg-opts--designs"></div>`;
    const box = row.querySelector('.cfg-opts');
    for (const d of COLOURS.designs) {
      const id = `cfg-${r.id}-${d.id}`;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `cfg-${r.id}`;
      input.id = id;
      input.value = d.id;
      input.checked = state[r.id] === d.id;
      input.addEventListener('change', () => { state[r.id] = d.id; coloursChanged(); });
      const label = document.createElement('label');
      label.htmlFor = id;
      label.className = 'cfg-opt cfg-opt--design';
      label.dataset.design = d.id;
      label.innerHTML = `<span class="cfg-tick" aria-hidden="true"></span>${miniRobot()}<span class="cfg-design-text"><span class="cfg-name">${d.label}</span><small>${d.sub || ''}</small></span>`;
      box.append(input, label);
    }
    row.dataset.row = r.id;
    row.sync = () => {
      const n = state.ncolours, hex = colourRows().map((c) => state[c.id]);
      for (const label of box.querySelectorAll('[data-design]')) {
        const d = COLOURS.designs.find((x) => x.id === label.dataset.design);
        for (const shape of label.querySelectorAll('[data-path]')) shape.style.fill = hex[slotOf(d, n, shape.dataset.path)];
      }
    };
    row.sync();
    return row;
  }

  /* after any colour, colour count or design change: repaint the preview, the cards and the legend */
  const legend = el.querySelector('[data-cfg-legend]');
  function coloursChanged(commit = true) {
    grid.querySelector('[data-row="design"]')?.sync();
    if (legend) {
      legend.querySelectorAll('.is-colour').forEach((li) => li.remove());
      const first = legend.firstElementChild;
      for (const r of activeColourRows(state)) {
        const li = document.createElement('li');
        li.className = 'is-colour';
        li.innerHTML = `<span class="sw" style="background:${state[r.id]}"></span>`;
        li.append(colourName(state[r.id]) === 'Custom' ? r.label : colourName(state[r.id]));
        legend.insertBefore(li, first);
      }
    }
    if (viewer) viewer.setColours(coloursOf(state), roleFor(state));
    if (commit) update(false);
  }

  /* summary + preview */
  function update(refit) {
    const { bundles, flags } = resolve(state);
    const q = new URLSearchParams(location.search);
    for (const r of ROWS) {
      const def = defaults()[r.id];
      if (r.type === 'colour') {
        const preset = COLOURS.presets.find((c) => c.hex.toLowerCase() === state[r.id]);
        const on = colourRows().indexOf(r) < state.ncolours;
        if (on && state[r.id] !== def) q.set(r.id, preset ? preset.id : state[r.id].slice(1)); else q.delete(r.id);
        continue;
      }
      if (r.type === 'design') {
        if (state[r.id] !== def) q.set(r.id, state[r.id]); else q.delete(r.id);
        continue;
      }
      const cur = chosen(state, r).join(',');
      const d = r.options.map((o) => o.id).filter((id) => r.type === 'multi' ? def.has(id) : def === id).join(',');
      if (cur !== d) q.set(r.id, cur); else q.delete(r.id);
    }
    if (state.ncolours !== minColours()) q.set('colours', state.ncolours); else q.delete('colours');
    const qs = q.toString().replace(/%2C/gi, ',');
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);

    const hasParts = bundles.some((b) => b.id !== 'common' && (b.files || []).length);
    btn.disabled = busy || !hasParts;
    guideBtn.disabled = busy || !hasParts;
    if (demoBtn) demoBtn.disabled = busy || !viewerReady || !previewIds(viewer.ids(), bundles).size;
    const name = zipName(state);
    if (tree) {
      const { files } = collect(tree.files, bundles, flags);
      const stl = files.filter((f) => /\.stl$/i.test(f.path)).length;
      const bytes = files.reduce((a, f) => a + f.size, 0);
      const shop = shoppingList(bundles, activeConnections(bundles)).length;
      out.innerHTML = '';
      const lines = [
        ['$', `download ${name}.zip`],
        ['', `${files.length} files · ${stl} STL · ~${fmtBytes(bytes)} before zipping`],
        ['', `Illustrated build guide · ${shop} items to buy`],
        ...bundles.filter((b) => b.id !== 'common' && ((b.files || []).length || b.assemble)).map((b) => ['+', b.title + (b.n > 1 ? ` × ${b.n}` : '')])
      ];
      for (const [p, t] of lines) {
        const d = document.createElement('div');
        d.className = 'pl';
        d.innerHTML = `<span class="ln">${p}</span><span></span>`;
        d.lastChild.textContent = t;
        out.append(d);
      }
      if (!hasParts) out.innerHTML = '<div class="pl"><span class="ln">!</span><span>Pick at least one section.</span></div>';
    }
    if (viewer) {
      viewer.setColours(coloursOf(state), roleFor(state));
      const on = previewIds(viewer.ids(), bundles);
      viewer.setActive(on, { refit, hidden: alternativeIds(viewer.ids(), state, on) });
    }
  }

  /* guide preview */
  async function guideFor(t, { src, onPictures } = {}) {
    const { bundles, flags } = resolve(state);
    const { files, byPath } = collect(t.files, bundles, flags);
    const colours = coloursOf(state);
    const { pics, blobs } = await makePictures(viewer, bundles, files, colours, roleFor(state), onPictures);
    await addSiteFigures(bundles, blobs);
    const volumes = new Map(tree.files.filter((f) => f.vol != null).map((f) => [f.path, f.vol]));
    const guide = buildGuide({
      config: configRows(state),
      bundles,
      files,
      connections: activeConnections(bundles),
      source: { owner: REPO.owner, name: REPO.name, sha: t.sha, url: `https://github.com/${REPO.owner}/${REPO.name}/tree/${t.sha}` },
      date: new Date().toISOString().slice(0, 10),
      stats: {
        files: files.length + blobs.size + 3,
        stl: files.filter((f) => /\.stl$/i.test(f.path)).length,
        bytes: files.reduce((a, f) => a + f.size, 0)
      },
      pics,
      colours: Object.fromEntries(activeColourRows(state).map((r) => [r.id, { hex: state[r.id], name: colourName(state[r.id]), label: r.label }])),
      roleOf: roleFor(state),
      volumes,
      src: src ? (p) => src(p, blobs) : undefined
    });
    return { bundles, flags, files, byPath, blobs, ...guide };
  }

  let previewUrls = [];
  let lastGuide = null;
  // print / PDF from the preview: the same document as the zip's BUILD_GUIDE.html, in its own tab
  dialog.querySelector('[data-cfg-print]')?.addEventListener('click', () => {
    if (!lastGuide) return;
    const doc = guideHtmlDocument(lastGuide.html, 'OpenG1 build guide — ' + lastGuide.name, 'openg1-guide-' + lastGuide.name, { autoprint: true });
    const u = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
    previewUrls.push(u);
    if (!window.open(u, '_blank')) location.assign(u);
  });
  guideBtn.addEventListener('click', async () => {
    if (!tree || busy) return;
    busy = true;
    btn.disabled = guideBtn.disabled = true;
    previewUrls.forEach((u) => URL.revokeObjectURL(u));
    previewUrls = [];
    const urls = new Map();
    // in the zip the guide's links are relative; on the page, pictures are blobs and files are on GitHub
    const src = (p, blobs) => {
      if (blobs.has(p)) {
        if (!urls.has(p)) { const u = URL.createObjectURL(blobs.get(p)); urls.set(p, u); previewUrls.push(u); }
        return urls.get(p);
      }
      return /\.(png|jpe?g|gif|webp)$/i.test(p) ? rawUrl(tree.sha, p) : `https://github.com/${REPO.owner}/${REPO.name}/blob/${tree.sha}/${p}`;
    };
    try {
      const g = await guideFor(tree, { src, onPictures: (d, n) => setStatus(`Drawing the guide's pictures ${d}/${n}…`) });
      setStatus('');
      const body = dialog.querySelector('[data-cfg-dialog-body]');
      body.innerHTML = g.html;
      body.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
      body.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
        e.preventDefault();
        body.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
      }));
      wireProgress(body, 'openg1-guide-' + zipName(state));
      lastGuide = { html: body.innerHTML, name: zipName(state) };
      dialog.showModal();
      body.scrollTop = 0;
    } catch (err) {
      console.error(err);
      setStatus('Could not make the guide: ' + err.message, true);
    } finally {
      busy = false;
      update(false);
    }
  });
  dialog.querySelector('[data-cfg-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  linkBtn?.addEventListener('click', async () => {
    const url = location.origin + location.pathname + location.search + '#download';
    try { await navigator.clipboard.writeText(url); linkBtn.textContent = 'Link copied'; }
    catch { prompt('Link to this configuration:', url); }
    setTimeout(() => { linkBtn.textContent = 'Copy link'; }, 1800);
  });

  /* demo STL: the robot in the preview as one coloured STL, for viewers and for humanoid-gym */
  demoBtn?.addEventListener('click', async () => {
    if (busy || !viewerReady) return;
    busy = true;
    btn.disabled = guideBtn.disabled = demoBtn.disabled = true;
    try {
      setStatus('Making the demo STL…');
      const { demoStl } = await import('./demo-stl.js' + V);
      const { bundles } = resolve(state);
      const parts = await viewer.exportParts([...previewIds(viewer.ids(), bundles)]);
      if (bundles.some((b) => b.id === 'leg_actuator')) {
        parts.push({ body: 'leg_actuators', colour: viewer.colourFor('STL/legs/actuator/Motor_Shell_-_Motor_Shell.stl', 'actuator') });
      }
      const head = bundles.some((b) => b.id === 'head') ? state.camera : 'no-head';
      const file = `OpenG1_demo_${head}_${state.design}_${state.ncolours}-colours.stl`;
      const blob = demoStl(parts, `${head}, ${state.design}, ${state.ncolours} colours`);
      saveBlob(blob, file);
      setStatus(`Saved ${file} (${fmtBytes(blob.size)}). The humanoid-gym README shows how to load it.`);
    } catch (err) {
      console.error(err);
      setStatus('Could not make the demo STL: ' + err.message, true);
    } finally {
      busy = false;
      update(false);
    }
  });

  /* download */
  btn.addEventListener('click', () => download().catch((err) => {
    console.error(err);
    if (err.name !== 'AbortError') setStatus('Download failed: ' + err.message, true);
    finish();
  }));

  function saveBlob(blob, file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function setStatus(t, isErr) {
    status.textContent = t;
    status.classList.toggle('is-err', !!isErr);
  }
  function finish() {
    busy = false;
    btn.classList.remove('is-busy');
    update(false);
  }

  async function download() {
    busy = true;
    btn.disabled = true;
    btn.classList.add('is-busy');
    bar.hidden = false;
    bar.value = 0;
    const name = zipName(state);

    // pick the save target first, while we still have the click's user activation
    let writable = null;
    if (window.showSaveFilePicker) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: name + '.zip', types: [{ description: 'Zip archive', accept: { 'application/zip': ['.zip'] } }] });
        writable = await h.createWritable();
      } catch (e) {
        if (e.name === 'AbortError') { setStatus('Cancelled.'); bar.hidden = true; finish(); return; }
      }
    }

    try {
      await buildZip(name, writable);
    } catch (e) {
      if (writable) await writable.abort().catch(() => {});
      throw e;
    }
  }

  async function buildZip(name, writable) {
    setStatus('Checking the parts repo for the latest files…');
    let t;
    try { t = await liveTree(); } catch (e) { console.info('GitHub API unavailable, using the saved file list:', e.message); t = tree; }

    const g = await guideFor(t, { onPictures: (d, n) => { setStatus(`Drawing the guide's pictures ${d}/${n}…`); } });
    // docs first, so their pictures can be added
    const docTexts = [];
    for (const f of g.files.filter((x) => x.kind === 'doc')) {
      const r = await fetch(rawUrl(t.sha, f.path));
      if (r.ok) docTexts.push([f.path, await r.text()]);
    }
    const imgs = docImages(docTexts, g.byPath).filter((p) => !g.files.some((f) => f.path === p))
      .map((p) => ({ path: p, size: g.byPath.get(p).size, bundle: 'common', kind: 'image' }));
    const files = [...g.files, ...imgs];
    const total = files.reduce((a, f) => a + f.size, 0);
    const enc = new TextEncoder();
    const config = {
      generated: new Date().toISOString(),
      source: { repo: `${REPO.owner}/${REPO.name}`, commit: t.sha, ref: REPO.ref, fileList: t.live ? 'live' : 'saved snapshot' },
      configuration: Object.fromEntries(ROWS.filter((r) => rowVisible(state, r)).map((r) => [r.id, chosen(state, r)])),
      link: location.origin + location.pathname + location.search + '#download',
      files: files.map((f) => ({ path: f.path, bytes: f.size, section: f.bundle, kind: f.kind })),
      guidePictures: [...g.blobs.keys()]
    };
    const docMap = new Map(docTexts);
    const failed = [];
    let got = 0;

    const { downloadZip } = await import('./vendor/client-zip.js' + V);
    const prefix = name + '/';
    const meta = [
      { name: prefix + 'START_HERE.txt', input: startHere(name) },
      { name: prefix + 'BUILD_GUIDE.md', input: g.md },
      { name: prefix + 'BUILD_GUIDE.html', input: guideHtmlDocument(g.html, 'OpenG1 build guide — ' + name, 'openg1-guide-' + name) },
      ...[...g.blobs].map(([p, blob]) => ({ name: prefix + p, input: blob })),
      { name: prefix + 'config.json', input: JSON.stringify(config, null, 2) }
    ];

    async function* entries() {
      yield* meta;
      // keep a few downloads in flight while the zip writes the current one
      const queue = files.map((f) => f);
      const inflight = [];
      const start = (f) => {
        if (docMap.has(f.path)) return { f, p: Promise.resolve(enc.encode(docMap.get(f.path))) };
        return { f, p: fetch(rawUrl(t.sha, f.path)).then((r) => { if (!r.ok) throw new Error(r.status); return r; }) };
      };
      while (queue.length || inflight.length) {
        while (inflight.length < 4 && queue.length) inflight.push(start(queue.shift()));
        const { f, p } = inflight.shift();
        setStatus(`Downloading ${f.path.split('/').pop()}…`);
        try {
          const res = await p;
          if (res instanceof Uint8Array) { got += res.length; bar.value = got / total; yield { name: prefix + f.path, input: res }; continue; }
          const counted = res.body.pipeThrough(new TransformStream({
            transform(chunk, c) { got += chunk.length; bar.value = Math.min(1, got / total); c.enqueue(chunk); }
          }));
          yield { name: prefix + f.path, input: counted, size: f.size };
        } catch (e) {
          failed.push(`${f.path} (${e.message})`);
        }
      }
      if (failed.length) {
        yield { name: prefix + 'DOWNLOAD_REPORT.txt', input: 'These files could not be downloaded and are missing from the zip:\n\n' + failed.join('\n') + '\n\nTry again, or get them from ' + `https://github.com/${REPO.owner}/${REPO.name}/tree/${t.sha}` + '\n' };
      }
    }

    const zip = downloadZip(entries());
    if (writable) {
      await zip.body.pipeTo(writable);
    } else {
      saveBlob(await zip.blob(), name + '.zip');
    }
    bar.value = 1;
    setStatus(failed.length ? `Saved ${name}.zip, but ${failed.length} file(s) failed: see DOWNLOAD_REPORT.txt inside.` : `Saved ${name}.zip (${fmtBytes(total)}). Open BUILD_GUIDE.html to start.`, failed.length > 0);
    finish();
  }

  /* go */
  renderRows();
  snapshotTree().then((t) => {
    tree = t;
    el.querySelector('[data-cfg-sha]').textContent = t.sha.slice(0, 7);
    update(false);
  }).catch(() => setStatus('Could not load the file list.', true));
  coloursChanged(false);
  update(false);

  // Start loading the preview as soon as the page is idle, so it's usually ready by the time
  // anyone scrolls down; or straight away if the section is already near the screen.
  let started = false;
  async function startViewer() {
    if (started) return;
    started = true;
    try {
      const { createViewer } = await import('./viewer.js' + V);
      const hint = el.querySelector('[data-cfg-hint]');
      const lostBox = el.querySelector('[data-cfg-lost]');
      viewer = createViewer(view, {
        base: HERE + 'preview/',
        onProgress: (f, done) => { viewStatus.textContent = done ? '' : `Loading preview ${Math.round(f * 100)}%`; },
        onState: (st) => {
          if ('interactive' in st && hint) {
            hint.textContent = st.interactive ? 'Drag to turn · scroll or pinch to zoom · Esc to finish' : 'Click or tap to turn and zoom';
          }
          if ('lost' in st && lostBox) lostBox.hidden = !st.lost;
        }
      });
      viewer.setColours(coloursOf(state), roleFor(state));
      await viewer.ready;
      viewerReady = true;
      update(true);
      el.querySelector('[data-cfg-fit]')?.addEventListener('click', () => viewer.fit());
    } catch (err) {
      console.error(err);
      viewStatus.textContent = 'The 3D preview needs WebGL and a recent browser. Downloads still work.';
    }
  }
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); startViewer(); } }, { rootMargin: '600px' });
  io.observe(view);
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  if (document.readyState === 'complete') idle(startViewer);
  else window.addEventListener('load', () => idle(startViewer), { once: true });
}

const root = document.querySelector('[data-cfg]');
if (root) init(root);
