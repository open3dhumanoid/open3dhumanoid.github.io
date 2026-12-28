# Parts configurator (main page, § 03)

The "Download the parts" section on `index.html`. Visitors pick options, see the robot update in 3D,
and download one zip with the matching files from
[OpenG1Humanoid/humanoid](https://github.com/OpenG1Humanoid/humanoid) plus a build guide written for
that configuration.

Everything runs in the browser on GitHub Pages: no server, no build step for the page itself.

## Files

| File | What it is |
|---|---|
| `options.js` | **The only file you normally edit.** Rows of options, the bundles of files each option adds, hardware, print notes and assembly steps. |
| `configurator.js` | Draws the option rows, works out the files, writes the zip. |
| `guide.js` | Builds `BUILD_GUIDE.md` and the illustrated `BUILD_GUIDE.html` for a configuration (also used for the on-page preview). |
| `icons.js` | Line-drawn hardware icons for the guide's shopping list (screws drawn from their size, bearings, servos, inserts, cameras…). |
| `demo-stl.js` | Writes the *Demo STL*: the robot in the preview as one coloured STL, for 3D viewers and humanoid-gym. |
| `viewer.js` | The 3D preview (three.js). It also draws the guide's pictures off screen. |
| `preview/` | `robot.pack`: a light copy of every part on the standing robot, with outlines, gzipped (what the live view draws). `detail.pack`: the same parts in more detail and `loose.pack`: parts that aren't on the robot; both only fetched to draw the guide's pictures. `index.json`: where each part is in the packs. Generated. |
| `repo-tree.json` | Every file in the parts repo with its size, and each STL's solid volume (for filament estimates), at the commit the previews were built from. Generated. |
| `vendor/` | three.js (trimmed bundle) and client-zip, with their licences. |

## Adding an option

Open `options.js`; the comment at the top explains every field. Typical cases:

- **Head types:** the `headtype` row (Dome, Skull) has a drawing on each card (`art`, inline SVG). Each
  camera option says which head type it belongs to with `showIf: { headtype: [...] }`, so the camera row
  only offers that head's cameras; if the current camera isn't offered, it falls back to the first
  default that is. A new skull is a new camera option with `showIf: { headtype: ['skull'] }`.
- **A new camera or head:** add an option to the `camera` row and a `cam_new` entry in `BUNDLES` with its
  `files`, `hardware`, `print` and `assemble` text. Dome heads also list `head_shell` (the brows; the
  side panels come from the *Head panels* row, standard or smart): `bundles: ['cam_new', 'head_shell']`. A head without them, like the skull, leaves it out.
  If its frame isn't placed by `robot_assembly.scad`, add it to `EXTRA_PIECES` in the build script so
  the preview can draw it.
- **A new section** (e.g. hands): add an option to the `sections` row and a bundle for it. If it needs
  steps that only make sense with another section, add a `CONNECTIONS` entry.
- **A new row** (e.g. "Arm servo type"): add it to `ROWS`, with `showIf: { sections: ['arms'] }` so it
  only appears when arms are chosen.
- **A different robot** (e.g. G1 micro): add a `robot` row at the top and make the other rows
  `showIf: { robot: ['openg1'] }`. All bundles currently come from the one repo in `REPO`; parts that
  live in another repo would need `configurator.js` to load a second file list.
- **A note under a row:** `note` puts a line of text under a row's options, and `link: { href, text }` a link after it (see the
  `power` row: mains supply or battery backpack).
- `disabled: true, note: 'coming soon'` shows an option greyed out.
- **Colours:** people pick 2 colours, and can add a third and fourth (`extra` colour rows), then a
  colour design. `COLOURS` in `options.js` has the swatches, the part `groups` (head panels, shins,
  arm joints…), and the `designs`. Each design is a list of rules giving a group (optionally one side)
  a colour for 2, 3 or 4 colours, e.g. `{ groups: ['hand', 'foot'], colour: [1, 2, 2] }`, or a band
  number that wraps round (`colour: 3`). To add a design, add an entry there; its card, the little
  robot on it, the 3D preview, the guide and the filament list all follow. New parts in the repo need
  a matching glob in `groups`, or they print in colour 1.
- **Pictures in the guide:** `figures` adds pictures from the repo to a section; `picture.with` and
  `picture.dir` control the rendered picture of that section on the robot. A hardware item can set
  `icon` (see `icons.js`) if the automatic guess from its name is wrong.
- **Pictures from this website:** `siteFigures` (paths from the site root, e.g. the actuator
  animations in `assets/img/actuator/`) are fetched from the site and put in the zip under
  `guide/site/`, so the guide still works offline. A section without a robot picture uses the first one.
