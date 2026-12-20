/* Live 3D preview of the selected configuration, drawn like the rest of the site: parts filled in
   the chosen print colours with ink outlines. Parts that aren't in the download stay as faint
   phantom lines so you can see what's missing. Also draws the build guide's pictures off screen.

   The meshes come from two packed files made by tools/build_configurator.py: robot.pack (everything
   on the robot, fetched once) and loose.pack (parts only shown as guide thumbnails, fetched on demand). */
import {
  Scene, PerspectiveCamera, WebGLRenderer, BufferGeometry, BufferAttribute, Mesh, MeshLambertMaterial,
  LineSegments, LineBasicMaterial, Group, HemisphereLight, DirectionalLight, Box3, Vector3, Color,
  RingGeometry, MeshBasicMaterial, SRGBColorSpace, DoubleSide, OrbitControls
} from './vendor/three-bundle.min.js';

const INK = 0x1e1c17;
const GHOST = 0x5a5240;
const CAMERA = { fill: 0x8ea3d6, edge: 0x1f3570 }; // bought parts (camera stand-ins) keep their own colour

/* Fill and outline colours for a piece: role colour (primary / secondary), a little darker for
   the actuator parts inside the joints so they read as separate pieces. */
function shade(style, hex) {
  if (style === 'camera') return CAMERA;
  const c = new Color(hex);
  if (style === 'actuator') c.multiplyScalar(0.82);
  const hsl = c.getHSL({});
  const edge = hsl.l < 0.32 ? new Color().setHSL(hsl.h, hsl.s * 0.6, Math.min(0.62, hsl.l + 0.32)) : new Color(INK);
  return { fill: c.getHex(), edge: edge.getHex() };
}

