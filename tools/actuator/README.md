# Actuator animations

Makes the pictures and animations for `guides/actuator.html` (and the actuator section of the
configurator's build guide) from the actuator STLs in the parts repo.

```
pip install numpy trimesh manifold3d shapely rtree playwright pillow
python tools/actuator/export.py            # STLs -> actuator-parts.json (placed, decimated parts)
python tools/actuator/render.py            # -> assets/img/actuator/
python tools/actuator/render.py --only how,output   # just some of them
```

The pictures use Berkeley's 5010 files, which are no longer in the parts repo: point `HUMANOID_REPO` at a
checkout of commit 6b3fbf9.

Set `HUMANOID_REPO` to your clone of OpenG1Humanoid/humanoid (default `../humanoid`) and `CHROME` to
Chrome's path if Playwright's own browser isn't installed. Rendering uses software WebGL, so it is slow:
a few minutes per animation.

- `assembly.py` places every part: the printed STLs where they sit in the built actuator, plus simple
  stand-ins for the bought parts (bearings, motor, magnet, encoder board, screws). The layout was worked
  out from the parts' geometry and checked for overlaps, so it is our reading of the design, not
  Berkeley's CAD. Their assembly video is the reference.
- `anims.js` describes each animation: which parts move, from where, in what order, the camera, and the
  step text shown beside the player. Edit the step text there and re-render.
- `render.html` is the three.js page that draws one frame; `render.py` drives it in headless Chrome
  and writes, for each animation, a sprite sheet (`anim_*.webp`, 8 × 6 frames of 480 × 400), an
  animated WebP (`loop_*.webp`, used in the downloaded guide), stills (`still_*.webp`) and
  `actuator-data.js`, which the guide page reads.
