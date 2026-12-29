#!/usr/bin/env python3
"""
Leg, pelvis and whole-robot pictures and joint animations for guides/openg1-build.html, drawn from the STLs in the
parts repo. Also works out where the clickable markers go and writes them into assets/img/openg1/openg1-data.js.

    pip install numpy trimesh manifold3d pyvista pillow fast-simplification
    python tools/leg_art.py ../humanoid [names...]        (needs tools/leg_6512 in the parts repo)

The actuator is drawn from the outside sizes of Berkeley's 6512, not from its print files. Arm pictures aren't made here.
"""
import json, os, re, sys
import numpy as np, trimesh, pyvista as pv, manifold3d as mf
from PIL import Image
pv.OFF_SCREEN = True
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
REPO = os.path.abspath(sys.argv[1]); WANT = set(sys.argv[2:])
OUT = os.path.join(SITE, 'assets', 'img', 'openg1'); LEG = os.path.join(REPO, 'STL', 'legs') + '/'
sys.path[:0] = [HERE, os.path.join(REPO, 'tools', 'leg_6512')]
sys.argv = ['x', LEG, '/tmp']
sys.dont_write_bytecode = True
import recut as rc, ankle as A, build_configurator as bc

LINK, HOUSE, SHELL, GREEN, RED, DARK, BLUE, GOLD = '#cfcec8', '#d27a2c', '#7d8ea8', '#4e9a57', '#c23a20', '#3c3a36', '#8fa9c4', '#d8ad3c'
I4 = np.eye(4)
def m4(m): a = np.eye(4); a[:3] = np.asarray(m)[:3]; return a
def T(*v): a = np.eye(4); a[:3, 3] = v; return a
def rot(deg, ax): return trimesh.transformations.rotation_matrix(np.radians(deg), ax)
def tri(M): return A.tri(M)
cache = {}
def stl(name):
    if name not in cache:
        m = trimesh.load(LEG + name, force='mesh'); m.merge_vertices(); cache[name] = m
    return cache[name]

# ---------------------------------------------------------------- the 6512, t = 0 at the output face, + towards the motor
def cyl(r, a, b, x=0, y=0, n=96): return mf.Manifold.cylinder(b - a, r, r, n).translate([x, y, a])
def holes(R, angs, r, a, b): return [cyl(r, a, b, *rc.pol(R, k), n=24) for k in angs]
ALL16 = [11.25 + 22.5 * k for k in range(16)]; NUTS = rc.mount_angles(0)
LONG = [a for a in ALL16 if min(abs((a - b + 180) % 360 - 180) for b in NUTS) > 5]
gear = tri(cyl(44, 2, 35) - rc.add(cyl(28, 1, 6), *holes(40, NUTS, 1.7, 1, 40), *holes(40, LONG, 3.1, 1, 5), *holes(40, LONG, 1.7, 1, 40)))
outp = tri(cyl(27.5, 0, 8) - rc.add(cyl(4, -1, 5), *holes(20, [60 * k for k in range(6)], 1.7, -1, 9), *holes(20, [30 + 60 * k for k in range(6)], 3.1, -1, 4)))
win = [mf.Manifold.cube([60, 34, 20], True).translate([44, 0, 47]).rotate([0, 0, 90 * k]) for k in range(4)]
shell = tri((cyl(44, 35, 66) - cyl(37, 34, 61)) - rc.add(*win, cyl(12, 60, 67), *holes(40, NUTS, 1.7, 60, 67), *holes(40, LONG, 2.2, 60, 67)))
motor = tri(cyl(34.5, 37, 59))
UNIT = [(gear, HOUSE), (outp, GREEN), (shell, SHELL), (motor, DARK)]
def screw(length, head=2.8, csk=False):
    """head at t = 0, pointing along -t (from behind the actuator towards its output)"""
    h = mf.Manifold.cylinder(1.8, 1.6, 3.2, 24).translate([0, 0, -1.8]) if csk else cyl(head, 0, 3, n=24)
    return tri(cyl(1.5, -length, 0, n=20) + h)