- **Parts built several times:** `count: { per: { legs: 12, waist: 1 }, min: 1, unit: 'actuator' }`
  builds a bundle once per chosen bundle in `per` (at least `min`). Its hardware, filament and print
  quantities are multiplied, and its guide section says how many to build. `copies` sets how many of a
  file go into one build (two cycloidal discs, six spacers). The `leg_actuator` bundle is the example:
  13 with legs and waist, or 1 with only the *Actuator kit*.

Files are glob patterns against the parts repo (`*`, `**`, `{a,b}`). Missing files are skipped, so you can
list a README before it exists.

## After changing the parts repo

When STLs are added, moved or changed in the parts repo, refresh the generated data:

```
pip install trimesh pymeshlab fast-simplification numpy
git clone https://github.com/OpenG1Humanoid/humanoid ../humanoid
python tools/build_configurator.py ../humanoid
```

That rewrites `preview/` and `repo-tree.json` (takes a few minutes; delete any old `preview/*.bin`
files from before the packs). Commit both. Parts placed in
`STL/robot_assembly.scad` get a preview automatically; parts it doesn't place (like the camera inserts)
are listed in `EXTRA_PIECES` at the top of the script.

## After changing anything here

`index.html` loads `configurator.js?v=…`, and every other file in this folder (and the preview packs
and `repo-tree.json`) is loaded with the same `?v=`. Change that value in `index.html` (the script,
the three `modulepreload` links and `styles.css`) whenever you change these files, so visitors' browsers
fetch the new versions together instead of mixing them with old cached copies.

## Keeping it fast

- The page starts fetching the preview (three.js, `index.json` and `robot.pack`, about 0.7 MB
  compressed) once it has loaded and the browser is idle, so it's usually ready before anyone scrolls
  down to it.
- The live view draws a light copy of the robot (about 65k triangles, set by `live_faces()` in the
  build script). The detailed copies are only fetched when the build guide's pictures are drawn.
- Parts are merged into one mesh and one outline set per colour, so a frame is about ten draw calls,
  and it only draws when something changes. If frames are slow while turning, it drops the resolution.
- There is one WebGL context: the guide's pictures are drawn off screen by the same renderer. If the
  browser drops the context (low graphics memory), the preview says so and offers a reload.
- The page scrolls over the preview as normal; clicking or tapping it turns on dragging and zooming,
  and clicking elsewhere or pressing Esc turns it off.

## The demo STL

**Demo STL** saves the assembled robot, with the chosen parts and colours, as one binary STL (about 8 MB, made in the
browser from `detail.pack`). [humanoid-gym](https://github.com/OpenG1Humanoid/humanoid-gym) loads it with `demo="file.stl"`.

- Triangles carry 15-bit colours, which MeshLab shows; many slicers ignore them. It's for looking at, not for printing.
- Each part starts with a hidden marker giving its exact colour and the robot body it moves with. The format is at the top
  of `demo-stl.js`; `src/openG1/demo.py` in humanoid-gym reads it. The `BODIES` lists in the two files must match.
- The body comes from `body` in `preview/index.json`, which the build script takes from the joints in
  `STL/robot_assembly.scad`, so new parts placed there are included after the usual rebuild.

## How a download works

1. The page asks the GitHub API for the latest commit on `REPO.ref` and its file list. If the API can't
   be reached (it allows 60 requests an hour per visitor), it uses `repo-tree.json` and downloads from
   that commit instead, so the files always match each other.
2. It picks the files for the chosen bundles, adds the READMEs and the pictures they link to, draws the
   guide's pictures with the 3D viewer (the robot from both sides, each section highlighted, a thumbnail
   of every part to print) into `guide/`, and writes `START_HERE.txt`, `BUILD_GUIDE.md`,
   `BUILD_GUIDE.html` and `config.json` (the choices, commit and file list). The HTML guide has tick
   boxes on every step and part, remembered by the browser, with a progress bar, and a *Print or save
   as PDF* button with print styles (one section per page). The preview dialog on the page has the same
   button.
3. Files are fetched from `raw.githubusercontent.com` and streamed into the zip. In Chrome and Edge the
   zip is written straight to disk; other browsers build it in memory first (the full robot is about
   500 MB). Any file that fails is listed in `DOWNLOAD_REPORT.txt` inside the zip.

The choices are kept in the page address (`?sections=legs,arms&camera=pi_stereo`), so a configuration can
be shared with **Copy link**.
