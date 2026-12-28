"""The clip-on battery backpack on the OpenG1 torso, for the pictures in guides/battery.html.

Torso frame, mm: x forward, y to the robot's left, z up. The printed parts are the repo's STLs, which are already in
this frame; everything bought (batteries, BMS, fuses, screws...) is a simple stand-in at its real size.
"""
import os
import numpy as np
import trimesh

REPO = os.environ.get('HUMANOID_REPO', os.path.join(os.path.dirname(__file__), '..', '..', '..', 'humanoid'))
STL = os.path.join(REPO, 'STL')
TM = trimesh.transformations
SPLIT, REAR = -147.0, -172.0                       # body/cover joint and back face of the pack


def stl(path):
    return trimesh.load(os.path.join(STL, path), force='mesh')


def box(x0, x1, y0, y1, z0, z1):
    lo, hi = np.minimum([x0, y0, z0], [x1, y1, z1]), np.maximum([x0, y0, z0], [x1, y1, z1])
    return trimesh.creation.box(extents=hi - lo, transform=TM.translation_matrix((lo + hi) / 2))


def cyl(a, b, d, n=24):
    return trimesh.creation.cylinder(radius=d / 2, segment=[np.array(a, float), np.array(b, float)], sections=n)


def cat(*m):
    return trimesh.util.concatenate([q for x in m for q in (x if isinstance(x, (list, tuple)) else [x])])


def mirror(m):
    m = m.copy()
    m.vertices[:, 1] *= -1
    m.invert()
    return m


def screw(at, into, d, length, flat=False):
    """head at `at`, pointing along `into`"""
    a, v = np.array(at, float), np.array(into, float)
    h = 0.55 * d if flat else d
    return cat(cyl(a, a + v * length, d, 16), cyl(a - v * (0 if flat else h), a + v * (h if flat else 0), 1.8 * d, 20))


