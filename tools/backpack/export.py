"""STLs and stand-ins from assembly.py -> backpack-parts.json for render.html.  HUMANOID_REPO=path python export.py"""
import base64, json, os
import numpy as np
import fast_simplification
import trimesh
from assembly import parts

out = []
for key, p in parts().items():
    m = p['mesh'].copy(); m.merge_vertices()
    if p['faces'] and len(m.faces) > p['faces']:
        v, f = np.asarray(m.vertices, np.float32), np.asarray(m.faces)
        try:
            import pymeshlab
            ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(v.astype(float), f.astype(np.int32)))
            ms.meshing_decimation_quadric_edge_collapse(targetfacenum=p['faces'], preservenormal=True, planarquadric=True, qualitythr=0.4, autoclean=True)
            q = ms.current_mesh(); m = trimesh.Trimesh(q.vertex_matrix(), q.face_matrix(), process=False)
        except (ImportError, AttributeError):
            m = trimesh.Trimesh(*fast_simplification.simplify(v, f, target_count=p['faces']), process=False)
    b = lambda a, t: base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()
    out.append(dict(key=key, group=p['group'], style=p['style'], pos=b(m.vertices, np.float32), idx=b(m.faces, np.uint32)))
    if p['faces']: print(key, len(m.faces))
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backpack-parts.json')
json.dump({'parts': out}, open(path, 'w'), separators=(',', ':'))
print(len(out), 'parts', os.path.getsize(path) // 1024, 'kB')
