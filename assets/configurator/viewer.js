/* Live 3D preview of the selected configuration, drawn like the rest of the site: parts filled in
   the chosen print colours with ink outlines. Parts that aren't in the download stay as faint
   phantom lines. It also draws the build guide's pictures, off screen, with the same renderer.

   Kept light so it runs on modest laptops and phones:
   - robot.pack is a light copy of every part (about 65k triangles); the detailed copies
     (detail.pack, loose.pack) are only fetched when the guide's pictures are drawn
   - parts are merged into a handful of batches (one per colour), so a frame is ~10 draw calls
   - it only draws when something changes (no idle animation), and never while off screen
   - one WebGL context for everything, and it recovers if the browser drops it
   - the page keeps scrolling over it until you click or tap it */
const V = new URL(import.meta.url).search; // same ?v= as the page loaded, see configurator.js
const {
  Scene, PerspectiveCamera, WebGLRenderer, WebGLRenderTarget, BufferGeometry, BufferAttribute, Mesh,
  MeshLambertMaterial, LineSegments, LineBasicMaterial, Group, HemisphereLight, DirectionalLight, Box3,
  Vector3, Color, RingGeometry, MeshBasicMaterial, SRGBColorSpace, DoubleSide, OrbitControls
} = await import('./vendor/three-bundle.min.js' + V);

const INK = 0x1e1c17;
const GHOST = 0x5a5240;
const CAMERA = { fill: 0x8ea3d6, edge: 0x1f3570 }; // bought parts (camera stand-ins) keep their own colour
const GLASS = { fill: 0xcfeaff, edge: 0x7fa8c8 };    // clear parts (the cyber brain dome): see-through, own colour
const GLASS_OPACITY = 0.16, GLASS_EDGE_OPACITY = 0.3;
const HOME = { target: [0, 700, 0], pos: [2300, 1250, 2900] };

/* Fill and outline colours for a part: its role colour (primary / secondary), a little darker for
   the actuator parts inside the joints so they read as separate pieces. */
function shade(style, hex) {
  if (style === 'camera') return CAMERA;
  if (style === 'glass') return GLASS;
  const c = new Color(hex);
  if (style === 'actuator') c.multiplyScalar(0.82);
  const hsl = c.getHSL({});
  const edge = hsl.l < 0.32 ? new Color().setHSL(hsl.h, hsl.s * 0.6, Math.min(0.62, hsl.l + 0.32)) : new Color(INK);
  return { fill: c.getHex(), edge: edge.getHex() };
}
const bucketOf = (style, role) => style === 'camera' || style === 'glass' ? style : (style === 'actuator' ? 'act:' : 'part:') + role;
const styleOfBucket = (b) => b === 'camera' || b === 'glass' ? b : b.startsWith('act:') ? 'actuator' : 'link';
const roleOfBucket = (b) => b.split(':')[1] || 'primary';