export function createViewer(host, { base, onProgress } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cfg-canvas';
  host.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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

  // floor mark: two rings like the hero drawing
  const floor = new Group();
  floor.add(new Mesh(new RingGeometry(330, 333, 128), new MeshBasicMaterial({ color: 0xb5391a, side: DoubleSide, transparent: true, opacity: 0.55 })));
  floor.add(new Mesh(new RingGeometry(250, 251.5, 128), new MeshBasicMaterial({ color: INK, side: DoubleSide, transparent: true, opacity: 0.25 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.5;
  scene.add(floor);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 700, 0);
  controls.minDistance = 400;
  controls.maxDistance = 6000;
  controls.autoRotateSpeed = 0.8;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotate = !reduce;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  camera.position.set(2300, 1250, 2900);

  const pieces = new Map(); // on the robot: id -> { geom, edgeGeom, style, fillMat, edgeMat, mesh, t, target }
  const loose = new Map();  // thumbnails only: id -> { geom, edgeGeom, style }
  let index = null;
  let active = new Set();
  let colours = { primary: '#ece6d6', secondary: '#2d2c29' };
  let roleOf = () => 'primary';
  let visible = false;
  let raf = 0;

  /* ---- data */
  const packs = {};
  function getPack(name, progress) {
    if (!packs[name]) {
      packs[name] = (async () => {
        const res = await fetch(base + name);
        if (!res.ok) throw new Error(name + ' ' + res.status);
        // read in chunks so the loading line can show real progress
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
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) { // gzip (servers may already have unpacked it)
          bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
        }
        return bytes.buffer;
      })();
    }
    return packs[name];
  }

  function makeGeom(buf, info) {
    const I = info.nv >= 65536 ? Uint32Array : Uint16Array;
    const q = new Uint16Array(buf, info.pos, info.nv * 3);
    const pos = new Float32Array(info.nv * 3);
    const lo = info.lo, k = [0, 1, 2].map((a) => (info.hi[a] - info.lo[a]) / 4095);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = lo[0] + q[i] * k[0];
      pos[i + 1] = lo[1] + q[i + 1] * k[1];
      pos[i + 2] = lo[2] + q[i + 2] * k[2];
    }
    const P = new BufferAttribute(pos, 3);
    const geom = new BufferGeometry();
    geom.setAttribute('position', P);
    geom.setIndex(new BufferAttribute(new I(buf, info.idx, info.nt * 3), 1));
    geom.computeVertexNormals();
    const edgeGeom = new BufferGeometry(); // outlines share the vertex buffer
    edgeGeom.setAttribute('position', P);
    edgeGeom.setIndex(new BufferAttribute(new I(buf, info.edge, info.ne * 2), 1));
    return { geom, edgeGeom, style: info.style };
  }

  async function load() {
    const [idx, buf] = await Promise.all([
      fetch(base + 'index.json').then((r) => r.json()),
      getPack('robot.pack', (f) => onProgress && onProgress(f))
    ]);
    index = idx;
    for (const [id, info] of Object.entries(index.pieces)) {
      if (info.loose) continue;
      const g = makeGeom(buf, info);
      const fillMat = new MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      const edgeMat = new LineBasicMaterial({ transparent: true });
      const mesh = new Mesh(g.geom, fillMat);
      robot.add(mesh, new LineSegments(g.edgeGeom, edgeMat));
      pieces.set(id, { id, ...g, fillMat, edgeMat, mesh, t: 0, target: 0 });
    }
    paint();
    for (const p of pieces.values()) p.t = p.target = active.has(p.id) ? 1 : 0; // first view: no fade-in
    onProgress && onProgress(1, true);
    fit();
  }

  function paint() {
    for (const p of pieces.values()) {
      const s = shade(p.style, colours[roleOf(p.id)] || colours.primary);
      p.fillMat.color.setHex(s.fill);
      p.edgeCol = s.edge;
    }
    kick();
  }

  /* ---- live view */
  function step() {
    let moving = false;
    for (const p of pieces.values()) {
      const d = p.target - p.t;
      if (Math.abs(d) > 0.002) { p.t += d * 0.18; moving = true; } else p.t = p.target;
      const on = p.t;
      p.mesh.visible = on > 0.01;
      p.fillMat.opacity = on;
      p.fillMat.transparent = on < 0.999;
      p.fillMat.depthWrite = on > 0.5;
      p.edgeMat.color.setHex(on > 0.5 ? p.edgeCol : GHOST);
      p.edgeMat.opacity = 0.1 + 0.85 * on;
    }
    return moving;
  }

  function frame() {
    raf = 0;
    if (!visible) return;
    const moving = step();
    const damping = controls.update();
    renderer.render(scene, camera);
    if (moving || damping || controls.autoRotate) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  controls.addEventListener('change', kick);

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; kick(); }).observe(host);

  function fit() {
    scene.updateMatrixWorld(true);
    const box = new Box3();
    for (const p of pieces.values()) if (p.target) box.expandByObject(p.mesh);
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
    kick();
  }

  /* ---- pictures for the build guide, drawn off screen so the live view isn't disturbed */
  let snap = null;
  function snapCtx() {
    if (snap) return snap;
    const c = document.createElement('canvas');
    const r = new WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = SRGBColorSpace;
    r.setPixelRatio(1);
    const sc = new Scene();
    sc.add(new HemisphereLight(0xfffaf0, 0x8a7d5c, 2.2));
    const light = new DirectionalLight(0xffffff, 1.5);
    sc.add(light, light.target);
    const g = new Group();
    g.rotation.x = -Math.PI / 2;
    sc.add(g);
    const ghost = new LineBasicMaterial({ color: GHOST, transparent: true, opacity: 0.16, depthWrite: false });
    snap = { c, r, sc, g, light, ghost, mats: new Map(), cam: new PerspectiveCamera(22, 1, 10, 20000) };
    return snap;
  }
  function snapMats(S, s) {
    const key = s.fill + ':' + s.edge;
    if (!S.mats.has(key)) {
      S.mats.set(key, {
        fill: new MeshLambertMaterial({ color: s.fill, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
        edge: new LineBasicMaterial({ color: s.edge })
      });
    }
    return S.mats.get(key);
  }

  async function ensureLoose(ids) {
    await ready;
    const need = ids.filter((id) => id && !pieces.has(id) && !loose.has(id) && index.pieces[id]);
    if (!need.length) return;
    const buf = await getPack('loose.pack');
    for (const id of need) loose.set(id, makeGeom(buf, index.pieces[id]));
  }

  /* full: drawn solid; ghost: faint outlines for context; dir: view direction (x front, y up, z robot's right) */
  async function picture({ full = [], ghost = [], size = [800, 1000], dir = [1, 0.45, 1.25], fov = 22, margin = 1.08 }) {
    const S = snapCtx();
    S.g.clear();
    const shown = [];
    for (const id of full) {
      const p = pieces.get(id) || loose.get(id);
      if (!p) continue;
      const m = snapMats(S, shade(p.style, colours[roleOf(id)] || colours.primary));
      const mesh = new Mesh(p.geom, m.fill);
      S.g.add(mesh, new LineSegments(p.edgeGeom, m.edge));
      shown.push(mesh);
    }
    if (!shown.length) return null;
    for (const id of ghost) {
      const p = pieces.get(id);
      if (p && !full.includes(id)) S.g.add(new LineSegments(p.edgeGeom, S.ghost));
    }
    S.sc.updateMatrixWorld(true);
    const box = new Box3();
    shown.forEach((m) => box.expandByObject(m));
    const c = box.getCenter(new Vector3());
    const sz = box.getSize(new Vector3());
    const [w, h] = size;
    const cam = S.cam;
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
    S.light.position.copy(cam.position).add(new Vector3(-d.z, 1, d.x).multiplyScalar(dd * 0.5));
    S.light.target.position.copy(c);
    S.r.setSize(w, h, false);
    S.r.render(S.sc, cam);
    return new Promise((res) => S.c.toBlob(res, 'image/png'));
  }

  const ready = load();

  return {
    ready,
    ids: () => [...pieces.keys()],
    /* piece that shows a repo file: itself, or the placed piece it is a print copy of */
    pieceFor: (path) => index && (index.pieces[path] ? path : index.alias?.[path]) || null,
    ensureLoose,
    picture,
    /* colours: { primary, secondary } as #rrggbb; role(id) -> 'primary' | 'secondary' */
    setColours(c, role) {
      colours = { ...colours, ...c };
      if (role) roleOf = role;
      paint();
    },
    setActive(ids, { refit = false } = {}) {
      active = new Set(ids);
      for (const p of pieces.values()) p.target = active.has(p.id) ? 1 : 0;
      if (refit) fit();
      kick();
    },
    fit,
    reset() {
      controls.target.set(0, 700, 0);
      camera.position.set(2300, 1250, 2900);
      kick();
    }
  };
}
