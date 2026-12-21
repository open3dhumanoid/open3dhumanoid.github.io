"""Write the assembled actuator as one JSON file for render.html (positions + indices, base64)."""
import base64, json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import assembly
try:
    import pymeshlab
except ImportError:
    pymeshlab = None

def simplify(m, target=16000):
    if pymeshlab is None or len(m.faces) <= target:
        return np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)
    ms = pymeshlab.MeshSet()
    ms.add_mesh(pymeshlab.Mesh(np.asarray(m.vertices, float), np.asarray(m.faces, np.int32)))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=target, preservenormal=True, planarquadric=True, qualitythr=0.5)
    c = ms.current_mesh()
    return c.vertex_matrix().astype(np.float32), c.face_matrix().astype(np.uint32)

out = []
for key, p in assembly.parts().items():
    m = p['mesh']; m.merge_vertices()
    v, f = simplify(m)
    out.append({'key': key, 'style': p['style'], 'label': p['label'], 'group': p['group'],
                'pos': base64.b64encode(v.tobytes()).decode(), 'idx': base64.b64encode(f.tobytes()).decode(),
                'tris': int(len(f))})
dst = os.path.join(os.path.dirname(__file__), 'actuator-parts.json')
json.dump({'parts': out}, open(dst, 'w'))
print(len(out), 'parts,', sum(p['tris'] for p in out), 'tris ->', dst, round(os.path.getsize(dst) / 1e6, 2), 'MB')