def tube(points, d, n=12, smooth=6):
    """cable along a smoothed polyline"""
    p = np.array(points, float)
    t = np.linspace(0, len(p) - 1, (len(p) - 1) * smooth + 1)
    q = np.stack([np.interp(t, range(len(p)), p[:, i]) for i in range(3)], 1)
    for _ in range(smooth):
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    f = np.gradient(q, axis=0)
    f /= np.linalg.norm(f, axis=1)[:, None]
    u = np.cross(f[0], [0.3, 0.9, 0.1]); u /= np.linalg.norm(u)
    rings = []
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for c, k in zip(q, f):
        u = u - k * (u @ k); u /= np.linalg.norm(u); w = np.cross(k, u)
        rings.append(c + d / 2 * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    V = np.vstack(rings + [q[:1], q[-1:]]); F = []
    for i in range(len(q) - 1):
        for j in range(n):
            j2 = (j + 1) % n; A, B, C, D = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
            F += [(A, B, C), (A, C, D)]
    e = len(q) * n
    F += [(e, (j + 1) % n, j) for j in range(n)] + [(e + 1, e - n + j, e - n + (j + 1) % n) for j in range(n)]
    return trimesh.Trimesh(V, F, process=False)


def xt90(x, y, z0, z1):
    return box(x - 5.2, x + 5.2, y - 10.6, y + 10.6, z0, z1)


# local (across, along z, inwards) -> the 45 degree edge that holds the left LED bar
S = np.sqrt(.5)
LED = np.array([[S, 0, S, REAR + 5], [S, 0, -S, 64.0], [0, 1, 0, 173.0], [0, 0, 0, 1]])


def led(x0, x1, y0, y1, z0, z1):
    return box(x0, x1, y0, y1, z0, z1).apply_transform(LED)


HOLE = np.array([-62.5, 0, 138.0])
OUT = np.array([-109.0, -30.0])                    # where the pack's lead comes out of its underside


def robot_cable(k):
    """the torso's power cable: k = 0 hanging down, k = 1 plugged into the pack"""
    hang = np.array([[-50, 0, 138], [-64, 0, 138], [-72, -1, 128], [-74, -4, 108], [-74, -6, 88], [-74, -7, 68], [-74, -7, 58], [-74, -7, 48]], float)
    plug = np.array([[-50, 0, 138], [-64, 0, 138], [-72, -4, 124], [-74, -14, 92], [-76, -24, 46], [-92, -30, 18], [-108, -30, 16], [-109, -30, 32]], float)
    p = hang * (1 - k) + plug * k
    body = tube(p, 9.5)
    c = p[-1]; c0 = np.array([-74, -7, 36.0]) * (1 - k) + np.array([-109, -30, 40.0]) * k
    ang = np.pi * (1 - k)                          # the plug points down when hanging and up when plugged in
    plugm = box(-5.2, 5.2, -10.6, 10.6, -10, 10)
    plugm.apply_transform(TM.rotation_matrix(ang, [0, 1, 0])); plugm.apply_translation(c0)
    return body, plugm


def parts():
    P = {}

    def add(key, mesh, style, group=None, faces=None):
        P[key] = dict(mesh=mesh, style=style, group=group or key, faces=faces)

    # robot
    for n, f in (('back_panel', 9000), ('front_panel', 5000), ('top_panel', 5000), ('shoulder_block_L', 5000), ('shoulder_block_R', 5000), ('hatch_L', 1500), ('hatch_R', 1500), ('bottom_plate', 1500)):
        add(n, stl(f'torso_frame/{n}.stl'), 'robot', 'torso', f)
    head = cat([stl(f'head/{n}.stl') for n in ['frame_mm', 'brow_left_mm', 'brow_right_mm'] + [f'panel_{i}_mm' for i in range(5)]])
    head.apply_translation([3.9635, 0, -44]); add('head', head, 'robot2', 'head', 7000)
    # printed pack parts
    for n, s in (('pack_rail_L', 'rail'), ('pack_rail_R', 'rail'), ('pack_body', 'body'), ('pack_cover', 'cover'), ('pack_clip_L', 'clip'), ('pack_clip_R', 'clip'), ('pack_handle', 'rail')):
        g = {'pack_rail_L': 'rails', 'pack_rail_R': 'rails', 'pack_clip_L': 'clips', 'pack_clip_R': 'clips'}.get(n)
        add(n, stl(f'backpack/{n}.stl'), s, g)
    both = lambda m: cat(m, mirror(m))
    # rail bolts
    for z in (50, 180):
        for y in (-52, 52): add(f'rail_bolt_{z}_{y}', screw((-73.5, y, z), (1, 0, 0), 5, 30), 'screw', 'rail_bolts')
    # M3 inserts and screws
    CS = [(-103.0, 129.5), (-103.0, 142.5), (-116.0, 136.0)]
    ins = lambda a, b: cyl(a, b, 4.6, 14)
    add('inserts_side', both(cat([ins((x, 61.5, z), (x, 69.3, z)) for x, z in CS])), 'brass', 'inserts')
    add('inserts_rim', both(cat([ins((SPLIT - .4, 60, z), (SPLIT + 6, 60, z)) for z in (98, 221)])), 'brass', 'inserts')
    add('inserts_handle', cat([ins((-114, y, 293.6), (-114, y, 300)) for y in (-50.5, -40.5, 40.5, 50.5)]), 'brass')
    L = cat([screw((x, 73.2, z), (0, -1, 0), 3, 8, True) for x, z in CS])
    add('clip_screws_L', L, 'screw', 'clip_screws_L'); add('clip_screws_R', mirror(L), 'screw', 'clip_screws_R')
    add('handle_screws', cat([screw((-114, y, 291), (0, 0, 1), 3, 8, True) for y in (-50.5, -40.5, 40.5, 50.5)]), 'screw')
    # in the body
    add('foam', box(-85.2, -89, -51, 51, 131, 288), 'foam')
    for s, n in ((1, 'L'), (-1, 'R')):
        y0, y1 = s * 1, s * 49
        add(f'battery_{n}', box(-90, -138, y0, y1, 132, 284), 'battery' + n, 'batteries')
        add(f'battery_label_{n}', cat(box(-138, -138.6, s * 8, s * 42, 190, 262), box(-138, -138.6, s * 8, s * 42, 160, 176)), 'label', 'batteries')
        lead = tube([(-112, s * 30, 134), (-112, s * 30, 122), (-114, s * 30, 114), (-116, s * 26, 108)], 7)
        add(f'battery_lead_{n}', lead, 'red' if s > 0 else 'black', 'batteries')
        bal = tube([(-124, s * 12, 134), (-126, s * 8, 124), (-130, s * 6, 114), (-136, s * 6, 108)], 4)
        add(f'balance_lead_{n}', bal, 'white', 'batteries')
    for z in (160, 262):
        o = cat(box(-139, -141, -52, 52, z - 12.5, z + 12.5), both(box(-81.6, -141, 49.6, 51.6, z - 12.5, z + 12.5)), box(-80.7, -82.2, -51.6, 51.6, z - 12.5, z + 12.5))
        add(f'strap_{z}', o, 'strap', 'straps')
    fuse = lambda y: cat(box(-96, -112, y - 17, y + 17, 92, 108), box(-98, -110, y - 11, y + 11, 108, 111))
    add('fuse_L', fuse(22), 'fuse', 'fuses'); add('fuse_R', fuse(-22), 'fuse', 'fuses')
    add('esp32', cat(box(-138, -140, -30, 26, 92, 118), box(-140, -143, -20, -2, 96, 114), box(-140, -143, 20, 27, 100, 110)), 'pcb', 'controller')
    add('buck', cat(box(-138, -140, 32, 52, 96, 113), box(-140, -145, 36, 46, 99, 109)), 'pcb2', 'controller')
    sw = cat(cyl((-114, -58, 105), (-114, -70, 105), 16, 32), cyl((-114, -69, 105), (-114, -71, 105), 19, 32), cyl((-114, -71, 105), (-114, -72.4, 105), 12, 32), cyl((-114, -50, 105), (-114, -58, 105), 12, 32))
    add('switch', sw, 'metal')
    add('pack_lead', tube([(-109, -30, 100), (-109, -30, 90), (-109, -30, 80), (-109, -30, 70)], 9.5), 'black', 'pack_lead')
    add('pack_plug', xt90(*OUT, 50, 72), 'xt90', 'pack_lead')
    # in the cover
    d = led(-5.0, 5.0, -25.4, 25.4, 3.0, 3.8); add('diffusers', both(d), 'white')
    stick = cat(led(-5.1, 5.1, -25.5, 25.5, 5.4, 7.0), [led(-2.5, 2.5, (i - 3.5) * 6.39 - 2.5, (i - 3.5) * 6.39 + 2.5, 3.9, 5.4) for i in range(8)])
    add('led_sticks', both(stick), 'pcb')
    for i in range(8):                             # the lit segments, seen through the windows
        add(f'seg_{i}', both(led(-4.1, 4.1, (i - 3.5) * 6.39 - 2.2, (i - 3.5) * 6.39 + 2.2, .5, 1.3)), 'segment', 'segments')
    x0 = REAR + 3 + 1.4
    bms = cat(box(x0, x0 + 14, -53.5, 53.5, 106.5, 260.4), [box(x0 + 14, x0 + 17.6, y, y + 12, 112, 128) for y in (-44, -26, 14, 32)], box(x0 + 14, x0 + 17, -46, 46, 140, 244))
    add('bms', bms, 'bms')
    add('bms_label', box(x0 + 17, x0 + 17.4, -34, 34, 172, 222), 'label', 'bms')
    c = stl('backpack/print/pack_bms_clip_x4.stl'); c.apply_translation(-c.bounds.mean(0))
    for z in (134, 209):
        for s in (1, -1):
            m = c.copy()                           # flat clip: long side across, on top of the post at x = -150.4
            R = np.array([[0, 0, 1, 0], [-s, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
            if np.linalg.det(R[:3, :3]) < 0: R[2, 1] = -1
            m.apply_transform(R); m.apply_translation([REAR + 3 + 1.4 + 17.2 + 1.5, s * 58.5, z])
            add(f'bms_clip_{z}_{s}', m, 'clip', 'bms_clips')
            add(f'bms_screw_{z}_{s}', screw((REAR + 24.6, s * 60.5, z), (-1, 0, 0), 3, 8), 'screw', 'bms_screws')
    add('cover_screws', both(cat([screw((SPLIT - 4, 60, z), (1, 0, 0), 3, 8) for z in (98, 221)])), 'screw')
    # torso power cable, from hanging to plugged in
    for i in range(9):
        a, b = robot_cable(i / 8)
        add(f'cable_{i}', a, 'black', f'cable_{i}'); add(f'cable_plug_{i}', b, 'xt90', f'cable_{i}')
    # mains
    add('psu', cat(box(-300, -190, -57, 57, -8, 32), [box(-300, -299.4, y, y + 3, 0, 24) for y in range(-48, 48, 8)]), 'metal', 'psu')
    return P
