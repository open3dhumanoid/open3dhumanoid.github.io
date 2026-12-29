#!/usr/bin/env python3
"""
Build the data the main page's parts configurator needs, from a local clone of
github.com/OpenG1Humanoid/humanoid:

  assets/configurator/repo-tree.json   every file in the parts repo with its size, and each printable STL's
                                       solid volume in cm³ (used for filament estimates; also the fallback
                                       file list when the GitHub API can't be reached)
  assets/configurator/preview/robot.pack  low-poly copy of every STL placed in robot_assembly.scad, already
                                       moved to where it sits on the standing robot (zero pose, mm, z up),
                                       with its outline edges; gzip-compressed, one download
                                       (light copy for the live view)
  assets/configurator/preview/detail.pack the same parts in more detail, only fetched to draw the build
                                       guide's pictures
  assets/configurator/preview/loose.pack  detailed copies of STLs that aren't on the robot (actuator parts,
                                       fit tests...), only fetched to draw build-guide thumbnails
  assets/configurator/preview/index.json  piece id (= STL path in the repo) -> pack, offsets, style, and the
                                       simulator body the part moves with (for the coloured demo STL)

Run it again whenever parts are added, moved or changed in the humanoid repo:

    pip install trimesh pymeshlab fast-simplification numpy
    git clone https://github.com/OpenG1Humanoid/humanoid ../humanoid
    python tools/build_configurator.py ../humanoid

New STLs that robot_assembly.scad imports get a preview automatically. Parts that the assembly doesn't
place (e.g. head camera inserts) are listed in EXTRA_PIECES below with the frame they sit in.
"""
import gzip
import json
import math
import os
import re
import subprocess
import sys

import numpy as np
import trimesh

try:  # best quality: MeshLab's quadric edge collapse
    import pymeshlab
except ImportError:
    pymeshlab = None
import fast_simplification  # fallback

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
OUT = os.path.join(SITE, "assets", "configurator")
PREVIEW = os.path.join(OUT, "preview")

# Parts not placed by robot_assembly.scad: (path in repo, frame name, style).
# Frames: "pelvis", "torso", "head" (see frames() below).
EXTRA_PIECES = [
    ("STL/head/cameras/pi_stereo/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/pi_single/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/event_evk4/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/skull/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/skull/realsense/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/skull/pi_stereo/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/skull/no_camera/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/cyber_brain/realsense/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/cyber_brain/pi_stereo/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/cyber_brain/no_camera/frame_mm.stl", "head", "head"),
    ("STL/head/cameras/cyber_brain/dome_mm.stl", "head", "glass"),   # drawn see-through (viewer.js)
    # smart head: panels, pop-up flaps and their servo gears, all in the head frame like the standard panels
    *[(f"STL/head/smart_head/panel_{i}_mm.stl", "head", "head") for i in range(5)],
    *[(f"STL/head/smart_head/popup_{p}_{s}.stl", "head", "head") for p in ("flap", "servo_gear") for s in ("left", "right")],
]

# Every other STL in the repo gets a "loose" piece (in its own, usually print, orientation) so the
# build guide can show a thumbnail of it; loose pieces are never drawn on the robot. Files whose
# name matches a placed piece (e.g. torso_frame/print/front_panel.stl) reuse that piece instead.
# Reference meshes (metres, not printed) are skipped:
LOOSE_SKIP = re.compile(r"^STL/(head/cameras/skull/source/|head/cameras/cyber_brain/source/|legs/stock/|torso/|torso_waist_parts_unmodified/|head/head_link|legs/feet/.*_ankle_roll_link)")

# Simple boxes for bought parts that have no STL, so the preview shows them.
# id: (frame, [xmin, ymin, zmin], [xmax, ymax, zmax], style). Head frame, mm.
BOXES = {
    # Intel RealSense D455 (124 x 26 x 29 mm) on the cradle's tripod boss (9.7 mm above the floor)
    "box:d455": ("head", [68.8, -62.0, 387.5], [94.8, 62.0, 416.5], "camera"),
}

# How many triangles a piece keeps, from its bounding-box diagonal (mm). "detail" is used for the
# build guide's pictures; "live" is the lighter copy the 3D preview draws on the page.
def detail_faces(diag):
    return int(np.clip(diag * 16, 700, 9000))


def live_faces(diag):
    return int(np.clip(diag * 5, 200, 2600))