export function createViewer(host, { base, onProgress, onState } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cfg-canvas';
  host.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  let dprCap = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dprCap);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 10, 20000);
  scene.add(new HemisphereLight(0xfffaf0, 0x8a7d5c, 2.2));
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(1, 1.6, 1.2);
  scene.add(sun);

  // robot parts are z-up in mm; three.js is y-up
  const robot = new Group();
  robot.rotation.x = -Math.PI / 2;
  scene.add(robot);

  const floor = new Group();
  floor.add(new Mesh(new RingGeometry(330, 333, 96), new MeshBasicMaterial({ color: 0xb5391a, side: DoubleSide, transparent: true, opacity: 0.55 })));
  floor.add(new Mesh(new RingGeometry(250, 251.5, 96), new MeshBasicMaterial({ color: INK, side: DoubleSide, transparent: true, opacity: 0.25 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.5;
  scene.add(floor);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 300;
  controls.maxDistance = 6000;
  controls.target.set(...HOME.target);
  camera.position.set(...HOME.pos);

  /* ---- data: one entry per part, from robot.pack (live) and, later, detail/loose.pack */
  let index = null;
  const live = new Map();    // id -> geometry data (light)
  const detail = new Map();  // id -> geometry data (detailed, for pictures)
  let active = new Set();
  let hidden = new Set();  // not drawn at all (alternatives to the chosen parts)
  let colours = { primary: '#ece6d6', secondary: '#2d2c29' };
  let roleOf = () => 'primary';

  const packs = {};
  function getPack(name, progress) {
    if (!packs[name]) {
      packs[name] = (async () => {
        const res = await fetch(base + name + V);
        if (!res.ok) throw new Error(name + ' ' + res.status);
        const total = +res.headers.get('content-length') || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          got += value.length;
          progress && total && progress(got / total);
        }
        let bytes = new Uint8Array(got);
        let o = 0;
        for (const c of chunks) { bytes.set(c, o); o += c.length; }
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) { // gzip (some servers will already have unpacked it)
          bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
        }
        return bytes.buffer;
      })();
      packs[name].catch(() => { delete packs[name]; }); // allow a retry
    }
    return packs[name];
  }

  /* positions (dequantised), normals and index arrays for one part */
  function partData(buf, info, style) {
    const I = info.nv >= 65536 ? Uint32Array : Uint16Array;
    const q = new Uint16Array(buf, info.pos, info.nv * 3);
    const pos = new Float32Array(info.nv * 3);
    const lo = info.lo, k = [0, 1, 2].map((a) => (info.hi[a] - info.lo[a]) / 4095);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = lo[0] + q[i] * k[0];
      pos[i + 1] = lo[1] + q[i + 1] * k[1];
      pos[i + 2] = lo[2] + q[i + 2] * k[2];
    }
    const idx = new I(buf, info.idx, info.nt * 3);
    const edge = new I(buf, info.edge, info.ne * 2);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(new BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return { pos, nrm: g.getAttribute('normal').array, idx, edge, style, lo: info.lo, hi: info.hi };
  }

  /* Merge parts into one mesh + one outline set per colour bucket. Returns a Group and its
     geometries (so they can be freed). mode: 'solid' or 'ghost' (outlines only, faint). */
  const mats = new Map();
  function matsFor(bucket) {
    if (!mats.has(bucket)) {
      const glass = bucket === 'glass';     // see-through: drawn after the solid parts, without hiding them
      mats.set(bucket, {
        fill: new MeshLambertMaterial(glass
          ? { transparent: true, opacity: GLASS_OPACITY, depthWrite: false, side: DoubleSide }
          : { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
        edge: new LineBasicMaterial(glass ? { transparent: true, opacity: GLASS_EDGE_OPACITY, depthWrite: false } : {})
      });
    }
    return mats.get(bucket);
  }
  const ghostMat = new LineBasicMaterial({ color: GHOST, transparent: true, opacity: 0.16, depthWrite: false });
  function paintMats() {
    for (const [bucket, m] of mats) {
      const s = shade(styleOfBucket(bucket), colours[roleOfBucket(bucket)] || colours.primary);
      m.fill.color.setHex(s.fill);
      m.edge.color.setHex(s.edge);
    }
  }

  function batch(ids, data, mode) {
    const groups = new Map();
    for (const id of ids) {
      const d = data.get(id);
      if (!d) continue;
      const key = mode === 'ghost' ? 'ghost' : bucketOf(d.style, roleOf(id));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    }
    const out = new Group();
    const geoms = [];
    for (const [key, list] of groups) {
      let nv = 0, nt = 0, ne = 0;
      for (const d of list) { nv += d.pos.length / 3; nt += d.idx.length; ne += d.edge.length; }
      const pos = new Float32Array(nv * 3);
      const nrm = mode === 'ghost' ? null : new Float32Array(nv * 3);
      const tri = mode === 'ghost' ? null : new Uint32Array(nt);
      const edg = new Uint32Array(ne);
      let v = 0, t = 0, e = 0;
      for (const d of list) {
        pos.set(d.pos, v * 3);
        if (nrm) nrm.set(d.nrm, v * 3);
        if (tri) for (let i = 0; i < d.idx.length; i++) tri[t + i] = d.idx[i] + v;
        for (let i = 0; i < d.edge.length; i++) edg[e + i] = d.edge[i] + v;
        v += d.pos.length / 3; t += d.idx.length; e += d.edge.length;
      }
      const P = new BufferAttribute(pos, 3);
      const eg = new BufferGeometry();
      eg.setAttribute('position', P);
      eg.setIndex(new BufferAttribute(edg, 1));
      geoms.push(eg);
      if (mode === 'ghost') { out.add(new LineSegments(eg, ghostMat)); continue; }
      const mg = new BufferGeometry();
      mg.setAttribute('position', P);
      mg.setAttribute('normal', new BufferAttribute(nrm, 3));
      mg.setIndex(new BufferAttribute(tri, 1));
      geoms.push(mg);
      const m = matsFor(key);
      const mesh = new Mesh(mg, m.fill), lines = new LineSegments(eg, m.edge);
      if (key === 'glass') mesh.renderOrder = lines.renderOrder = 1;
      out.add(mesh, lines);
    }
    paintMats();
    return { group: out, geoms };
  }

  let shown = null;  // current live batches
  function rebuild() {
    if (!index) return;
    if (shown) { robot.remove(shown.solid.group, shown.ghost.group); [...shown.solid.geoms, ...shown.ghost.geoms].forEach((g) => g.dispose()); }
    const ids = [...live.keys()];
    shown = {
      solid: batch(ids.filter((id) => active.has(id)), live, 'solid'),
      ghost: batch(ids.filter((id) => !active.has(id) && !hidden.has(id)), live, 'ghost')
    };
    robot.add(shown.solid.group, shown.ghost.group);
    kick();
  }

  async function load() {
    const [idx, buf] = await Promise.all([
      fetch(base + 'index.json' + V).then((r) => { if (!r.ok) throw new Error('index.json ' + r.status); return r.json(); }),
      getPack('robot.pack', (f) => onProgress && onProgress(f))
    ]);
    index = idx;
    for (const [id, info] of Object.entries(index.pieces)) if (info.live) live.set(id, partData(buf, info.live, info.style));
    rebuild();
    onProgress && onProgress(1, true);
    fit();
  }

  /* ---- drawing: only when something changed, never while off screen */
  let visible = false;
  let raf = 0;
  let slow = 0;
  let last = 0;
  // raf: 0 = idle, -1 = inside a frame (so events fired while drawing don't queue another), else the
  // id of the one queued frame. Only ever one frame is queued.
  function frame(t) {
    raf = -1;
    if (!visible || lost) { raf = 0; return; }
    const moving = controls.update();
    renderer.render(scene, camera);
    // if frames are slow while turning, drop the resolution a step
    if (last && moving) {
      slow = (t - last > 45) ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 12 && dprCap > 1) { dprCap = 1; renderer.setPixelRatio(1); slow = 0; sizeCanvas(); }
    }
    last = moving ? t : 0;
    raf = moving ? requestAnimationFrame(frame) : 0;
  }
  const kick = () => { if (raf === 0 && visible && !lost) raf = requestAnimationFrame(frame); };
  controls.addEventListener('change', kick);

  function sizeCanvas() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return false;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  }
  new ResizeObserver(() => { if (sizeCanvas()) kick(); }).observe(host);
  new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    if (!visible) setInteractive(false);
    kick();
  }).observe(host);

  /* ---- interaction: the page scrolls over the preview until it's clicked or tapped */
  let interactive = false;
  function setInteractive(on) {
    if (interactive === on) return;
    interactive = on;
    controls.enabled = on;
    canvas.style.touchAction = on ? 'none' : 'pan-y';
    host.classList.toggle('is-active', on);
    onState && onState({ interactive: on });
  }
  setInteractive(true);
  setInteractive(false);
  canvas.addEventListener('pointerdown', () => setInteractive(true), { capture: true });
  document.addEventListener('pointerdown', (e) => { if (!host.contains(e.target)) setInteractive(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setInteractive(false); });

  /* ---- if the browser takes the graphics context away (low memory, GPU reset), wait for it back */
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    onState && onState({ lost: true });
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    onState && onState({ lost: false });
    kick();
  });

  function fit() {
    const box = new Box3();
    for (const id of active) {
      const d = live.get(id);
      if (!d) continue;
      // part bounds are z-up (robot frame); the scene is y-up
      box.expandByPoint(new Vector3(d.lo[0], d.lo[2], -d.hi[1]));
      box.expandByPoint(new Vector3(d.hi[0], d.hi[2], -d.lo[1]));
    }
    if (box.isEmpty()) return;
    const c = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const v = (camera.fov * Math.PI / 180) / 2;
    const hz = Math.atan(Math.tan(v) * camera.aspect);
    const w = Math.max(size.x, size.z);
    const dist = Math.max(size.y / 2 / Math.tan(v), w / 2 / Math.tan(hz)) * 1.1 + w / 2;
    const dir = camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(c);
    camera.position.copy(c).addScaledVector(dir, Math.max(dist, 500));
    controls.update();
    kick();
  }

  /* ---- pictures for the build guide: same renderer, drawn into an off-screen target */
  let pic = null;
  function picCtx() {
    if (pic) return pic;
    const sc = new Scene();
    sc.add(new HemisphereLight(0xfffaf0, 0x8a7d5c, 2.2));
    const light = new DirectionalLight(0xffffff, 1.5);
    sc.add(light, light.target);
    const g = new Group();
    g.rotation.x = -Math.PI / 2;
    sc.add(g);
    pic = { sc, g, light, cam: new PerspectiveCamera(22, 1, 10, 20000), targets: new Map() };
    return pic;
  }
  function targetFor(w, h) {
    const key = w + 'x' + h;
    if (!pic.targets.has(key)) {
      const rt = new WebGLRenderTarget(w, h, { samples: 4 });
      rt.texture.colorSpace = SRGBColorSpace;
      pic.targets.set(key, rt);
    }
    return pic.targets.get(key);
  }

  /* detailed copies of these parts (placed and loose), fetched once */
  async function ensureDetail(ids) {
    await ready;
    const need = ids.filter((id) => id && !detail.has(id) && index.pieces[id]);
    if (!need.length) return;
    const placed = need.filter((id) => index.pieces[id].detail && !index.pieces[id].loose);
    const loose = need.filter((id) => index.pieces[id].loose);
    if (placed.length) { const buf = await getPack('detail.pack'); placed.forEach((id) => detail.set(id, partData(buf, index.pieces[id].detail, index.pieces[id].style))); }
    if (loose.length) { const buf = await getPack('loose.pack'); loose.forEach((id) => detail.set(id, partData(buf, index.pieces[id].detail, index.pieces[id].style))); }
  }

  /* full: drawn solid; ghost: faint outlines for context; dir: view direction (x front, y up, z robot's right) */
  async function picture({ full = [], ghost = [], size = [800, 1000], dir = [1, 0.45, 1.25], fov = 22, margin = 1.08 }) {
    if (lost) return null;
    await ensureDetail([...full, ...ghost]);
    const P = picCtx();
    const data = (id) => detail.get(id) || live.get(id);
    const mapOf = (ids) => new Map(ids.map((id) => [id, data(id)]).filter(([, d]) => d));
    const solid = batch(full, mapOf(full), 'solid');
    if (!solid.group.children.length) return null;
    const ghostIds = ghost.filter((id) => !full.includes(id));
    const gh = batch(ghostIds, mapOf(ghostIds), 'ghost');
    P.g.add(solid.group, gh.group);
    try {
      const box = new Box3();
      P.sc.updateMatrixWorld(true);
      solid.group.children.forEach((m) => box.expandByObject(m));
      const c = box.getCenter(new Vector3());
      const sz = box.getSize(new Vector3());
      const [w, h] = size;
      const cam = P.cam;
      cam.fov = fov;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const v = (fov * Math.PI / 180) / 2;
      const hz = Math.atan(Math.tan(v) * cam.aspect);
      const d = new Vector3(...dir).normalize();
      // start from the bounding sphere, then tighten until the box's corners just fit the frame
      let dd = sz.length() / 2 / Math.sin(Math.min(v, hz));
      const corner = new Vector3();
      for (let it = 0; it < 3; it++) {
        cam.position.copy(c).addScaledVector(d, dd);
        cam.lookAt(c);
        cam.updateMatrixWorld();
        let m = 0;
        for (let k = 0; k < 8; k++) {
          corner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).project(cam);
          m = Math.max(m, Math.abs(corner.x), Math.abs(corner.y));
        }
        dd *= m * margin;
      }
      cam.position.copy(c).addScaledVector(d, dd);
      cam.lookAt(c);
      P.light.position.copy(cam.position).add(new Vector3(-d.z, 1, d.x).multiplyScalar(dd * 0.5));
      P.light.target.position.copy(c);

      const rt = targetFor(w, h);
      const prevClear = renderer.getClearAlpha();
      renderer.setRenderTarget(rt);
      renderer.setClearAlpha(0);
      renderer.clear();
      renderer.render(P.sc, cam);
      const px = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
      renderer.setRenderTarget(null);
      renderer.setClearAlpha(prevClear);
      kick(); // the live view's canvas is untouched, but make sure it's current

      // GL rows run bottom-up and colours are premultiplied by alpha: flip and un-premultiply
      const img = new ImageData(w, h);
      const out = img.data;
      for (let y = 0; y < h; y++) {
        const src = (h - 1 - y) * w * 4, dst = y * w * 4;
        for (let x = 0; x < w * 4; x += 4) {
          const a = px[src + x + 3];
          if (!a) continue;
          const f = 255 / a;
          out[dst + x] = Math.min(255, px[src + x] * f);
          out[dst + x + 1] = Math.min(255, px[src + x + 1] * f);
          out[dst + x + 2] = Math.min(255, px[src + x + 2] * f);
          out[dst + x + 3] = a;
        }
      }
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.getContext('2d').putImageData(img, 0, 0);
      return await new Promise((res) => cv.toBlob(res, 'image/png'));
    } finally {
      P.g.remove(solid.group, gh.group);
      [...solid.geoms, ...gh.geoms].forEach((g) => g.dispose());
    }
  }

  const ready = load();

  return {
    ready,
    ids: () => [...live.keys()],
    /* part that shows a repo file: itself, or the placed part it is a print copy of */
    pieceFor: (path) => index && (index.pieces[path] ? path : index.alias?.[path]) || null,
    ensureDetail,
    picture,
    /* parts as drawn, for the demo STL: detailed triangles (mm, z up), the colour they have in the
       preview and the simulator body they move with */
    async exportParts(ids) {
      await ensureDetail(ids);
      return ids.filter((id) => index.pieces[id]?.body).map((id) => {
        const d = detail.get(id);
        const { fill } = shade(d.style, colours[roleOf(id)] || colours.primary);
        return { id, body: index.pieces[id].body, colour: '#' + fill.toString(16).padStart(6, '0'), pos: d.pos, idx: d.idx };
      });
    },
    /* the colour of a part that isn't in the preview */
    colourFor(path, style) {
      return '#' + shade(style, colours[roleOf(path)] || colours.primary).fill.toString(16).padStart(6, '0');
    },
    isLost: () => lost,
    /* colours: { primary, secondary } as #rrggbb; role(id) -> 'primary' | 'secondary' */
    setColours(c, role) {
      const roleChanged = role && role !== roleOf;
      colours = { ...colours, ...c };
      if (role) roleOf = role;
      if (roleChanged) rebuild(); else { paintMats(); kick(); }
    },
    setActive(ids, { refit = false, hidden: hide } = {}) {
      const next = new Set(ids);
      const nextHidden = new Set(hide || []);
      const eq = (a, b) => a.size === b.size && [...a].every((id) => b.has(id));
      const same = eq(next, active) && eq(nextHidden, hidden);
      active = next;
      hidden = nextHidden;
      if (!same) rebuild();
      if (refit) fit();
    },
    fit,
    setInteractive,
    reset() {
      controls.target.set(...HOME.target);
      camera.position.set(...HOME.pos);
      controls.update();
      kick();
    }
  };
}