# ---------------------------------------------------------------- left leg, in the pelvis frame
s, c = 0.174010, 0.984744
JT = {'pitch': T(0, 70.452, -102.7), 'roll': m4([[c, 0, -s, 0], [0, 1, 0, 52], [s, 0, c, -30.465]]), 'yaw': T(25.001, 0, -124.12),
      'knee': m4([[c, 0, s, -78.273], [0, 1, 0, 2.1489], [-s, 0, c, -177.34]]), 'cross': T(0, -0.094445, -300.01), 'foot': T(0, 0, A.ROLL_Z)}
W = {'pelvis': I4}; _m = I4
for k in JT: _m = _m @ JT[k]; W[k] = _m
PART = {'pelvis': 'pelvis_left_half_waist.stl', 'pitch': 'left_hip_pitch_link_integrated.stl', 'roll': 'left_hip_roll_link_integrated_yaw.stl',
        'yaw': 'left_hip_yaw_link_knee_integrated_yaw.stl', 'knee': 'left_knee_link_ankle.stl', 'cross': 'left_ankle_cross_6803.stl', 'foot': 'left_ankle_roll_link_ears.stl'}
SEAT = {'waist': ('pelvis', rc.F_WAIST), 'hip_pitch': ('pelvis', rc.F_PITCH), 'hip_roll': ('pitch', rc.F_ROLL), 'hip_yaw': ('roll', rc.F_YAW),
        'knee': ('yaw', rc.F_KNEE), 'ankle_up': ('knee', rc.F_AU), 'ankle_lo': ('knee', rc.F_AL)}
GAP = {'waist': 0, 'hip_pitch': 180, 'hip_roll': 90, 'hip_yaw': 225, 'knee': 270, 'ankle_up': 90, 'ankle_lo': 90}
def seat(j):
    """actuator frame -> pelvis frame"""
    k, F = SEAT[j]; return W[k] @ m4(F.M)
def turned(j): return seat(j) @ rot(GAP[j], [0, 0, 1])   # turned so its nuts meet the screw holes
CRANK = {'ankle_up': m4([[1, 0, 0, 2.9], [0, 0, 1, 34], [0, -1, 0, rc.ANK_UP]]), 'ankle_lo': m4([[1, 0, 0, 2.9], [0, 0, -1, -34], [0, 1, 0, rc.ANK_LO]])}

# ---------------------------------------------------------------- drawing
def poly(m, budget=120000):
    if len(m.faces) > budget:
        import fast_simplification as fs
        v, f = fs.simplify(np.asarray(m.vertices, np.float32), np.asarray(m.faces), target_reduction=1 - budget / len(m.faces)); m = trimesh.Trimesh(v, f)
    return pv.wrap(m)
