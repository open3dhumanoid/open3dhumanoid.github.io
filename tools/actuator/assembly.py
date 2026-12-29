"""OpenG1 leg actuator (Berkeley Humanoid Lite 5010 cycloidal actuator), assembled from Berkeley's 5010 STLs.
OpenG1 uses the bigger 6512, which goes together the same way; its print files are only on MakerWorld, so the
pictures show the 5010. The 5010 files were removed from the parts repo: check out commit 6b3fbf9 to re-render.
Global frame: z is the actuator axis, output face at z = 0, motor end at z = -61 (mm).
Placements were worked out from the parts themselves (see the guide's notes)."""
import numpy as np, trimesh, os
import zipfile, io
REPO = os.environ.get('HUMANOID_REPO', os.path.join(os.path.dirname(__file__), '..', '..', '..', 'humanoid'))
ACT = os.path.join(REPO, 'STL', 'legs', 'actuator')
ZIP = os.path.join(ACT, '5010+Cycloidal+Gear+Actuator.zip')

def stl(name):
    """A part by its name in Berkeley's zip; loose copies in STL/legs/actuator/ are used if present."""
    for f in (name + '.stl', name.replace(' ', '_') + '.stl'):
        if os.path.exists(os.path.join(ACT, f)):
            return trimesh.load(os.path.join(ACT, f), force='mesh')
    with zipfile.ZipFile(ZIP) as z:
        return trimesh.load(io.BytesIO(z.read(name + '.stl')), file_type='stl', force='mesh')
def T(x=0, y=0, z=0): m = np.eye(4); m[:3, 3] = [x, y, z]; return m
def Rz(deg): return trimesh.transformations.rotation_matrix(np.radians(deg), [0, 0, 1])

def ring(od, id_, w, z0, x=0, y=0, sections=96):
    """Ball bearing stand-in: outer race, inner race and a groove between them."""
    outer = trimesh.creation.annulus(r_min=od / 2 - (od - id_) * 0.18, r_max=od / 2, height=w, sections=sections)
    inner = trimesh.creation.annulus(r_min=id_ / 2, r_max=id_ / 2 + (od - id_) * 0.18, height=w, sections=sections)
    seal = trimesh.creation.annulus(r_min=id_ / 2 + (od - id_) * 0.18, r_max=od / 2 - (od - id_) * 0.18, height=w * 0.86, sections=sections)
    m = trimesh.util.concatenate([outer, inner, seal])
    m.apply_translation([x, y, z0 + w / 2])
    return m

def hexprism(af, length, z0):
    m = trimesh.creation.cylinder(radius=af / np.sqrt(3), height=length, sections=6)
    m.apply_transform(Rz(30)); m.apply_translation([0, 0, z0 + length / 2]); return m

def screw(d, length, x, y, ztop, head_down=False):
    """M-screw stand-in, head at ztop (head_down: head at the bottom)."""
    shank = trimesh.creation.cylinder(radius=d / 2, height=length, sections=16)
    head = trimesh.creation.cylinder(radius=d * 0.85, height=d, sections=16)
    if head_down:
        shank.apply_translation([x, y, ztop + length / 2]); head.apply_translation([x, y, ztop - d / 2])
    else:
        shank.apply_translation([x, y, ztop - length / 2]); head.apply_translation([x, y, ztop + d / 2])
    return trimesh.util.concatenate([shank, head])

