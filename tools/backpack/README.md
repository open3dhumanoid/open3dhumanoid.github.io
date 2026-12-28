# Battery backpack animations

Makes the pictures and animations for `guides/battery.html` (and the *Power* section of the customizer's build guide)
from the backpack and torso STLs in the parts repo. It works like `tools/actuator/`.

```
pip install numpy trimesh fast-simplification pymeshlab playwright pillow
HUMANOID_REPO=../humanoid python tools/backpack/export.py    # STLs -> backpack-parts.json
python -m http.server 8765                                    # from the site root, in another terminal
python tools/backpack/render.py                               # -> assets/img/battery/ (about 10 minutes)
python tools/backpack/render.py --only dock,latch             # just some of them
python tools/backpack/render.py --only none                   # just the step texts (battery-data.js)
python tools/backpack/wiring.py                               # the wiring diagram, in the page and as an SVG
```

- `assembly.py` places the printed parts (they are already in the torso frame) and simple stand-ins for the bought parts.
- `anims.js` has each animation: which parts move, in what order, the camera, and the step texts beside the player.
- `wiring.py` draws the diagram. Groups marked `data-w` light up with the matching step in § 10 of the guide.