class Scene:
    def __init__(self, w, h, ss=2):
        self.w, self.h, self.ss = w, h, ss
        self.p = pv.Plotter(off_screen=True, window_size=(w * ss, h * ss), lighting='none'); self.items = []; self.ghosts = []; self.gop = 1
        self.p.set_background('white')
        for d, i in (((1, 1.2, 2.2), .74), ((1.5, -1, .4), .28), ((-1, .3, -.6), .2)): self.p.add_light(pv.Light(position=d, light_type='scene light', intensity=i))
    def add(self, m, col, M=I4, op=1.0, path=None, edges=True, angle=34):
        """path(frame) -> 4x4 applied after M, or None to hide"""
        g = poly(m); acts = [self.p.add_mesh(g, color=col, ambient=.38, diffuse=.75, specular=.05, smooth_shading=False)]
        if edges:
            e = g.clean().extract_feature_edges(angle, boundary_edges=False, non_manifold_edges=False)
            if e.n_points: acts.append(self.p.add_mesh(e, color='#1e1c17', line_width=1.1 * self.ss))
        for a in acts: a.user_matrix = M
        if op < 1: self.ghosts += acts; self.gop = op
        self.items.append((np.asarray(m.vertices)[::max(1, len(m.vertices) // 3000)], M, path, acts)); return self
    def pose(self, n):
        for v, M, path, acts in self.items:
            if path is None: continue
            P = path(n)
            for a in acts:
                a.SetVisibility(P is not None)
                if P is not None: a.user_matrix = P @ M
    def camera(self, d, up=(0, 0, 1), frames=(0,), zoom=.94, extra=None):
        d = np.array(d, float); d /= np.linalg.norm(d); r = np.cross(up, d); r /= np.linalg.norm(r); u = np.cross(d, r)
        pts = []
        for v, M, path, _ in self.items:
            for n in frames:
                P = path(n) if path else I4
                if P is not None: Q = P @ M; pts.append(v @ Q[:3, :3].T + Q[:3, 3])
        pts = np.vstack(pts); x, y = pts @ r, pts @ u; cx, cy = (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
        scale = max((y.max() - y.min()) / 2, (x.max() - x.min()) / 2 * self.h / self.w) / zoom
        foc = r * cx + u * cy + d * (pts @ d).mean()
        cam = self.p.camera; cam.focal_point = foc; cam.position = foc + d * 4000; cam.up = u; self.p.enable_parallel_projection(); cam.parallel_scale = scale
        cam.clipping_range = (100, 9000); self.v = (r, u, cx, cy, scale)
    def at(self, X):
        """world point -> % across, % down"""
        r, u, cx, cy, s_ = self.v; X = np.asarray(X)[:3]
        return round(50 + 50 * (X @ r - cx) / (s_ * self.w / self.h), 2), round(50 - 50 * (X @ u - cy) / s_, 2)
    def raw(self):
        # drawn on white and on black: the difference gives the transparency, see-through parts included
        def on(bg):
            self.p.set_background(bg); self.p.render(); return np.asarray(self.p.screenshot(None, return_img=True), np.float32)[..., :3]
        w, b = on('white'), on('black'); al = np.clip(255 - (w - b).mean(2, keepdims=True), 0, 255)
        return np.concatenate([b, al], 2)
    def shot(self):
        """software OpenGL has no reliable transparency, so see-through parts are blended: one picture with them, one without"""
        full = self.raw()
        if self.ghosts:
            for g in self.ghosts: g.SetVisibility(False)
            solid = self.raw()
            for g in self.ghosts: g.SetVisibility(True)
            full = solid + (full - solid) * self.gop
        a = full.reshape(self.h, self.ss, self.w, self.ss, 4).mean((1, 3))
        a[..., :3] = np.clip(a[..., :3] / np.maximum(a[..., 3:] / 255, 1e-3), 0, 255)
        return Image.fromarray(a.round().astype(np.uint8), 'RGBA')
    def save(self, name): self.shot().save(os.path.join(OUT, name), quality=88, method=6); print(name, flush=True)

def ease(n, a, b):
    t = np.clip((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def slide(vec, a, b, show=0):
    """arrives along vec between frames a and b; hidden before `show`"""
    return lambda n: None if n < show else T(*(np.array(vec, float) * (1 - ease(n, a, b))))
def axis(j): return seat(j)[:3, 2]           # towards the motor
def unit(S, j, path, which=(0, 1, 2, 3)):
    for i in which: S.add(UNIT[i][0], UNIT[i][1], turned(j), path=path)
def behind(S, j, a, b, L=12, far=45, angs=None, floor=4.0, csk=True):
    t = axis(j); q = screw(L, csk=csk)
    for g in angs or rc.mount_angles(GAP[j]): S.add(q, RED, seat(j) @ T(*rc.pol(40, g), 66 + floor), path=slide(t * far, a, b, a), edges=False)
def link(S, k, path=None, op=1.0, col=LINK): S.add(stl(PART[k]), col, W[k], op, path)

def anim(name, build, d):
    S = Scene(480, 400); build(S); S.camera(d, frames=range(0, 48, 3))
    sheet = Image.new('RGBA', (480 * 8, 400 * 6), (0, 0, 0, 0))
    for n in range(48): S.pose(n); sheet.paste(S.shot(), (n % 8 * 480, n // 8 * 400))
    S.p.close(); sheet.save(os.path.join(OUT, f'anim_{name}.webp'), quality=80, method=6); print('anim', name, flush=True)
GH = .28
def a_waist(S):
    link(S, 'pelvis', op=GH); S.add(stl('pelvis_right_half_waist.stl'), LINK, op=GH)
    unit(S, 'waist', slide((0, 0, 110), 0, 11), (2, 3)); q = screw(10)
    for g in rc.mount_angles(0): S.add(q, RED, seat('waist') @ T(*rc.pol(40, g), 61) @ rot(180, [1, 0, 0]), path=slide((0, 0, 100), 12, 20, 12), edges=False)
    unit(S, 'waist', slide((0, 0, 110), 21, 33, 21), (0, 1)); S.add(stl('waist_yaw_link_integrated.stl'), LINK, path=slide((0, 0, 90), 34, 46, 34))
def a_pitch(S):
    link(S, 'pelvis', op=GH); unit(S, 'hip_pitch', slide((0, 100, 0), 0, 15)); behind(S, 'hip_pitch', 18, 27, floor=4.45); link(S, 'pitch', slide((0, 90, 0), 30, 45, 30))
def a_roll(S):
    link(S, 'pitch', op=GH); o = -axis('hip_roll'); unit(S, 'hip_roll', slide(o * 100, 0, 15)); behind(S, 'hip_roll', 18, 27); link(S, 'roll', slide(o * 90, 30, 45, 30))
def a_yaw(S):
    up = axis('hip_yaw'); j = W['roll'][:3, :3] @ np.array([0, 0, -1.])
    link(S, 'roll', op=GH); far = slide(j * 95, 18, 31); unit(S, 'hip_yaw', far)
    link(S, 'yaw', lambda n: T(*(j * (95 * (1 - ease(n, 18, 31)) + 60 * (1 - ease(n, 0, 14))))))
    behind(S, 'hip_yaw', 34, 45, far=60, angs=[101.25, 78.75, 168.75, 191.25, 258.75, 281.25])
def a_knee(S):
    link(S, 'yaw', op=GH); unit(S, 'knee', slide((0, 100, 0), 0, 15)); behind(S, 'knee', 18, 27); link(S, 'knee', slide((0, 90, 0), 30, 45, 30))
def a_ankle(S):
    link(S, 'knee', op=GH)
    for j, sg in (('ankle_up', 1), ('ankle_lo', -1)):
        unit(S, j, slide((0, 100 * sg, 0), 0, 13)); behind(S, j, 16, 22, far=30)
        S.add(stl('ankle_crank.stl'), DARK, W['knee'] @ CRANK[j], path=slide((0, 60 * sg, 0), 25, 32, 25))
    link(S, 'foot', slide((0, 0, -60), 34, 43, 34)); link(S, 'cross', slide((0, 0, -60), 34, 43, 34), col=GOLD)
ANIMS = {'waist': (a_waist, (1, .9, .75)), 'hip_pitch': (a_pitch, (1, 1.1, .45)), 'hip_roll': (a_roll, (1.4, .9, .35)), 'hip_yaw': (a_yaw, (1, 1, .3)),
         'knee': (a_knee, (.9, 1.3, .35)), 'ankle': (a_ankle, (.75, 1.2, .35))}

# ---------------------------------------------------------------- stills with markers
def pt(j, t=0): return (seat(j) @ [0, 0, t, 1])[:3]
def part(img, add, d, marks):
    S = Scene(520, 440); add(S); S.camera(d, zoom=.9); S.save(img); S.p.close(); return [S.at(x) for x in marks]
def parts():
    k = lambda key: (lambda S: link(S, key)); wp = lambda key, v: (W[key] @ [*v, 1])[:3]; mir = lambda v: np.array(v) * [1, -1, 1]
    def pel(S): link(S, 'pelvis'); S.add(stl('pelvis_right_half_waist.stl'), LINK)
    def foot(S): link(S, 'foot'); link(S, 'cross', col=GOLD)
    return {
        'pelvis': part('part_pelvis.webp', pel, (1, .8, .6), [pt('hip_pitch', 4), pt('waist', 4), mir(pt('hip_pitch', 4))]),
        'waist': part('part_waist.webp', lambda S: S.add(stl('waist_yaw_link_integrated.stl'), LINK), (1, .8, .6), [(0, 0, 18), (0, 0, 80)]),
        'hip_pitch_link': part('part_hip_pitch_link.webp', k('pitch'), (1.3, -.8, .5), [wp('pitch', (0, 0, 0)), pt('hip_roll', 4)]),
        'hip_roll_link': part('part_hip_roll_link.webp', k('roll'), (-1, .75, -.45), [wp('roll', (33.5, 0, 0)), pt('hip_yaw', 4)]),
        'thigh': part('part_thigh.webp', k('yaw'), (.9, 1.2, .5), [wp('yaw', (0, 0, 0)), pt('knee', 4)]),
        'shin': part('part_shin.webp', k('knee'), (.9, 1.2, .35), [wp('knee', (0, 34, 0)), pt('ankle_up', 4), wp('knee', (2.9, 34, rc.ANK_LO))]),
        'foot': part('part_foot.webp', foot, (1, 1, .8), [wp('cross', (0, 7.6, 0))])}
def fig_leg():
    order = ['pelvis', 'pitch', 'roll', 'yaw', 'knee', 'cross', 'foot']; S = Scene(1160, 1500)
    ex = dict(pelvis=(0, 0, 0), pitch=(0, 95, 0), roll=(95, 95, -15), yaw=(95, 95, -105), knee=(95, 185, -130), cross=(95, 185, -185), foot=(95, 185, -245))
    view = lambda a: rot(a, [0, 0, 1])
    for a, dx in ((0, 0), (-52, 1)):
        off = np.array([-.62, 1, 0]) / np.linalg.norm([-.62, 1, 0]) * 430 * dx
        for k in order: S.add(stl(PART[k]), GOLD if k == 'cross' else LINK, T(*off) @ view(a) @ T(*ex[k]) @ W[k])
        for j, dr in (('hip_pitch', 'pelvis'), ('hip_roll', 'pitch'), ('hip_yaw', 'roll'), ('knee', 'yaw'), ('ankle_up', 'knee'), ('ankle_lo', 'knee')):
            for m, col in UNIT: S.add(m, col, T(*off) @ view(a) @ T(*ex[dr]) @ turned(j))
    S.camera((1, .62, .28), zoom=.96); S.save('fig_leg.webp'); S.p.close()
def cut(m, M, box): return tri(rc.man(m).transform(M[:3]) ^ box)
def fig_waist():
    S = Scene(560, 1178); b = mf.Manifold.cube([400, 800, 800]).translate([-400, -400, -500])
    S.add(cut(stl(PART['pelvis']), I4, b), '#a9abb0'); S.add(cut(stl('pelvis_right_half_waist.stl'), I4, b), '#a9abb0'); S.add(cut(stl('waist_yaw_link_integrated.stl'), I4, b), BLUE)
    for m, col in UNIT: S.add(cut(m, turned('waist'), b), col)
    for m, col in UNIT:
        S.add(m, col, turned('hip_pitch')); S.add(m, col, np.diag([1, -1, 1, 1]) @ turned('hip_pitch'))
    S.camera((1, .0001, .12), zoom=.95); S.save('fig_waist.webp'); S.p.close()
def fig_hip_yaw():
    S = Scene(1050, 650); o = W['roll'].copy(); inv = np.linalg.inv(o); full = mf.Manifold.cube([900] * 3, True); half = mf.Manifold.cube([900, 900, 900]).translate([-450, -900, -450])
    top = mf.Manifold.cube([900, 900, 900]).translate([-450, -450, -230]) ; L = lambda k: inv @ W[k]
    for dx, box in ((0, half ^ top), (230, top)):
        M = T(dx, 0, 0)
        def g(m, X, col, lift=0): S.add(tri(rc.man(m).transform(X[:3]) ^ box), col, M @ T(0, 0, lift))
        e = 0 if dx == 0 else -70
        g(stl(PART['roll']), I4, LINK); g(stl(PART['yaw']), L('yaw'), BLUE, 2 * e)
        for m, col in UNIT: g(m, inv @ turned('hip_yaw'), col, e)
        q = screw(12, csk=True)
        for a in [101.25, 78.75, 168.75, 191.25, 258.75, 281.25]:
            X = inv @ seat('hip_yaw') @ T(*rc.pol(40, a), 70)
            if dx or X[1, 3] <= 0: S.add(q, RED, M @ T(0, 0, 0 if dx == 0 else 60) @ X, edges=False)
    S.camera((.35, 1, .22), zoom=.95); S.save('fig_hip_yaw.webp'); S.p.close()
def fig_units():
    S = Scene(1200, 380)
    for i, X in enumerate((rot(180, [1, 0, 0]), I4)):
        for m, col in UNIT: S.add(m, col, T(0, 130 * i, 33) @ X @ T(0, 0, -33))
    for i, (m, col, z) in enumerate(((outp, GREEN, 0), (gear, HOUSE, 2), (motor, DARK, 37), (shell, SHELL, 35))): S.add(m, col, T(0, 270 + 115 * i, 0) @ rot(180, [1, 0, 0]) @ T(0, 0, -z - (6 if i == 0 else 0)))
    S.camera((1, -.15, .75), zoom=.93); S.save('fig_actuator_parts.webp'); S.p.close()

# ---------------------------------------------------------------- whole robot
def robot_parts(pose):
    src = open(os.path.join(REPO, 'STL', 'robot_assembly.scad')).read(); mods = bc.parse_modules(src); fr = bc.frames(); out = []
    ax = {m.group(1): (m.group(2), json.loads(m.group(3))) for m in re.finditer(r'module\s+(\w+)\s*\(\)\s*\{\s*multmatrix\(.*?\)\s*rotate\(a=(\w+),\s*v=(\[[^\]]*\])', src, re.S)}
    def go(n, P, grp):
        f, imps, calls = mods[n]; Q = P @ f
        if n in ax: Q = Q @ rot(pose.get(ax[n][0], 0), ax[n][1])
        for path, loc in imps:
            if '_integrated.stl' in path and 'knee_link_integrated' in path or path.endswith('backcap.stl'): continue
            out.append((path, Q @ loc, grp))
        for k in calls:
            if k in mods: go(k, Q, grp)
    for p in ('pelvis_left_half_waist', 'pelvis_right_half_waist'): out.append((f'legs/{p}.stl', fr['pelvis'], 'pelvis'))
    out.append(('legs/waist_yaw_link_integrated.stl', fr['pelvis'], 'waist'))
    go('left_hip_pitch', fr['pelvis'], 'lleg'); go('right_hip_pitch', fr['pelvis'], 'rleg'); go('left_shoulder_pitch_link', fr['torso'], 'larm'); go('right_shoulder_pitch_link', fr['torso'], 'rarm')
    names = re.search(r'for \(f=\[([^\]]*)\]\) import\(str\("torso_frame/"', src).group(1)
    out += [(f'torso_frame/{f}.stl', fr['torso'], 'torso') for f in re.findall(r'"(\w+)"', names)]
    out += [(f'head/{h}.stl', fr['head'], 'head') for h in ['frame_mm', 'brow_left_mm', 'brow_right_mm'] + [f'panel_{i}_mm' for i in range(5)]]
    return [o for o in out if os.path.exists(os.path.join(REPO, 'STL', o[0]))], fr, mods, ax
big = {}
def robot(S, pose, ex={}, M=I4):
    ps, *_ = robot_parts(pose)
    for path, X, g in ps:
        if path not in big: m = trimesh.load(os.path.join(REPO, 'STL', path), force='mesh'); m.merge_vertices(); big[path] = m
        col = '#3a3a42' if g == 'head' else GOLD if 'ankle_cross' in path else LINK
        S.add(big[path], col, M @ T(*ex.get(g, (0, 0, 0))) @ X)
    P = bc.frames()['pelvis']
    for mirror in (1, -1):
        for j in ('waist', 'hip_pitch', 'hip_roll', 'hip_yaw', 'knee', 'ankle_up', 'ankle_lo'):
            g = 'pelvis' if j in ('waist', 'hip_pitch') else 'lleg' if mirror == 1 else 'rleg'
            if j == 'waist' and mirror < 0: continue
            for m, col in UNIT[:3]: S.add(m, col, M @ T(*ex.get(g, (0, 0, 0))) @ P @ np.diag([1, mirror, 1, 1]) @ turned(j), edges=False)
def hero():
    pose = dict(l_shoulder_roll=9, r_shoulder_roll=-9, l_elbow=48, r_elbow=48, l_shoulder_pitch=6, r_shoulder_pitch=6)
    S = Scene(900, 1460); robot(S, pose); S.camera((1, .38, .2), zoom=.97); S.save('hero.webp')
    P = bc.frames()['pelvis']; pts = []
    leg = {'hip_pitch': pt('hip_pitch', 0) + [0, -10, 0], 'hip_roll': pt('hip_roll'), 'hip_yaw': pt('hip_yaw') , 'knee': pt('knee')}
    pts.append(dict(joint='waist', side='centre', **dict(zip('xy', S.at((P @ [*pt('waist'), 1])[:3])))))
    _, fr, mods, ax = robot_parts(pose)
    for side, sg in (('left', 1), ('right', -1)):
        add = lambda j, X: pts.append(dict(joint=j, side=side, **dict(zip('xy', S.at(X)))))
        lw = lambda X: (P @ [X[0], sg * X[1], X[2], 1])[:3]
        for j, X in leg.items(): add(j, lw(X))
        Q, n = fr['torso'], f'{side}_shoulder_pitch_link'
        while n:
            f, _, calls = mods[n]; Q = Q @ f; add(n[len(side) + 1:-5], Q[:3, 3])
            if n in ax: Q = Q @ rot(pose.get(ax[n][0], 0), ax[n][1])
            n = next((k for k in calls if k in mods), None)
        add('ankle', lw(pt('ankle_up'))); add('ankle', lw(pt('ankle_lo')))
    S.p.close(); return pts
def fig_robot():
    S = Scene(1700, 1300); u = np.array([-.0, 1, 0]) * 640
    for i, a in enumerate((0, -38, -90)): robot(S, {}, M=T(*(u * i)) @ rot(-a, [0, 0, 1]))
    S.camera((1, 1e-4, .06), zoom=.95); S.save('fig_robot.webp'); S.p.close()
def fig_exploded():
    S = Scene(1000, 1500); ex = dict(head=(0, 0, 110), larm=(0, 130, 0), rarm=(0, -130, 0), torso=(0, 0, 25), waist=(0, 0, -40), pelvis=(0, 0, -110), lleg=(0, 95, -170), rleg=(0, -95, -170))
    robot(S, {}, ex); S.camera((1, .38, .2), zoom=.96); S.save('fig_exploded.webp'); S.p.close()

if __name__ == '__main__':
    want = lambda n: not WANT or n in WANT
    f = os.path.join(OUT, 'openg1-data.js'); t = open(f, encoding='utf8').read(); i, j = t.index('{'), t.rindex('}') + 1; D = json.loads(t[i:j])
    for n, (b, d) in ANIMS.items():
        if want(n): anim(n, b, d)
    if want('parts'):
        for k, xy in parts().items():
            P = next(p for p in D['parts'] if p['id'] == k); assert len(P['marks']) == len(xy), k
            for m, (x, y) in zip(P['marks'], xy): m['x'], m['y'] = x, y
    for n, fn in (('fig_leg', fig_leg), ('fig_waist', fig_waist), ('fig_hip_yaw', fig_hip_yaw), ('fig_units', fig_units), ('fig_robot', fig_robot), ('fig_exploded', fig_exploded)):
        if want(n): fn()
    if want('hero'): D['hero']['points'] = hero()
    open(f, 'w', encoding='utf8').write(t[:i] + json.dumps(D, ensure_ascii=False) + t[j:])