def style_for(path):
    p = path.lower()
    if "/head/" in p:
        return "head"
    if any(k in p for k in ("cartridge", "_cap", "hornplate", "hornhub", "horn_hub", "horn_cup",
                            "horn_clamp", "idler_pin", "backcap", "/actuator")):
        return "actuator"
    if "torso_frame" in p or "/backpack/" in p:
        return "torso"
    return "link"


# ---------------------------------------------------------------- scad parsing
def mat(s):
    rows = json.loads(s)
    return np.array(rows, dtype=float)


def T(x, y, z):
    m = np.eye(4)
    m[:3, 3] = [x, y, z]
    return m


def block(text, start):
    """text[start] == '{'; return index after the matching '}'."""
    depth = 0
    for i in range(start, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return i + 1
    raise ValueError("unbalanced braces")


def parse_modules(src):
    """Each generated joint module: module NAME(){ multmatrix(M) rotate(...) { body } }."""
    mods = {}
    for m in re.finditer(r"module\s+(\w+)\s*\(\)\s*\{", src):
        name = m.group(1)
        end = block(src, m.end() - 1)
        body = src[m.end():end - 1]
        fm = re.match(r"\s*multmatrix\((\[\[.*?\]\])\)", body, re.S)
        if not fm:
            continue  # link_col, torso_link, robot: handled by hand
        frame = mat(fm.group(1))
        imports = []
        for im in re.finditer(r'(?:multmatrix\((\[\[[^()]*?\]\])\)\s*)?(?:scale\((\d+(?:\.\d+)?)\)\s*)?import\("([^"]+)"', body, re.S):
            local = mat(im.group(1)) if im.group(1) else np.eye(4)
            if im.group(2):
                local = local @ np.diag([float(im.group(2))] * 3 + [1.0])
            imports.append((im.group(3), local))
        calls = re.findall(r"\b(\w+)\(\);", body)
        mods[name] = (frame, imports, calls)
    return mods


def walk(mods, name, parent, out, bodies):
    """Follow one limb. The scad's joint modules are named after the G1 links, which are also the body
    names in humanoid-gym's models (left_hip_pitch -> left_hip_pitch_link)."""
    frame, imports, calls = mods[name]
    world = parent @ frame
    for path, local in imports:
        out["STL/" + path] = world @ local
        bodies["STL/" + path] = name if name.endswith("_link") else name + "_link"
    for c in calls:
        if c in mods:
            walk(mods, c, world, out, bodies)


def frames():
    pelvis = T(0, 0, 793)
    torso = pelvis @ T(-3.9635, 0, 44)
    head = torso @ T(3.9635, 0, -44)
    return {"pelvis": pelvis, "torso": torso, "head": head}


# simulator body of the parts that aren't in a limb, by the frame they sit in
FRAME_BODY = {"pelvis": "pelvis", "torso": "torso_link", "head": "head_link"}


def placements(repo):
    """{part: 4x4 matrix onto the standing robot}, {part: simulator body it moves with}"""
    src = open(os.path.join(repo, "STL", "robot_assembly.scad")).read()
    mods = parse_modules(src)
    fr = frames()
    out, bodies = {}, {}
    # robot(): pelvis parts and the waist yaw link sit in the pelvis frame
    for p in re.findall(r'import\("(legs/(?:pelvis_[a-z_]+|waist_[a-z_]+)\.stl)"', src):
        out["STL/" + p] = fr["pelvis"]
        bodies["STL/" + p] = "waist_yaw_link" if "waist_yaw_link" in p else "pelvis"
    for leg in ("left_hip_pitch", "right_hip_pitch"):
        walk(mods, leg, fr["pelvis"], out, bodies)
    # torso_link(): torso frame panels, the battery backpack, both arms, head
    for names, folder in re.findall(r'for \(f=\[([^\]]*)\]\) import\(str\("(torso_frame|backpack)/"', src):
        for f in re.findall(r'"(\w+)"', names):
            out[f"STL/{folder}/{f}.stl"] = fr["torso"]
            bodies[f"STL/{folder}/{f}.stl"] = "torso_link"
    for arm in ("left_shoulder_pitch_link", "right_shoulder_pitch_link"):
        walk(mods, arm, fr["torso"], out, bodies)
    for p in ["head/frame_mm.stl", "head/brow_left_mm.stl", "head/brow_right_mm.stl"] + \
             [f"head/panel_{i}_mm.stl" for i in range(5)]:
        out["STL/" + p] = fr["head"]
        bodies["STL/" + p] = "head_link"
    for path, frame, _ in EXTRA_PIECES:
        out[path] = fr[frame]
        bodies[path] = FRAME_BODY[frame]
    return out, bodies


# ---------------------------------------------------------------- mesh output
class Pack:
    """Pieces back to back, each 4-byte aligned: u16 positions (12-bit, quantised to the piece's
    bounding box), then triangle indices, then outline edge pairs (u16, or u32 past 65535 vertices).
    The file is gzipped; the page inflates it with DecompressionStream."""

    def __init__(self, name):
        self.name = name
        self.buf = bytearray()

    def _put(self, arr):
        off = len(self.buf)
        self.buf += arr.tobytes()
        self.buf += b"\0" * (-len(self.buf) % 4)
        return off

    def add(self, verts, faces, edges):
        lo = verts.min(0)
        hi = verts.max(0)
        span = np.maximum(hi - lo, 1e-6)
        q = np.round((verts - lo) / span * 4095).astype(np.uint16)
        it = np.uint16 if len(verts) < 65536 else np.uint32
        return {"pack": self.name, "pos": self._put(q), "idx": self._put(faces.astype(it)),
                "edge": self._put(edges.astype(it)), "nv": int(len(verts)), "nt": int(len(faces)),
                "ne": int(len(edges)), "lo": np.round(lo, 3).tolist(), "hi": np.round(hi, 3).tolist()}

    def write(self, folder):
        with open(os.path.join(folder, self.name), "wb") as fh:
            fh.write(gzip.compress(bytes(self.buf), 9, mtime=0))


def outline_edges(v, f, angle=32):
    """Edges to draw: creases sharper than `angle` degrees, plus open boundaries."""
    m = trimesh.Trimesh(v, f, process=False)
    sharp = m.face_adjacency_edges[m.face_adjacency_angles > np.radians(angle)]
    es = np.sort(m.edges, axis=1)
    uniq, counts = np.unique(es, axis=0, return_counts=True)
    return np.vstack([sharp.reshape(-1, 2), uniq[counts == 1]]).astype(np.int64)


def cluster(v, f, cell):
    """Vertex clustering: merge vertices in the same grid cell (for meshes the quadric pass stalls on)."""
    key = np.floor((v - v.min(0)) / cell).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    nv = np.zeros((inv.max() + 1, 3))
    np.add.at(nv, inv, v)
    nv /= np.bincount(inv)[:, None]
    return nv.astype(np.float32), _dedupe(inv[f])


def _dedupe(nf):
    nf = nf[(nf[:, 0] != nf[:, 1]) & (nf[:, 1] != nf[:, 2]) & (nf[:, 0] != nf[:, 2])]
    _, keep = np.unique(np.sort(nf, 1), axis=0, return_index=True)
    return nf[np.sort(keep)]


def prepare(mesh, matrix):
    """Mesh moved into place: float vertices, faces, bounding-box diagonal (mm)."""
    mesh = mesh.copy()
    mesh.apply_transform(matrix)
    mesh.merge_vertices()
    diag = float(np.linalg.norm(mesh.bounds[1] - mesh.bounds[0]))
    return np.asarray(mesh.vertices, dtype=np.float32), np.asarray(mesh.faces, dtype=np.int64), diag


def decimate(v, f, tgt, diag):
    tgt = min(len(f), tgt)
    if pymeshlab is not None and tgt < len(f):
        ms = pymeshlab.MeshSet()
        ms.add_mesh(pymeshlab.Mesh(np.asarray(v, np.float64), np.asarray(f, np.int32)))
        ms.meshing_remove_duplicate_vertices()
        ms.meshing_decimation_quadric_edge_collapse(targetfacenum=tgt, preservenormal=True, preservetopology=False,
                                                    planarquadric=True, qualitythr=0.4, autoclean=True)
        m = ms.current_mesh()
        v, f = m.vertex_matrix().astype(np.float32), m.face_matrix().astype(np.int64)
    for agg in (7, 9, 11):  # some meshes need more than one pass to reach the target
        if len(f) <= tgt * 1.15:
            break
        v, f = fast_simplification.simplify(np.asarray(v, np.float32), np.asarray(f), target_reduction=1 - tgt / len(f), agg=agg)
    cell = diag / 400
    while len(f) > tgt * 1.3 and cell < diag / 20:
        v2, f2 = cluster(np.asarray(v, float), np.asarray(f), cell)
        if len(f2) < tgt * 0.5:
            break
        v, f = v2, f2
        cell *= 1.4
    return np.asarray(v, np.float64), np.asarray(f, np.int64)


def add_to(pack, v, f):
    return pack.add(v, f, outline_edges(v, f))


def box_mesh(lo, hi):
    return trimesh.creation.box(extents=np.subtract(hi, lo), transform=T(*((np.add(lo, hi)) / 2)))


def repo_tree(repo, meshes):
    """[path, bytes] for every file; [path, bytes, cm3] for STLs in millimetres (solid volume)."""
    files = subprocess.check_output(["git", "-C", repo, "ls-files"], text=True).split("\n")
    sha = "main"  # the fallback list downloads from the main branch, so a local, unpushed commit never ends up in a link
    tree = []
    for p in files:
        if not p:
            continue
        row = [p, os.path.getsize(os.path.join(repo, p))]
        if p.lower().endswith(".stl") and not LOOSE_SKIP.match(p):
            vol = abs(meshes(p).volume)
            # the stock feet are in metres (the assembly scales them x1000); the rest are in mm
            vol = vol * 1e6 if p.startswith("STL/legs/feet/") else vol / 1000.0
            row.append(round(vol, 1))
        tree.append(row)
    return {"sha": sha, "files": tree}


def main():
    repo = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(SITE, "..", "humanoid"))
    os.makedirs(PREVIEW, exist_ok=True)
    for old in os.listdir(PREVIEW):
        os.remove(os.path.join(PREVIEW, old))

    cache = {}

    def meshes(path):
        if path not in cache:
            cache.clear()  # keep memory down: the big STLs are only needed once or twice in a row
            cache[path] = trimesh.load(os.path.join(repo, path), force="mesh")
        return cache[path]

    robot, detail, loose = Pack("robot.pack"), Pack("detail.pack"), Pack("loose.pack")
    styles = {p: s for p, _, s in EXTRA_PIECES}
    index = {}
    placed, bodies = placements(repo)
    for pid, matrix in sorted(placed.items()):
        if not os.path.exists(os.path.join(repo, pid)):
            print("  missing, skipped:", pid)
            continue
        v, f, diag = prepare(meshes(pid), matrix)
        vh, fh = decimate(v, f, detail_faces(diag), diag)
        vl, fl = decimate(vh, fh, live_faces(diag), diag)
        index[pid] = {"style": styles.get(pid, style_for(pid)), "body": bodies[pid], "live": add_to(robot, vl, fl), "detail": add_to(detail, vh, fh)}
        print(f"  {pid}: {len(fl)} / {len(fh)} tris")
    fr = frames()
    for bid, (frame, lo, hi, style) in BOXES.items():
        v, f, _ = prepare(box_mesh(lo, hi), fr[frame])
        index[bid] = {"style": style, "body": FRAME_BODY[frame], "live": add_to(robot, v, f), "detail": add_to(detail, v, f)}

    files = [p for p in subprocess.check_output(["git", "-C", repo, "ls-files"], text=True).split("\n") if p]
    placed_by_name = {}
    for pid in index:
        placed_by_name.setdefault(os.path.basename(pid), pid)
    alias = {}
    for path in files:
        if not path.lower().endswith(".stl") or path in index or LOOSE_SKIP.match(path):
            continue
        if os.path.basename(path) in placed_by_name:
            alias[path] = placed_by_name[os.path.basename(path)]
            continue
        v, f, diag = prepare(meshes(path), np.eye(4))
        vh, fh = decimate(v, f, int(np.clip(diag * 10, 400, 4000)), diag)
        index[path] = {"style": style_for(path), "loose": True, "detail": add_to(loose, vh, fh)}
        print(f"  loose {path}: {len(fh)} tris")

    tree = repo_tree(repo, meshes)
    with open(os.path.join(OUT, "repo-tree.json"), "w") as fh:
        json.dump(tree, fh, separators=(",", ":"))
    for pk in (robot, detail, loose):
        pk.write(PREVIEW)
    with open(os.path.join(PREVIEW, "index.json"), "w") as fh:
        json.dump({"sha": tree["sha"], "pieces": index, "alias": alias}, fh, separators=(",", ":"))
    sizes = {x: os.path.getsize(os.path.join(PREVIEW, x)) / 1e6 for x in os.listdir(PREVIEW)}
    print(f"repo tree: {len(tree['files'])} files at {tree['sha'][:7]}")
    live = sum(p["live"]["nt"] for p in index.values() if "live" in p)
    print(f"{len(index)} pieces, live view {live} tris;",
          ", ".join(f"{k} {v:.2f} MB" for k, v in sorted(sizes.items())))


if __name__ == "__main__":
    main()