def parts():
    P = {}
    def add(key, mesh, M=np.eye(4), style='printed', label=None, group=None):
        m = mesh.copy(); m.apply_transform(M)
        P[key] = dict(mesh=m, style=style, label=label or key, group=group or key)
    add('housing_front', stl('Housing - Bambu - Housing Front'), style='housing', label='Housing front')
    add('housing_middle', stl('Housing - Bambu - Housing Middle'), style='housing', label='Housing middle (pin ring)')
    add('housing_rear', stl('Housing - Bambu - Housing Rear'), style='housing', label='Housing rear')
    add('output_front', stl('Output - Bambu - Output Shaft Front'), style='output', label='Output shaft front')
    add('output_rear', stl('Output - Bambu - Output Shaft Rear'), style='output', label='Output shaft rear')
    sp = stl('Output - Bambu - Output Shaft Spacer')
    for k in range(6):
        add(f'spacer_{k}', sp, Rz(60 * k), style='output', label='Output spacer', group='spacers')
    disc = stl('Cycloidal Disk - Bambu - Cycloidal Disk')
    add('disc_a', disc, T(1.25, 0, -21), style='disc', label='Cycloidal disc (rear)')
    add('disc_b', disc, T(-1.25, 0, -16) @ Rz(180), style='disc', label='Cycloidal disc (front, turned 180°)')
    add('input_shaft', stl('Input Shaft - Bambu - Input Shaft'), T(0, 0, -21), style='shaft', label='Input shaft (eccentric)')
    add('motor_shaft', stl('Motor Shaft - Bambu - Motor Shaft'), T(0, 0, -23), style='shaft', label='Motor shaft adapter')
    add('motor_cage', stl('Motor Shell - Motor Shell'), T(0, 0, -29), style='cage', label='Motor shell (cage)')
    # bought parts
    add('mr106', ring(10, 6, 3, -11), style='bearing', label='MR106 bearing (6×10×3)')
    add('b6701_a', ring(18, 12, 4, -21, x=1.25), style='bearing', label='6701 bearing (12×18×4)')
    add('b6701_b', ring(18, 12, 4, -16, x=-1.25), style='bearing', label='6701 bearing (12×18×4)')
    # an MR106 rolls on every output pin inside each disc (disc holes 12.6 = 10 + 2 x 1.25; Berkeley's list has 13 MR106)
    for k in range(6):
        x, y = 17 * np.cos(np.radians(60 * k)), 17 * np.sin(np.radians(60 * k))
        add(f'roller_a_{k}', ring(10, 6.2, 3, -20.5, x=x, y=y, sections=48), style='bearing', label='MR106 roller (6×10×3)', group='rollers_a')
        add(f'roller_b_{k}', ring(10, 6.2, 3, -15.5, x=x, y=y, sections=48), style='bearing', label='MR106 roller (6×10×3)', group='rollers_b')
    add('b6809_front', ring(58, 45, 7, -8), style='bearing', label='6809 bearing (45×58×7)')
    add('b6809_rear', ring(58, 45, 7, -28), style='bearing', label='6809 bearing (45×58×7)')
    add('standoff', hexprism(5.5, 8, -21), style='brass', label='Brass hex standoff')
    motor = trimesh.util.concatenate([
        trimesh.creation.cylinder(radius=26.5, height=20, sections=96).apply_translation([0, 0, -41]),   # rotor bell
        trimesh.creation.cylinder(radius=20, height=4, sections=64).apply_translation([0, 0, -53]),      # stator base
        trimesh.creation.cylinder(radius=2, height=26, sections=24).apply_translation([0, 0, -44]),     # shaft
    ])
    add('motor', motor, style='motor', label='5010 brushless motor')
    add('magnet', trimesh.creation.cylinder(radius=3, height=2.5, sections=32).apply_translation([0, 0, -58.25]), style='magnet', label='Diametric magnet')
    pcb = trimesh.creation.box(extents=[23, 23, 1.6]); pcb.apply_translation([0, 0, -62.8])
    chip = trimesh.creation.box(extents=[5, 4, 1.4]); chip.apply_translation([0, 0, -61.3])
    add('encoder', trimesh.util.concatenate([pcb, chip]), style='pcb', label='AS5600 encoder board')
    # Berkeley's M3 x 55 screws: in at the output face, through housing and shell posts, into inserts in the back of the shell
    for k, a in enumerate([0, 90, 180, 270]):
        x, y = 32 * np.cos(np.radians(a)), 32 * np.sin(np.radians(a))
        add(f'long_{k}', screw(3, 55, x, y, -3), style='screw', label='M3 x 55 screw', group='long_screws')
    for k in range(6):
        a = np.radians(60 * k)
        add(f'out_{k}', screw(3, 26, 17 * np.cos(a), 17 * np.sin(a), 0), style='screw', label='M3 output screw', group='output_screws')
    return P

if __name__ == '__main__':
    import itertools, manifold3d  # noqa
    P = parts()
    printed = [k for k, v in P.items() if v['style'] in ('housing', 'output', 'disc', 'shaft', 'cage', 'bearing', 'motor')]
    bad = []
    for a, b in itertools.combinations(printed, 2):
        A, B = P[a]['mesh'], P[b]['mesh']
        if not (A.bounds[0] < B.bounds[1]).all() or not (B.bounds[0] < A.bounds[1]).all():
            continue
        try:
            v = A.intersection(B).volume if A.is_volume and B.is_volume else None
        except Exception as e:
            v = f'err {e}'
        if v is None or (isinstance(v, float) and v > 0.5):
            bad.append((a, b, v))
    for x in bad: print('OVERLAP', x)
    print('checked', len(printed), 'parts;', len(bad), 'overlaps > 0.5 mm³')
