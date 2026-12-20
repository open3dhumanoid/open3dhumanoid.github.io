/* Live 3D preview of the selected configuration, drawn like the rest of the site:
   paper-coloured parts with ink outlines. Parts that aren't in the download stay
   as faint phantom lines so you can see what's missing. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, BufferGeometry, BufferAttribute, Mesh, MeshLambertMaterial,
  LineSegments, LineBasicMaterial, EdgesGeometry, Group, HemisphereLight, DirectionalLight, Box3, Vector3,
  RingGeometry, MeshBasicMaterial, SRGBColorSpace, DoubleSide, OrbitControls
} from './vendor/three-bundle.min.js';

const STYLES = {
  link:     { fill: 0xf6f0dc, edge: 0x1e1c17 },
  torso:    { fill: 0xf1e8cc, edge: 0x1e1c17 },
  actuator: { fill: 0xe9b39d, edge: 0x7a2610 },
  head:     { fill: 0x4a4639, edge: 0x1e1c17 },
  camera:   { fill: 0x8ea3d6, edge: 0x1f3570 }
};
const GHOST = 0x5a5240;

function decode(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x5031474f) throw new Error('bad preview file'); // 'OG1P'
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
  const lo = [dv.getFloat32(12, true), dv.getFloat32(16, true), dv.getFloat32(20, true)];
  const hi = [dv.getFloat32(24, true), dv.getFloat32(28, true), dv.getFloat32(32, true)];
  const q = new Int16Array(buf, 36, nv * 3);
  const pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) {
    const a = i % 3;
    pos[i] = lo[a] + (q[i] + 32768) / 65535 * (hi[a] - lo[a]);
  }
  let off = 36 + nv * 6;
  if (nv % 2) off += 2;
  const idx = nv < 65536 ? new Uint16Array(buf, off, nt * 3) : new Uint32Array(buf, off, nt * 3);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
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
  const ringMat = new MeshBasicMaterial({ color: 0xb5391a, side: DoubleSide, transparent: true, opacity: 0.55 });
  floor.add(new Mesh(new RingGeometry(330, 333, 128), ringMat));
  floor.add(new Mesh(new RingGeometry(250, 251.5, 128), new MeshBasicMaterial({ color: 0x1e1c17, side: DoubleSide, transparent: true, opacity: 0.25 })));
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

  const pieces = new Map(); // id -> { fillMat, edgeMat, mesh, edges, on, t }
  let active = new Set();
  let visible = false;
  let raf = 0;
  let animating = false;

  function setPieceTarget(p) {
    p.target = active.has(p.id) ? 1 : 0;
  }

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
      p.edgeMat.color.setHex(on > 0.5 ? STYLES[p.style].edge : GHOST);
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
    if (moving || damping || controls.autoRotate || animating) raf = requestAnimationFrame(frame);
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

  async function load() {
    const index = await (await fetch(base + 'index.json')).json();
    const ids = Object.keys(index.pieces);
    let done = 0;
    await Promise.all(ids.map(async (id) => {
      const info = index.pieces[id];
      try {
        const buf = await (await fetch(base + info.file)).arrayBuffer();
        const g = decode(buf);
        const st = STYLES[info.style] || STYLES.link;
        const fillMat = new MeshLambertMaterial({ color: st.fill, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const edgeMat = new LineBasicMaterial({ color: st.edge, transparent: true });
        const mesh = new Mesh(g, fillMat);
        const edges = new LineSegments(new EdgesGeometry(g, 32), edgeMat);
        robot.add(mesh, edges);
        const p = { id, style: info.style in STYLES ? info.style : 'link', fillMat, edgeMat, mesh, edges, t: 0, target: 0 };
        pieces.set(id, p);
        setPieceTarget(p);
      } catch (err) {
        console.warn('preview piece failed', id, err);
      }
      onProgress && onProgress(++done, ids.length);
    }));
    for (const p of pieces.values()) p.t = p.target; // first view: no fade-in
    fit();
  }

  const ready = load();

  return {
    ready,
    ids: () => [...pieces.keys()],
    setActive(ids, { refit = false } = {}) {
      active = new Set(ids);
      for (const p of pieces.values()) setPieceTarget(p);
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
