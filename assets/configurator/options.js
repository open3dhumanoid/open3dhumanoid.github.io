/* ==========================================================================
   OpenG1 parts configurator: what can be chosen, and what each choice adds.

   Everything the download section shows comes from this file, so new options
   only need an entry here:

   ROWS are the lines of the selector (like the PyTorch "install" table).
     type      "single" (one choice) or "multi" (any number)
     art       (on an option) an inline SVG drawn on the option's card
     showIf    (on an option) { rowId: [optionIds] }: the option is only offered
               when that row has one of those choices; a choice that stops being
               offered falls back to the row's first offered default
     note      a line of text under the row's options; link { href, text } goes after it
     showIf    { rowId: [optionIds] }: the row only shows (and only counts)
               when one of those options is chosen in that row
     advanced  true: hidden behind "More options"
     options   id, label, sub (small second line), default, disabled + note,
               bundles: the BUNDLES this choice adds,
               flags:   extra file sets this choice switches on (see `extras`)

   BUNDLES are sets of parts. Each one has:
     title, order (position in the build guide)
     files     glob patterns of repo paths to put in the zip
               (`*` = within a folder, `**` = any depth, `{a,b}` = either)
     exclude   patterns to leave out
     preview   patterns for the 3D preview (defaults to `files`); a piece is
               shown when its STL path matches. "box:..." ids are stand-in
               boxes for bought parts (see tools/build_configurator.py)
     extras    { flag: [patterns] }: added when that flag is switched on
     docs      READMEs to include; images they link to come along too.
               Missing files are skipped, so it's fine to list a README
               before it exists in the repo.
     hardware  [{ item, qty, where }] - merged into one shopping list
               (qty: a number or 'TBC'; add per: [bundleIds] to multiply it
               by how many of those bundles are chosen)
     print     markdown: print notes for this bundle
     assemble  markdown: assembly steps for this bundle (numbered lists
               become step cards with tick boxes in the HTML guide)
     figures   [{ src, caption }]: pictures from the repo shown with the
               section (skipped if the file isn't in the repo)
     count     { per: { bundleId: n }, min, unit }: build this bundle several times
               (n for each chosen bundle in `per`, at least `min`). Its hardware
               and filament are multiplied, and the guide says how many to build
     copies    { pattern: n }: print n of each matching file per build
     siteFigures [{ src, caption }]: pictures or animations from this website
               (paths from the site root), copied into the zip's guide/ folder
     picture   { with: [bundleIds], dir: [x, y, z] }: also highlight these
               bundles' parts, and/or look from direction dir (x front,
               y up, z robot's right)
               (e.g. knee variants with the legs). Sections with assembly steps get a
               picture of their parts on your robot automatically.

   COLOURS is the print colour scheme: preset swatches for the colour rows,
   the part groups, and the colour designs (which group prints in which
   colour, for 2, 3 or 4 colours). Rows of type 'colour' marked `extra` are
   the optional third and fourth colours, added with the "Add a colour"
   button. The preview, the guide's pictures and its filament estimate all
   follow the chosen design.

   CONNECTIONS are guide sections that only appear when all the bundles they
   `need` are in the download (e.g. fitting the arms to the torso). They can
   have `hardware` too.

   Paths are relative to the root of REPO. After adding or moving STLs in the
   parts repo, run tools/build_configurator.py to refresh the preview meshes
   and the offline file list.
   ========================================================================== */

export const REPO = {
  owner: 'OpenG1Humanoid',
  name: 'humanoid',
  ref: 'main',            // branch, tag or commit to download from
  zipPrefix: 'OpenG1'
};

export const ROWS = [
  {
    id: 'sections',
    label: 'Sections',
    type: 'multi',
    options: [
      { id: 'legs',  label: 'Legs',  sub: 'pelvis, hips, knees, ankles', default: true, bundles: ['legs', 'fit_6512', 'pelvis_waist', 'leg_actuator'] },
      { id: 'waist', label: 'Waist', sub: 'waist yaw joint',             default: true, bundles: ['waist', 'fit_6512', 'leg_actuator'] },
      { id: 'torso', label: 'Torso', sub: 'panels on a 2020 frame',      default: true, bundles: ['torso'] },
      { id: 'arms',  label: 'Arms',  sub: 'servo cartridges',            default: true, bundles: ['arms_common'] },
      { id: 'head',  label: 'Head',  sub: 'dome, skull or cyber brain, camera',       default: true, bundles: ['head'] },
      { id: 'actuator', label: 'Actuator kit', sub: 'guide and fit tests for one leg actuator', bundles: ['fit_6512', 'leg_actuator'] }
    ]
  },
  {
    id: 'arms',
    label: 'Which arms',
    type: 'single',
    showIf: { sections: ['arms'] },
    options: [
      { id: 'both',  label: 'Both arms', default: true, bundles: ['arm_left', 'arm_right'] },
      { id: 'left',  label: 'Left only',  bundles: ['arm_left'] },
      { id: 'right', label: 'Right only', bundles: ['arm_right'] }
    ]
  },
  {
    id: 'headtype',
    label: 'Head type',
    type: 'single',
    showIf: { sections: ['head'] },
    options: [
      { id: 'dome',  label: 'Dome',  sub: 'panels, brows, camera face', default: true, art: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M14 44 Q16 12 60 10 Q104 12 106 44 Z"/><path d="M8 44 H112 L110 48 H10 Z"/><rect x="38" y="30" width="44" height="11" rx="2"/><circle cx="46" cy="35.5" r="2.4"/><circle cx="74" cy="35.5" r="2.4"/><path d="M30 22 Q36 16 44 15 M90 22 Q84 16 76 15"/><path d="M52 48 Q54 58 50 64 H70 Q66 58 68 48"/><path d="M34 72 Q40 64 50 64 H70 Q80 64 86 72 Z"/></svg>' },
      { id: 'skull', label: 'Skull', sub: 'one print, camera in the eyes', art: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M60 4 C34 4 26 20 27 34 C28 42 32 46 36 48 L38 56 Q46 60 60 60 Q74 60 82 56 L84 48 C88 46 92 42 93 34 C94 20 86 4 60 4 Z"/><path d="M38 30 Q46 25 54 30 Q54 40 46 41 Q38 40 38 30 Z"/><path d="M66 30 Q74 25 82 30 Q82 40 74 41 Q66 40 66 30 Z"/><path d="M57 44 L60 38 L63 44 Q60 47 57 44 Z"/><path d="M44 52 H76 M48 50 V56 M54 50 V57 M60 50 V57 M66 50 V57 M72 50 V56"/><path d="M52 60 Q54 66 50 68 H70 Q66 66 68 60"/><path d="M34 76 Q40 68 50 68 H70 Q80 68 86 76 Z"/></svg>' },
      { id: 'cyberbrain', label: 'Cyber brain', sub: 'brain in a clear dome, sensor ring', art: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M26 40 Q26 6 60 6 Q94 6 94 40"/><path d="M40 38 C34 36 33 26 40 22 C40 14 50 12 55 16 C58 11 66 11 68 16 C74 12 82 16 81 23 C88 26 87 36 80 38 Z"/><path d="M60 16 V38 M47 24 Q52 27 49 32 M71 24 Q67 28 72 32"/><path d="M58 38 V44 H62 V38"/><rect x="22" y="40" width="76" height="12" rx="3"/><circle cx="48" cy="46" r="2.4"/><circle cx="72" cy="46" r="2.4"/><path d="M52 52 Q54 60 50 64 H70 Q66 60 68 52"/><path d="M34 72 Q40 64 50 64 H70 Q80 64 86 72 Z"/></svg>' }
    ]
  },
  {
    id: 'camera',
    label: 'Head camera',
    type: 'single',
    showIf: { sections: ['head'] },
    // which cameras each head type takes: the options not offered for the chosen head are hidden
    options: [
      { id: 'd455',      label: 'RealSense D455', sub: 'depth, stock head', default: true, showIf: { headtype: ['dome'] }, bundles: ['cam_d455', 'head_shell'] },
      { id: 'pi_stereo', label: 'Pi Camera 3 ×2', sub: 'stereo, 80 mm',     showIf: { headtype: ['dome'] }, bundles: ['cam_pi_stereo', 'head_shell'] },
      { id: 'pi_single', label: 'Pi Camera 3',    sub: 'single',            showIf: { headtype: ['dome'] }, bundles: ['cam_pi_single', 'head_shell'] },
      { id: 'evk4',      label: 'Prophesee EVK4', sub: 'event camera',      showIf: { headtype: ['dome'] }, bundles: ['cam_evk4', 'head_shell'] },
      { id: 'skull_realsense', label: 'RealSense D455', sub: 'depth, across the eyes', default: true, showIf: { headtype: ['skull'] }, bundles: ['cam_skull_realsense'] },
      { id: 'skull_pi_stereo', label: 'Pi Camera 3 ×2', sub: 'one in each eye',        showIf: { headtype: ['skull'] }, bundles: ['cam_skull_pi_stereo'] },
      { id: 'skull_none',      label: 'No camera',      sub: 'open eye sockets',       showIf: { headtype: ['skull'] }, bundles: ['cam_skull_none'] },
      { id: 'skull',           label: 'Original skull', sub: '2 Pi cameras, with jaw and teeth', showIf: { headtype: ['skull'] }, bundles: ['cam_skull'] },
      { id: 'brain_realsense', label: 'RealSense D455', sub: 'depth, front of the ring', default: true, showIf: { headtype: ['cyberbrain'] }, bundles: ['cam_brain_realsense'] },
      { id: 'brain_pi_stereo', label: 'Pi Camera 3 ×2', sub: 'stereo, 80 mm, front of the ring', showIf: { headtype: ['cyberbrain'] }, bundles: ['cam_brain_pi_stereo'] },
      { id: 'brain_none',      label: 'No camera',      sub: 'plain ring',                showIf: { headtype: ['cyberbrain'] }, bundles: ['cam_brain_none'] }
    ]
  },
  {
    id: 'panels',
    label: 'Head panels',
    type: 'single',
    // every dome head takes either set; the skull and the cyber brain have no panels
    showIf: { sections: ['head'], headtype: ['dome'] },
    options: [
      { id: 'standard', label: 'Standard', sub: 'plain removable panels', default: true, bundles: ['panels_std'] },
      { id: 'smart',    label: 'Smart',    sub: 'OLED, LED matrix, speaker, mic, pop-up lights', bundles: ['panels_smart'] }
    ]
  },
  {
    id: 'power',
    label: 'Power',
    type: 'single',
    showIf: { sections: ['torso'] },
    // shown under the options
    note: 'You can always change later: both use the same plug on the robot, and the backpack clips on without reprinting the torso.',
    link: { href: 'guides/battery.html', text: 'Battery guide' },
    options: [
      { id: 'mains',   label: 'Mains supply',     sub: '24 V, on a cable', default: true, bundles: ['power_mains'], art: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M44 22 H76 V38 Q76 52 60 52 Q44 52 44 38 Z"/><path d="M52 22 V10 M68 22 V10"/><path d="M60 52 V60 Q60 70 72 70 H104"/><path d="M52 34 H68"/></svg>' },
      { id: 'battery', label: 'Battery backpack', sub: 'clips on, 2 × 6S LiPo, charge bars', bundles: ['power_battery'], art: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M40 20 Q40 14 46 14 H74 Q80 14 80 20 L84 32 V66 L78 72 H42 L36 66 V32 Z"/><path d="M50 14 V8 H70 V14"/><path d="M50 28 H70 M50 34 H70"/><path d="M42 42 H46 M42 48 H46 M42 54 H46 M42 60 H46 M74 48 H78 M74 54 H78 M74 60 H78 M74 42 H78"/><path d="M63 40 L55 53 H61 L57 65 L67 50 H60 Z"/></svg>' }
    ]
  },
  { id: 'primary',   label: 'Colour 1',   type: 'colour', default: 'bone' },
  { id: 'secondary', label: 'Colour 2',   type: 'colour', default: 'charcoal' },
  { id: 'third',     label: 'Colour 3',   type: 'colour', default: 'orange', extra: true },
  { id: 'fourth',    label: 'Colour 4',   type: 'colour', default: 'silver', extra: true },
  { id: 'design',    label: 'Colour design', type: 'design', default: 'accents' },
  {
    id: 'knee',
    label: 'Knee link',
    type: 'single',
    advanced: true,
    showIf: { sections: ['legs'] },
    options: [
      { id: 'ankle',      label: 'Ankle', sub: 'powered ankle, 4 more actuators', default: true, bundles: ['knee_ankle'] },
      { id: 'integrated', label: 'Integrated', sub: 'no ankle actuators', bundles: ['knee_integrated'] }
    ]
  },
  {
    id: 'extras',
    label: 'Extras',
    type: 'multi',
    options: [
      { id: 'assembly',  label: 'OpenSCAD assembly', sub: '+ assembly-frame STLs', flags: ['assembly'] },
      { id: 'source',    label: 'Generator scripts', sub: 'Python used to edit parts', flags: ['source'] },
      { id: 'renders',   label: 'All renders',       sub: 'every picture in Assets/', flags: ['renders'] },
      { id: 'reference', label: 'Stock G1 meshes',   sub: 'reference only, metres',   flags: ['reference'] }
    ]
  }
];

/* Print colours. Rows of type 'colour' offer these swatches plus a custom colour picker. */
export const COLOURS = {
  presets: [
    { id: 'bone',     label: 'Bone white',  hex: '#ece6d6' },
    { id: 'grey',     label: 'Light grey',  hex: '#b8bbbe' },
    { id: 'silver',   label: 'Silver',      hex: '#8c9196' },
    { id: 'charcoal', label: 'Charcoal',    hex: '#2d2c29' },
    { id: 'red',      label: 'Signal red',  hex: '#b5391a' },
    { id: 'orange',   label: 'Orange',      hex: '#e8772e' },
    { id: 'yellow',   label: 'Yellow',      hex: '#e2b93b' },
    { id: 'green',    label: 'Green',       hex: '#3e7a52' },
    { id: 'blue',     label: 'Cobalt',      hex: '#2f4f9f' }
  ],
  /* Part groups, checked in order: a part belongs to the first group with a matching glob.
     Globs match repo paths, so print copies (e.g. torso_frame/print/...) follow their originals.
     Whether a part is on the robot's left or right comes from its name (left_/right_/_L/_R). */
  groups: [
    { id: 'arm_joint',   parts: ['STL/arms/**/*_{cap,backcap,cartridge,hornplate,horn_hub,hornhub,horn_clamp,horn_cup,idler_pin}.stl'] },
    { id: 'shoulder',    parts: ['STL/arms/**/*_shoulder_{pitch,roll}_link.stl'] },
    { id: 'upper_arm',   parts: ['STL/arms/**/*_shoulder_yaw_link.stl'] },
    { id: 'forearm',     parts: ['STL/arms/**/*_elbow_link.stl'] },
    { id: 'hand',        parts: ['STL/arms/**/*_wrist_*_link.stl'] },
    { id: 'brows',       parts: ['STL/head/brow_*', 'STL/head/smart_head/popup_flap_*'] },
    { id: 'head_panels', parts: ['STL/head/panel_*', 'STL/head/smart_head/panel_*'] },
    { id: 'head',        parts: ['STL/head/**'] },
    { id: 'torso_trim',  parts: ['STL/torso_frame/**/{hatch,shoulder_block}_*.stl'] },
    { id: 'torso',       parts: ['STL/torso/**', 'STL/torso_frame/**'] },
    { id: 'pack_trim',   parts: ['STL/backpack/**/*{rail,clip,handle}*'] },
    { id: 'pack',        parts: ['STL/backpack/**'] },
    { id: 'actuator',    parts: ['STL/legs/actuator/**'] },
    { id: 'waist',       parts: ['STL/legs/waist_*', 'STL/legs/stock/waist*'] },
    { id: 'pelvis',      parts: ['STL/legs/pelvis_*'] },
    { id: 'hip',         parts: ['STL/legs/*_hip_{pitch,roll}_link*'] },
    { id: 'thigh',       parts: ['STL/legs/*_hip_yaw_link*'] },
    { id: 'shin',        parts: ['STL/legs/*_knee_link*'] },
    { id: 'foot',        parts: ['STL/legs/*_ankle_*', 'STL/legs/ankle_crank*'] }
  ],

  /* Colour designs. Each rule picks parts by `groups` (and optionally `side`: 'L' or 'R') or by
     `parts` globs, and gives their colour as [with 2 colours, with 3, with 4], counting from 0
     (0 = colour 1). A plain number n means "band n": colour n, wrapping round when there are fewer
     colours, so bands repeat. The first rule that matches wins; anything else is colour 1. */
  designs: [
    {
      id: 'accents', label: 'G1 accents', sub: 'joints picked out',
      rules: [
        { groups: ['pack'], colour: [1, 1, 1] },
        { groups: ['pack_trim'], colour: [0, 2, 3] },
        { parts: ['**/*_shoulder_roll_*.stl', '**/actuators/elbow/*_elbow_{cap,cartridge,horn_hub}.stl', '**/*_wrist_pitch_*.stl',
                  'STL/legs/*_hip_roll_link_*.stl', 'STL/legs/*_ankle_roll_link_*.stl', 'STL/legs/waist_*.stl'], colour: [1, 1, 1] },
        { groups: ['torso_trim', 'brows'], colour: [1, 2, 2] },
        { groups: ['arm_joint', 'actuator'], colour: [0, 0, 3] }
      ]
    },
    {
      id: 'blocks', label: 'Colour blocks', sub: 'head, arms, legs',
      rules: [
        { groups: ['pack'], colour: [1, 1, 3] },
        { groups: ['pack_trim'], colour: [0, 2, 1] },
        { groups: ['head', 'head_panels', 'brows'], colour: [1, 1, 1] },
        { groups: ['shoulder', 'upper_arm', 'forearm', 'hand', 'arm_joint'], colour: [1, 1, 2] },
        { groups: ['hip', 'thigh', 'shin', 'foot', 'actuator'], colour: [0, 2, 3] }
      ]
    },
    {
      id: 'bands', label: 'Bands', sub: 'alternating down each limb',
      // bands count outwards from the torso (band 0), so neighbouring parts always differ
      rules: [
        { groups: ['pack'], colour: 1 },
        { groups: ['pack_trim'], colour: 2 },
        { groups: ['head', 'shoulder', 'pelvis', 'torso_trim'], colour: 1 },
        { groups: ['head_panels', 'upper_arm', 'hip'], colour: 2 },
        { groups: ['brows', 'forearm', 'thigh'], colour: 3 },
        { groups: ['hand', 'shin'], colour: 4 },
        { groups: ['foot'], colour: 5 }
      ]
    },
    {
      id: 'core', label: 'Body and limbs', sub: 'head, torso, shoulders vs arms, legs',
      // 2 colours: head, torso and shoulders in colour 2, arms and legs in colour 1.
      // 3: the torso itself (not the shoulders or the neck) takes colour 3.
      // 4: the head panels and the motor horn hubs take colour 4.
      rules: [
        { groups: ['pack'], colour: [0, 0, 0] },
        { groups: ['pack_trim'], colour: [1, 1, 3] },
        { parts: ['STL/arms/**/shoulder_pitch/*_{hornhub,horn_clamp}.stl'], colour: [1, 1, 3] },
        { parts: ['STL/arms/**/*_{horn_hub,hornhub,horn_clamp}.stl'], colour: [0, 0, 3] },
        { groups: ['head_panels'], colour: [1, 1, 3] },
        { groups: ['torso'], colour: [1, 2, 2] },
        { parts: ['STL/torso_frame/**/hatch_*.stl'], colour: [1, 2, 2] },
        { parts: ['STL/arms/**/actuators/shoulder_{pitch,roll}/**'], colour: [1, 1, 1] },
        { groups: ['head', 'brows', 'torso_trim', 'shoulder'], colour: [1, 1, 1] }
      ]
    },
    {
      id: 'joints', label: 'Joints and links', sub: 'every joint stands out',
      rules: [
        { groups: ['pack_trim'], colour: [1, 1, 1] },
        { groups: ['pack'], colour: [0, 2, 2] },
        { groups: ['arm_joint', 'shoulder', 'hip', 'waist', 'actuator'], colour: [1, 1, 1] },
        { groups: ['head_panels', 'torso_trim', 'brows'], colour: [0, 2, 2] },
        { groups: ['hand', 'foot'], colour: [0, 0, 3] }
      ]
    },
    {
      id: 'details', label: 'Highlights', sub: 'mostly one colour, small details',
      rules: [
        { groups: ['pack_trim'], colour: [1, 1, 1] },
        { groups: ['brows', 'torso_trim'], colour: [1, 1, 1] },
        { groups: ['hand', 'foot'], colour: [1, 2, 2] },
        { groups: ['arm_joint'], colour: [0, 0, 3] }
      ]
    }
  ]
};

/* Always included, whatever is chosen. */
export const ALWAYS = ['common'];

/* The skulls in STL/head/cameras/skull/<variant>/: one print each, the same skull with a different
   camera mount. */
function skullBundle(v) {
  const cam = {
    realsense: {
      title: 'Skull head: RealSense D455',
      hardware: [
        { item: 'Intel RealSense D455', qty: 1, where: 'Across the eye sockets' },
        { item: 'USB-C cable (straight plug)', qty: 1, where: 'Camera → torso, down the neck' },
        { item: 'Camera fixing', qty: 'TBC', where: 'No README for this skull yet' }
      ],
      steps: `
1. Fit the D455 into its slot across the eye sockets, lenses to the front.
2. Plug in the USB-C cable and run it down inside the skull and the Ø18 neck bore into the torso.`
    },
    pi_stereo: {
      title: 'Skull head: Pi Camera 3 ×2',
      hardware: [
        { item: 'Raspberry Pi Camera Module 3', qty: 2, where: 'One in each eye socket, about 67 mm apart (a stereo pair)' },
        { item: 'M2×6 self-tapping screw', qty: 8, where: 'Camera boards into the posts behind each eye (4 per camera)' },
        { item: 'Pi camera ribbon, long enough to reach the torso (22-to-15 pin for a Pi 5)', qty: 2, where: 'Eyes → down the neck to the Pi' }
      ],
      steps: `
1. Plug a ribbon into each camera board and feed it in through the eye ahead of the board.
2. Push each board in through its eye socket into the square pocket behind it (25 × 24 mm).
3. Fix each board with four M2×6 self-tapping screws through its mounting holes into the posts behind it.
4. Run both ribbons down inside the skull and the Ø18 neck bore into the torso. A Raspberry Pi 5 has two camera ports, so one Pi runs both eyes.`
    },
    no_camera: {
      title: 'Skull head: no camera',
      hardware: [],
      steps: `
1. Nothing to fit: the eye sockets are open. The neck still has the Ø18 bore if you add a camera or lights later.`
    }
  }[v];
  return {
    title: cam.title,
    order: 51,
    files: [`STL/head/cameras/skull/${v}/frame_mm.stl`],
    picture: { dir: [1, 0.2, 0.3] },
    hardware: cam.hardware,
    print: `
- The skull is a single print, \`cameras/skull/${v}/frame_mm.stl\`, on the same neck as the dome heads, with no side panels or brows. It is about 190 × 158 × 240 mm: it fits a 220 × 220 × 250 mm bed, but only just in height.
- Print it upright on the neck foot. The face (eye sockets, nose and jaw) needs supports.`,
    assemble: cam.steps
  };
}

/* The cyber brain heads in STL/head/cameras/cyber_brain/<variant>/: neck, sensor ring and brain as one
   print, the same for every variant but the camera mount, plus the clear dome (cyber_brain/dome_mm.stl). */
function brainBundle(v) {
  const common = [
    { item: 'M3 heat-set insert (hole Ø4.0)', qty: 4, where: 'Ring top, for the dome' },
    { item: 'M3×8 socket head', qty: 4, where: 'Dome flange → ring top' },
    { item: 'Clear PETG filament', qty: 'about 150 g', where: 'The dome' }
  ];
  const cam = {
    realsense: {
      title: 'Cyber brain head: RealSense D455',
      hardware: [
        { item: 'Intel RealSense D455', qty: 1, where: 'Pod on the front of the ring' },
        { item: '1/4-20 UNC × 3/8" screw', qty: 1, where: 'Up through the pod floor into the camera\'s tripod thread' },
        { item: 'USB-C cable, right-angle plug', qty: 1, where: 'Camera → torso, into the ring and down the neck' }
      ],
      steps: `
1. Plug the right-angle USB-C cable into the D455 and feed it back through the opening at that end of the pod into the ring.
2. Slide the D455 into the pod from the front, lenses forward.
3. Screw the 1/4-20 screw up through the hole in the pod floor into the camera's tripod thread.
4. Run the cable across the ring floor and down the Ø18 neck bore into the torso.`
    },
    pi_stereo: {
      title: 'Cyber brain head: Pi Camera 3 ×2',
      hardware: [
        { item: 'Raspberry Pi Camera Module 3', qty: 2, where: 'Pods on the front of the ring, 80 mm apart (a stereo pair)' },
        { item: 'M2×6 self-tapping screw', qty: 8, where: 'Camera boards into the posts behind each eye (4 per camera)' },
        { item: 'Pi camera ribbon, long enough to reach the torso (22-to-15 pin for a Pi 5)', qty: 2, where: 'Pods → ring → down the neck to the Pi' }
      ],
      steps: `
1. Plug a ribbon into each camera board and feed it in through the pod ahead of the board; it goes back through the channel into the ring.
2. Push each board into its pod (25 × 24 mm) and fix it with four M2×6 self-tapping screws into the posts behind it.
3. Run both ribbons across the ring floor and down the Ø18 neck bore into the torso. A Raspberry Pi 5 has two camera ports, so one Pi runs both.`
    },
    no_camera: {
      title: 'Cyber brain head: no camera',
      hardware: [],
      steps: `
1. Nothing to fit at the front. The ring's six side bosses and the Ø18 neck bore are there for sensors or a camera later.`
    }
  }[v];
  return {
    title: cam.title,
    order: 51,
    files: [`STL/head/cameras/cyber_brain/${v}/frame_mm.stl`, 'STL/head/cameras/cyber_brain/dome_mm.stl'],
    figures: [{ src: 'Assets/head_cyber_brain.png', caption: 'The cyber brain heads, with and without the dome' }],
    picture: { dir: [1, 0.35, 0.6] },
    hardware: [...cam.hardware, ...common,
      { item: 'M3 heat-set insert (hole Ø4.0), optional', qty: 6, where: 'Sensor bosses round the ring, for sensors or lights' }],
    print: `
- The neck, sensor ring and brain are one print, \`cameras/cyber_brain/${v}/frame_mm.stl\`, on the same neck as the other heads, with no side panels or brows. It is about 188 × 176 × 198 mm. Print it upright on the neck foot. The brain needs supports under it.
- The dome, \`cameras/cyber_brain/dome_mm.stl\`, is a separate print in clear PETG: 176 × 176 × 102 mm, 2 mm wall. Print it flange down with 2 walls and no infill, so it stays as clear as possible.`,
    assemble: cam.steps + `
${cam.steps.trim().split('\n').length + 1}. Press the four M3 heat-sets into the bosses in the top of the ring.
${cam.steps.trim().split('\n').length + 2}. Put the dome on the ring and screw its flange down with four M3×8 screws.`
  };
}

export const BUNDLES = {
  common: {
    title: 'General',
    order: 0,
    files: [],
    figures: [
      { src: 'Assets/robot_full.png', caption: 'The whole robot' },
      { src: 'Assets/robot_exploded.png', caption: 'The whole robot, exploded' }
    ],
    extras: { renders: ['Assets/**'] },
    print: `
- 0.4 mm nozzle, 0.2 mm layers, **at least 4 walls** (the parts were designed around 1.6 mm walls).
- PLA or PETG. 15–20 % gyroid infill is plenty for panels; use more on joint parts (see each section).
- M3 heat-set inserts go in **Ø4.0 mm** holes. Bearing seats are a light press fit (bore = OD + 0.10 mm).
- STLs are in millimetres unless the guide says otherwise. A few stock reference meshes are in metres: scale them ×1000.
- Check fits on your printer before the big prints: print the fit tests listed in each section first.`
  },

  /* ------------------------------------------------------------ legs */
  fit_6512: {
    title: 'Fit tests for the leg actuator',
    order: 9,
    files: ['STL/legs/fit_test_6512_*.stl'],
    print: `
- **Print these two first** and try them on one finished actuator. \`fit_test_6512_pocket\` is the mouth of a leg pocket (Ø88.4): the actuator should slide in by hand. \`fit_test_6512_output\` should sit on the output with all 6 bolts lined up.
- The leg pockets were sized from the robot models Berkeley publish, not from the actuator's own print files, so check before printing a whole leg.`
  },
  legs: {
    title: 'Legs',
    order: 14,
    files: [
      'STL/legs/{left,right}_hip_pitch_link_integrated.stl',
      'STL/legs/{left,right}_hip_roll_link_integrated_yaw.stl',
      'STL/legs/{left,right}_hip_yaw_link_knee_integrated_yaw.stl',
      'STL/legs/{left,right}_ankle_roll_link_ears.stl',
      'STL/legs/{left,right}_ankle_cross_6803.stl',
      'STL/legs/ankle_axle_{pitch,roll}_{head,nut}.stl'
    ],
    copies: { 'STL/legs/ankle_axle_*.stl': 2 },
    extras: {
      source: ['tools/leg_6512/**'],
      reference: ['STL/legs/stock/**', 'STL/legs/feet/**']
    },
    docs: ['STL/legs/README.md'],
    picture: { with: ['knee_ankle', 'knee_integrated', 'pelvis_waist'] },
    figures: [
      { src: 'Assets/legs_6512.png', caption: 'Legs with the 6512 actuators, assembled and exploded' },
      { src: 'Assets/ankle_6803.png', caption: 'Ankle: gold cross, orange half axles, dark 6803 bearings' }
    ],
    hardware: [
      { item: 'M3×12 countersunk', qty: 60, where: 'Hip and knee actuators into their links, from behind (8 each; hip yaw 6)' },
      { item: 'M3 nut', qty: 60, where: 'Hex pockets in the back of the hip and knee motor shells, fitted before the motor' },
      { item: 'M3×16 socket head', qty: 48, where: 'Links onto the hip and knee outputs (6 per joint)' },
      { item: 'Bearing 6803-2RS (17×26×5)', qty: 8, where: 'Ankles (4 per ankle), the same bearing as the arms' },
      { item: 'M6×30 socket head, 8.8 or stronger', qty: 2, where: 'Ankle pitch axle (1 per ankle)' },
      { item: 'M6×60 socket head, 8.8 or stronger', qty: 2, where: 'Ankle roll axle (1 per ankle)' },
      { item: 'M6 nylon lock nut', qty: 4, where: 'Ankle axles (2 per ankle)' }
    ],
    print: `
- The leg links are in the assembly frame: lay each one on its flattest face in the slicer. PETG is recommended for the shins.
- **Feet:** 5 walls or more, with the two bearing supports solid if your slicer allows it.
- **Crosses** flat on their side and **axles** flange down, both 100 % solid. Print one axle first and check it slides into a 6803 bearing.
- The shins, crosses and feet only fit each other. Don't mix them with older versions.`,
    assemble: `
1. **Hip pitch link** onto the hip pitch output with 6 × M3×16, through the holes in its outer side. Do this before the hip roll actuator goes in.
2. **Hip roll actuator** into the hip pitch link, output forward. Fit 8 × M3×12 countersunk from behind.
3. **Thigh** onto the hip yaw actuator, on the bench: 6 × M3×16 up the long holes in the thigh. They are up to 185 mm deep and Ø7.6, so you need a 2.5 mm hex bit on a long 1/4" extension.
4. Slide the hip yaw actuator, with the thigh on it, up into the **hip roll link** and fit 6 × M3×12 countersunk from above.
5. **Hip roll link** onto the hip roll output with 6 × M3×16, from the front.
6. **Knee actuator** into the thigh, output facing out: 8 × M3×12 countersunk from behind.
7. **Foot, front axle first.** Put a lock nut in \`ankle_axle_roll_nut\`, push it forwards through the front support from the middle, and leave it under the shoe roof.
8. **Foot bearings.** Lower two 6803 bearings into the foot and press them outwards into the two supports.
9. **Shin bearings.** Press one 6803 into each ring at the bottom of the shin, from the outside, down to the lip.
10. **Ankle roll.** Drop the cross in between the foot bearings and pull the front axle back through its bearing into the cross. Push \`ankle_axle_roll_head\` in through the hole in the heel and fit the M6×60, also through the heel.
11. **Ankle pitch.** Lower the shin rings over the cross. Tilt the foot about 10° away from the side you're working on, fit \`ankle_axle_pitch_head\` and \`ankle_axle_pitch_nut\`, then the M6×30.
12. Tighten both ankle bolts until the play goes, about 2 N·m. They clamp printed parts, so go gently. The foot must still swing freely.
13. **Shin** onto the knee output with 6 × M3×16, leg straight.

**Knee limit:** set the knee to 150° (2.618 rad) at most in your controller. Past that the calf meets the thigh.`
  },
  leg_actuator: {
    title: 'Leg actuator (Berkeley 6512)',
    order: 11,
    files: [],
    count: { per: { legs: 8, knee_ankle: 4, waist: 1 }, min: 1, unit: 'actuator' },
    siteFigures: [
      { src: 'assets/img/actuator/still_exploded.webp', caption: 'Every part of one actuator, in build order. Pictured: the smaller 5010, which goes together the same way' },
      { src: 'assets/img/actuator/loop_how.webp', caption: 'How it works: the input turns five times while the output turns a third of a turn' },
      { src: 'assets/img/actuator/loop_output.webp', caption: 'Steps 1–4: output and housing front' },
      { src: 'assets/img/actuator/loop_cycloid.webp', caption: 'Steps 5–8: the cycloidal stage' },
      { src: 'assets/img/actuator/loop_close.webp', caption: 'Steps 9–12: closing the gearbox' },
      { src: 'assets/img/actuator/loop_motor.webp', caption: 'Steps 13–16: motor and encoder (the 6512 has 8 long screws, not 4)' }
    ],
    hardware: [
      { item: 'MAD Components M6C12 150KV brushless motor', qty: 1, where: 'In the motor shell' },
      { item: 'B-G431B-ESC1 motor driver', qty: 1, where: 'Drives the motor, on the CAN bus' },
      { item: 'AS5600 magnetic encoder board with its magnet', qty: 1, where: 'Under the motor; magnet on the motor shaft' },
      { item: 'Bearing 6811ZZ (55×72×9)', qty: 2, where: 'Output shaft, front and rear of the housing' },
      { item: 'Bearing 6701-2RS (12×18×4)', qty: 2, where: 'One in each cycloidal disc' },
      { item: 'Bearing MR106-2RS (6×10×3)', qty: 13, where: '12 on the output pins, inside the discs, and 1 on the input shaft tip' },
      { item: 'M4×15 hex standoff', qty: 1, where: 'Input shaft hex socket' },
      { item: 'M3×55 socket head', qty: 8, where: 'From the output side, through the housing and motor shell' },
      { item: 'M3×30 socket head', qty: 6, where: 'Output shaft front to rear, through the pins' },
      { item: 'M3 heat-set insert, 4×5', qty: 24, where: 'Output shaft (12), back of the motor shell (8), and Berkeley\'s count includes 4 more' },
      { item: 'M2 heat-set insert, 3×3.5', qty: 4, where: 'Encoder board' },
      { item: 'Silicone wire and connectors for CAN, power and encoder', qty: 'TBC', where: 'See Berkeley\'s wiring guide' }
    ],
    print: `
- **The actuator's print files aren't in this zip.** Get them from Berkeley: [6512 Cycloidal Gear Actuator on MakerWorld](https://makerworld.com/en/models/1220823-6512-cycloidal-gear-actuator). Don't use their 5010: it is Ø70 mm and too small for the M6C12 motor.
- There are two print profiles there. **Housing** is for the housing, output shaft and motor shell; **Shaft** is for the parts that take the gear load.
- About 0.12 kg of PLA each, by Berkeley's count. This isn't in the filament estimate.
- Print one set and check the bearings before printing more: they should press into their seats firmly by hand.`,
    assemble: `
1. **Output.** Melt 6 M3 inserts into the back of the output shaft front. Press an MR106 bearing into the small pocket in its middle.
2. Press a 6811 bearing onto the output shaft front, against its flange.
3. Lower the housing front over the bearing.
4. Stack the housing middle (the ring of pins) on top, lining up the holes.
5. **Cycloidal stage.** Press the M4×15 hex standoff into the hex socket in the input shaft, then push the shaft's thin end into the MR106.
6. Press a 6701 bearing into each cycloidal disc. Lower the first disc over the six output pins and onto the lobe nearest the output, then drop an MR106 over each pin, inside the disc's holes.
7. Slide a printed spacer onto each of the six pins.
8. Turn the second disc 180° to the first, lower it onto the other lobe and drop the last six MR106 over the pins. The input shaft should now turn the output slowly and smoothly; if a disc binds, lift it, turn it a lobe and try again.
9. **Close the gearbox.** Melt 6 M3 inserts into the output shaft rear. Fit it onto the pins with the second 6811 bearing.
10. Put the housing rear on top. It stays loose until step 15, so keep the stack held together.
11. Turn it over and fit the 6 × M3×30 through the output pins.
12. Turn the input by hand and check it runs smoothly.
13. **Motor and encoder.** Screw the motor shaft adapter onto the motor and glue the encoder's magnet to the other end of the motor shaft.
14. Melt 8 M3 inserts into the back of the motor shell, and put 8 M3 nuts in the hex pockets next to them: the leg screws go into those nuts. **For the waist actuator leave the nuts out.** Then screw the motor to the shell's base plate.
15. Bring the two halves together so the adapter meets the input shaft, and fit the 8 × M3×55 from the output side. Tighten evenly in a star pattern, just enough to clamp. **Waist actuator:** don't do this step yet, see *Waist*.
16. Fix the AS5600 board under the base plate, about 1 mm from the magnet. Wire the motor, encoder and CAN to the B-G431B-ESC1, then test on a current-limited supply.

The animated guide on the website shows each step: [open3dhumanoid.github.io/guides/actuator.html](https://open3dhumanoid.github.io/guides/actuator.html).`
  },
  knee_ankle: {
    title: 'Shins with ankle actuators',
    order: 15,
    files: ['STL/legs/{left,right}_knee_link_ankle.stl', 'STL/legs/ankle_crank.stl'],
    copies: { 'STL/legs/ankle_crank.stl': 4 },
    figures: [
      { src: 'Assets/shin_reinforced.png', caption: 'The reinforced shin' },
      { src: 'Assets/shin_stress.png', caption: 'Simulated stress before and after, 120 N sideways push at the ankle' }
    ],
    hardware: [
      { item: 'M3×12 countersunk', qty: 32, where: 'Ankle actuators into the shins (8 each)' },
      { item: 'M3 nut', qty: 32, where: 'Hex pockets in the back of the ankle motor shells' },
      { item: 'M3×16 socket head', qty: 24, where: 'Cranks onto the ankle outputs (6 each)' },
      { item: 'Ankle rod, about 195 mm between centres', qty: 2, where: 'Upper ankle crank to the foot (1 per leg)' },
      { item: 'Ankle rod, about 104 mm between centres', qty: 2, where: 'Lower ankle crank to the foot (1 per leg)' },
      { item: 'Ball links and pins for the ankle rods', qty: 'TBC', where: 'Not chosen yet; the crank hole is Ø4.3' }
    ],
    print: `
- **Shins:** PETG, 5 walls or more, 25–30 % infill, and the **top 100 mm (the knee end) solid**. Each is 360 mm long, so it needs a tall printer or cutting in two.
- \`ankle_crank.stl\` isn't placed in \`robot_assembly.scad\` yet. Print four.`,
    assemble: `
1. Slide the two ankle actuators into each shin. The upper one faces outwards and the lower one inwards. Fit 8 × M3×12 countersunk from behind each.
2. Bolt an \`ankle_crank\` to each output with 6 × M3×16, arm pointing back towards the heel.
3. With both actuators at zero and the foot flat, make up the rods so neither one pushes the foot, and fit them. The lengths are calculated, so expect to adjust them.
4. Turn both cranks by hand: the foot pitches when they work together and rolls when they work against each other.`
  },
  knee_integrated: {
    title: 'Shins without ankle actuators',
    order: 15,
    files: ['STL/legs/{left,right}_knee_link_integrated.stl'],
    print: `
- This shin doesn't have the reinforcement of the ankle version. Print it in PETG with 5 walls or more.`
  },
  pelvis_waist: {
    title: 'Pelvis',
    order: 12,
    files: ['STL/legs/pelvis_{left,right}_half_waist.stl'],
    hardware: [
      { item: 'M3 heat-set insert (hole Ø4.0)', qty: 15, where: 'Pelvis: 7 in the left half, 8 in the waist pocket floor' },
      { item: 'M3×12 socket head', qty: 7, where: 'Joining the pelvis halves' },
      { item: 'Dowel pin Ø4×20', qty: 2, where: 'Lining up the pelvis halves' }
    ],
    assemble: `
1. Melt 7 M3 inserts into the left half and 8 into the floor of the waist pocket.
2. **Hip pitch actuators first,** while the halves are apart: slide one into each half from the outside and fit 8 × M3×12 countersunk from the split plane. The heads must sit flush.
3. Join the halves on the two dowels with 7 × M3×12 socket heads, and lead the hip pitch wires out of the slot at the back.`
  },

  /* ------------------------------------------------------------ waist */
  waist: {
    title: 'Waist',
    order: 13,
    files: ['STL/legs/waist_yaw_link_integrated.stl'],
    extras: { reference: ['STL/torso_waist_parts_unmodified/**'] },
    hardware: [
      { item: 'M3×10 socket head', qty: 8, where: 'Waist motor shell into the pelvis, from above' },
      { item: 'M3×16 socket head', qty: 6, where: 'Waist yaw link onto the waist output' }
    ],
    print: `
- The waist yaw joint uses the same printed actuator as the legs (see *Leg actuator*).`,
    assemble: `
The waist actuator goes in as two halves, because its screws can only be reached from above.
1. Lower only the **motor shell**, with its motor and encoder but without the 8 nuts, into the pelvis. Lead its wires out of the back slot.
2. Fit 8 × M3×10 down through the empty nut pockets into the inserts in the pocket floor. If a head is tight, open its pocket to 6 mm with a drill.
3. Set the **gearbox** on top so the adapter meets the input shaft, and clamp it with its 8 × M3×55.
4. Bolt the **waist yaw link** to the output with 6 × M3×16.`
  },

  /* ------------------------------------------------------------ torso */
  torso: {
    title: 'Torso',
    order: 30,
    files: ['STL/torso_frame/print/*.stl', 'STL/torso_frame/print/orientation.json', 'STL/torso_frame/checks.json'],
    preview: ['STL/torso_frame/*.stl'],
    extras: {
      assembly: ['STL/torso_frame/*.stl'],
      source: ['tools/torso_fixes/**'],
      reference: ['STL/torso/**']
    },
    docs: ['STL/torso_frame/README.md'],
    figures: [
      { src: 'Assets/torso_frame_preview.png', caption: 'Torso panels on the 2020 frame' },
      { src: 'Assets/torso_frame_trays.png', caption: 'Frame with the compute and driver trays' },
      { src: 'Assets/torso_inside.png', caption: 'Inside the torso' },
      { src: 'Assets/shoulder_block_bolt_access.png', caption: 'Bolt shafts in the shoulder blocks' }
    ],
    hardware: [
      { item: '2020 aluminium extrusion frame', qty: 'TBC', where: 'Torso frame the panels bolt onto' },
      { item: 'M5 socket head bolt', qty: 8, where: 'Shoulder blocks → 2020 top rails (4 per block)' }
    ],
    print: `
\`STL/torso_frame/print/\` has every part already turned and sitting on the bed:

| Part | Qty | Lies on | Supports |
|---|---|---|---|
| front_panel | 1 | top seam (upside down) | yes, ~36 cm² |
| back_panel | 1 | top seam (upside down) | yes, ~24 cm² |
| top_panel | 1 | front seam | yes, ~49 cm² (head socket) |
| shoulder_block_L / _R | 1 each | inner face | yes, ~52 cm² (servo pocket roof) |
| hatch_L / _R | 1 each | inside face | none |
| bottom_plate | 1 | top face (upside down) | none |
| compute_tray, driver_tray | 1 each | flat | none |

Every part fits a 220 × 220 × 250 mm bed; the front and back panels need most of it. PLA or PETG, 3–4 walls, 15–20 % gyroid. Tree supports are easiest to clean off the curved panels.`,
    assemble: `
1. Build the 2020 aluminium frame.
2. Put each shoulder block on the top rails, drop its 4 M5 bolts down the shafts in the dome and tighten them with a long 4 mm hex key (about 57 mm down).
3. Fit the front, back and top panels, the bottom plate and the compute and driver trays. The panels slide off along their own axis, so they can come off again for wiring.

Details: \`STL/torso_frame/README.md\`.`
  },

  /* ------------------------------------------------------------ arms */
  arms_common: {
    title: 'Arms',
    order: 40,
    files: [],
    extras: {
      assembly: ['STL/arms/arm_assembly.scad'],
      source: ['tools/arm_fixes/**']
    },
    docs: ['STL/arms/README.md'],
    picture: { with: ['arm_left', 'arm_right'] },
    figures: [
      { src: 'Assets/01_both_arms.png', caption: 'Both arms' },
      { src: 'Assets/04_exploded_joints.png', caption: 'Every joint, exploded' },
      { src: 'Assets/03_actuators_only.png', caption: 'The servo cartridges on their own' },
      { src: 'Assets/02_left_cutaway.png', caption: 'Left arm, cut away' },
      { src: 'Assets/shoulder_yaw_6803.png', caption: 'Shoulder yaw on its 6803 bearing' },
      { src: 'Assets/elbow_horn_hub.png', caption: 'Elbow horn hub' }
    ],
    print: `
- \`actuators/<joint>/\` parts are already oriented flat-face-down for printing. The link copies inside them (e.g. \`actuators/elbow/*_elbow_link.stl\`) are the ones to print.
- \`links/*_shoulder_pitch_link.stl\` is only in the link frame: orient it in the slicer yourself.
- Print the shoulder roll link on its side (an ear facing the bed) with 5 walls and at least 30 % infill; don't stand it on its base.
- Print the upper arm (\`*_shoulder_yaw_link\`) with solid floors (at least 6 top layers).
- The shoulder-yaw holder prints ring-down and needs a support under the ear block at the spline end.
- Print the horn pocket and micro-servo ear fit tests first if you have them (\`STL/arms/fit_tests/\`).`,
    assemble: `
Each arm has seven joints, laid out as on the G1:

| Joint | Servo | Bearing |
|---|---|---|
| Shoulder pitch | Standard 40×20 (in the torso shoulder block) | |
| Shoulder roll | Standard 40×20, 35 kg·cm (DS3235) | 6803 idler |
| Shoulder yaw | Micro 23×12, TowerPro MG92B | 6803 |
| Elbow | Standard 40×20 (DS3218 / DS3235) | |
| Wrist roll | Micro 23×12 (MG90S / MG92B) | 6805 |
| Wrist pitch | Micro 23×12 | 6803 idler |
| Wrist yaw | Micro 23×12 | 6803 idler |

Every joint uses the plastic 4-arm cross horn from the servo's bag, screwed (4 × M2×6) or glued into the horn pocket. Build the joints in this order, wrist first, so each finished joint can be tested before the next one hides it:

1. **Wrist yaw and wrist pitch (yoke joints, loaded from the back).** Inserts into the link flange and horn plate. Servo into the cartridge with its ears in the slots; screw the ears to the blocks (M2×5 on wrist pitch, M2×8 on wrist yaw). Slide cartridge + servo in from the back, lead in the cable channel round the bearing. Press the 6803 into the cap and screw cap + flange down (M2×12 self-tapper in the corner by the long end of the servo). Fit the horn, slide the yoke over and screw through the drive ear; push the idler pin into the bearing (press fit, a drop of CA if loose).
2. **Wrist roll (loaded from the front).** Plug out through the hole at the shaft end, servo in with its ears in the slots (M2×5). 6805 into the cap, horn arms trimmed to 11 mm, horn plate on. Screw cap + flange down (the screw by the long end of the servo is an M3×12 straight into the forearm). 4 × M3×6 through the wrist-roll base into the plate.
3. **Elbow (horn hub).** Cartridge into the lobe, plug out through the hole at the spline end, servo in with its lead down the slot, then the retaining ring. 4 short M3 inserts in the back of the horn hub; glue the horn (arms snipped to 19.8 mm) into its grooves. Hub onto the spline, centre screw, then the forearm over the hub with 4 × M3×8 from outside the disc.
4. **Shoulder yaw.** Trim ~1 mm off each MG92B ear tip. Servo into the cartridge (M2×5 into the ear blocks), cartridge into the top of the upper arm, plug out of the side opening. 2 × M3×30 from the top *before* the bearing. Press the 6803 onto horn plate part A, glue the horn into part B (\`horn_cup\`), screw A + B together (2 × M2×12), drop it in onto the spline and press the bearing home. Offer the hex key into the roll link socket and fit 2 × M3×16 down the yoke floor counterbores.
5. **Shoulder roll (yoke joint).** Inserts in the flange, horn plate, idler ear (3) and the 2 ear-screw holes. Cartridge in, servo in, 4 ear screws from underneath (M3×8 spline end, M3×10 far end). Lead out of the 11 × 6 mm hole in the end of the pitch link. Cap + bearing, horn, yoke, idler pin with 3 countersunk screws.
6. **Shoulder pitch hub.** 4 M2 inserts in \`shoulder_pitch_hornhub\`, horn glued in, horn clamp over it (4 × M2×6 countersunk). This goes onto the torso's shoulder pitch servo (see *Arms to torso*).

Full steps, cable routes, torque figures and checks: \`STL/arms/README.md\`.

**Shoulder yaw is the weak joint**: it needs about 5 kg·cm with the arm out and the elbow at 90°. An MG90S (2.2 kg·cm) will sag, so use a metal-geared micro servo rated 5 kg·cm or more.`
  },
  arm_left:  armBundle('left', 41),
  arm_right: armBundle('right', 42),

  /* ------------------------------------------------------------ head */
  head: {
    title: 'Head',
    order: 50,
    files: [],
    extras: {
      source: ['tools/head/**'],
      reference: ['STL/head/head_link.STL']
    },
    docs: ['STL/head/README.md', 'STL/head/cameras/README.md'],
    picture: { with: ['head_shell', 'panels_std', 'panels_smart', 'cam_d455', 'cam_pi_stereo', 'cam_pi_single', 'cam_evk4', 'cam_skull', 'cam_skull_realsense', 'cam_skull_pi_stereo', 'cam_skull_none', 'cam_brain_realsense', 'cam_brain_pi_stereo', 'cam_brain_none'], dir: [1, 0.35, 0.8] },
    hardware: [
      { item: 'M3 heat-set insert (hole Ø4.0, up to 8 mm long)', qty: 4, where: 'Pressed up into the underside of the neck foot' },
      { item: 'M3×16 socket head', qty: 4, where: 'Up through the top panel bosses into the neck inserts' }
    ],
    print: `
- Every head is one frame (\`frame_mm.stl\`, or your camera's version of it) with the neck, hub and camera mounts. The STLs are in millimetres, in the head's own frame: orient them in the slicer.`,
    assemble: `
1. Fit the camera to the frame (see your camera's section below).`
  },
  head_shell: {
    title: 'Head panels and brows',
    order: 52,
    files: ['STL/head/brow_{left,right}_mm.stl'],
    figures: [
      { src: 'Assets/head_cameras_overview.png', caption: 'The dome camera heads' },
      { src: 'Assets/head_camera_cable.png', caption: 'Camera cable route' }
    ],
    hardware: [
      { item: 'Head panel and brow fixings', qty: 'TBC', where: 'See STL/head/README.md' }
    ],
    print: `
- \`brow_left/right_mm\` are the brows, the same for every dome head (all but the skull). The five side panels are listed under your choice of panels.`,
    assemble: `
1. Fit the five side panels and the two brows to the dome.`
  },
  panels_std: {
    title: 'Standard head panels',
    order: 52.5,
    files: ['STL/head/panel_{0,1,2,3,4}_mm.stl'],
    print: `
- \`panel_0..4_mm\` are the dome's five removable side panels. They are in the head frame, already in place: orient them in the slicer.`
  },
  panels_smart: {
    title: 'Smart head panels',
    order: 51.5,
    files: ['STL/head/smart_head/*.stl'],
    docs: ['STL/head/smart_head/README.md'],
    figures: [
      { src: 'Assets/smart_head_overview.png', caption: 'Smart head, lights shut and open' },
      { src: 'Assets/smart_head_popup.png', caption: 'Pop-up light' }
    ],
    hardware: [
      { item: 'TowerPro MG92B (or 23 × 12 micro servo)', qty: 2, where: 'Pop-up lights' },
      { item: '5 mm LED (+ resistor)', qty: 8, where: 'Pop-up lights, 4 each', icon: 'board' },
      { item: '3 mm LED (+ resistor)', qty: 5, where: 'Power LEDs: back left 2, back 2, back right 1', icon: 'board' },
      { item: '0.96" SSD1306 OLED, I²C', qty: 1, where: 'Back left panel', icon: 'board' },
      { item: 'LM2596 buck regulator module', qty: 1, where: 'Shelf on the back left panel', icon: 'board' },
      { item: 'INA219 (or similar) current sensor', qty: 1, where: 'Shelf on the back left panel', icon: 'board' },
      { item: 'MAX7219 8 × 8 LED matrix module (32 mm 1088AS)', qty: 1, where: 'Back right panel', icon: 'board' },
      { item: '28 mm speaker, 8 Ω', qty: 1, where: 'Back panel', icon: 'board' },
      { item: 'MAX98357A I²S amplifier (or similar)', qty: 1, where: 'Inside the head, on foam tape', icon: 'board' },
      { item: 'INMP441 I²S MEMS microphone board', qty: 1, where: 'Back panel', icon: 'board' },
      { item: 'BH1750 light sensor (GY-302)', qty: 1, where: 'Back panel', icon: 'board' },
      { item: 'M3×10 socket head', qty: 4, where: 'Flap axles, 2 per flap' },
      { item: 'M2×6 self-tapping', qty: 6, where: 'Pop-up servo ears (4), matrix strap (2)' },
      { item: 'M3×12 screw, 2 washers and a nut', qty: 4, where: 'Shelf boards (or M2.5 for small boards)' },
      { item: 'M2×5 self-tapping', qty: 4, where: 'OLED strap, speaker ring' },
      { item: 'M2×4 self-tapping', qty: 4, where: 'Microphone strap, light sensor strap' },
      { item: 'Epoxy', qty: 'TBC', where: 'Servo horn into each pop-up servo gear' }
    ],
    print: `
- Print the five \`panel_*_mm\` from \`smart_head/\` **instead of** the standard panels: they fit the same frame, brows and screws. They print the same way as the standard panels; the pads, bosses, brackets and the shelf are all on the inside.
- **Flaps:** on their flat front end, the face with the LEDs.
- **Gears, straps and the speaker ring:** flat as they are. The panels, flaps and gears are in the head frame, already in place; the straps and the ring are flat at the origin.`,
    assemble: `
1. **Pop-up gear.** Trim each servo's cross horn arms to 5.5 mm from the centre and epoxy the horn into the pocket in the back of \`popup_servo_gear\`, flat face first.
2. **LEDs.** Put 4 × 5 mm LEDs into each flap's block from the cavity behind it, dome first, until each flange stops. Glue them, solder the leads, and bring the wires out with a loose loop, because the flap turns 90°.
3. **Flap.** Set each flap in its opening in a front panel from inside the head and fit its two M3×10 axle screws through the brackets. Check it swings freely.
4. **Servo.** Turn the servo to the "shut" end of its travel, push the gear onto the spline and fit the horn screw through the middle of the gear.
5. **Mesh.** Slide the servo into its bracket's U-slot from the inside so the gears mesh as it goes home, and screw both ears down with M2×6 self-tappers.
6. **Back left.** Fit the OLED in its pocket behind the window with \`oled_strap\` and 2 × M2×5. Push the two 3 mm power LEDs in from behind. Screw the LM2596 and the current sensor to the shelf rails with M3×12, washers and nuts.
7. **Back right.** Fit the 8 × 8 matrix in its socket with \`matrix_strap\` and 2 × M2×6, and its power LED.
8. **Back.** Fit the speaker under \`speaker_ring\` (2 × M2×5), the INMP441 over the 7-hole port with a thin foam ring under \`mic_strap\` (2 × M2×4), the BH1750 behind its slot with \`light_strap\` (2 × M2×4), and the two power LEDs. Stick the amplifier inside with foam tape.
9. Wire it up: the OLED, current sensor and light sensor share one I²C bus, the matrix is on SPI, the microphone and amplifier on I²S. One ESP32-S3 or the head's Raspberry Pi runs all of it.`
  },
  cam_d455: {
    title: 'Camera: Intel RealSense D455',
    order: 51,
    files: ['STL/head/frame_mm.stl'],
    preview: ['STL/head/frame_mm.stl', 'box:d455'],
    picture: { dir: [1, 0.2, 0.3] },
    hardware: [
      { item: 'Intel RealSense D455', qty: 1, where: 'Head cradle' },
      { item: '1/4-20 screw', qty: 1, where: 'D455 tripod mount → cradle boss' },
      { item: 'USB-C cable (straight plug, or right-angle for the old tube)', qty: 1, where: 'Camera → torso, down the neck' }
    ],
    assemble: `
1. The D455 sits on the tripod boss in the cradle (9.7 mm above the floor) and is held by the 1/4-20 screw.
2. Its USB-C port is on the underside, so a straight plug points down through one of the slots in the cradle floor (16 mm front to back, 10–56 mm out from the middle, one each side).
3. Run the cable back under the cradle, in through the 16 × 12 mm opening in the front of the neck and down the Ø18 bore into the torso. A USB-A plug fits through, so you can feed it from either end.
4. A right-angle USB-C plug can lie in the 9.7 mm gap under the camera and use the older Ø13 tube to the neck instead.`
  },
  cam_skull_realsense: skullBundle('realsense'),
  cam_skull_pi_stereo: skullBundle('pi_stereo'),
  cam_skull_none: skullBundle('no_camera'),
  cam_brain_realsense: brainBundle('realsense'),
  cam_brain_pi_stereo: brainBundle('pi_stereo'),
  cam_brain_none: brainBundle('no_camera'),
  cam_skull: {
    title: 'Skull head (original)',
    order: 51,
    files: ['STL/head/cameras/skull/frame_mm.stl'],
    picture: { dir: [1, 0.2, 0.3] },
    figures: [],
    hardware: [
      { item: 'Raspberry Pi Camera Module 3', qty: 2, where: 'One in each eye socket, about 60 mm apart (a stereo pair)' },
      { item: 'M2×6 self-tapping screw', qty: 8, where: 'Camera boards into the posts behind each eye (4 per camera)' },
      { item: 'Pi camera ribbon, long enough to reach the torso (22-to-15 pin for a Pi 5)', qty: 2, where: 'Eyes → down the neck to the Pi' }
    ],
    print: `
- The original skull is a single print, \`cameras/skull/frame_mm.stl\`, on the same neck as the dome heads, and has no side panels or brows. It is about 198 × 156 × 222 mm, so it fits a 220 × 220 × 250 mm bed.
- Print it upright on the neck foot. The face (eye sockets, nose and jaw) needs supports.`,
    assemble: `
1. Plug a ribbon into each camera board and feed it in through the eye ahead of the board.
2. Push each board in through its eye socket into the square pocket behind it (25 × 24 mm), connector at the bottom.
3. Fix each board with four M2×6 self-tapping screws through its mounting holes into the posts behind it.
4. Run both ribbons down inside the skull and down the Ø18 neck bore into the torso. A Raspberry Pi 5 has two camera ports, so one Pi runs both eyes.`
  },
  cam_pi_stereo: piBundle('stereo'),
  cam_pi_single: piBundle('single'),
  cam_evk4: {
    title: 'Camera: Prophesee EVK4 HD (event)',
    order: 51,
    files: ['STL/head/cameras/event_evk4/frame_mm.stl'],
    picture: { dir: [1, 0.2, 0.3] },
    figures: [{ src: 'Assets/head_camera_eyes_cut.png', caption: 'Cut through each camera eye' }],
    hardware: [
      { item: 'Prophesee EVK4 HD', qty: 1, where: 'Head (30 × 30 × 36 mm body)' },
      { item: '1/4-20 screw, about 1/2" long, with a washer', qty: 1, where: 'Up through the cradle floor slot into the camera' },
      { item: 'USB-C cable', qty: 1, where: 'Camera → torso, over the hub and down the neck' }
    ],
    print: `
- This camera has its own head frame, \`cameras/event_evk4/frame_mm.stl\`: the stock frame with the D455 opening closed by a 3 mm face and a square eye for the EVK4 body. Print it the same way as the stock frame.`,
    assemble: `
1. Slide the EVK4 in from the front through its eye (30 × 30 mm, plus 0.25 mm clearance). The body sits on a platform in the cradle with its front flush with the face and the lens standing out in front.
2. From under the head, put a 1/4-20 screw (about 1/2") with a washer up through the 27 mm slot in the cradle floor into the camera's tripod thread. The slot lets you find the thread, as Prophesee don't publish where it is.
3. If the USB-C port is on the back of the body, there's 26 mm in front of the neck hub for a straight plug. Run the cable back over the hub and down the Ø18 neck bore.`
  },

  /* ------------------------------------------------------------ power */
  power_mains: {
    title: 'Power: mains supply',
    order: 60,
    files: [],
    siteFigures: [
      { src: 'assets/img/battery/still_mains.webp', caption: 'The robot’s power cable at its back, with the backpack rails fitted (they’re optional on mains)' }
    ],
    hardware: [
      { item: 'Adjustable 24 V supply, 30 A or more', qty: 1, where: 'Set to 23 V. Use a current-limited bench supply for first tests' },
      { item: 'Regen clamp with its resistor (e.g. ODrive Regen Clamp)', qty: 1, where: 'In the supply’s lead: takes the power the motors push back' },
      { item: 'XT90-S (anti-spark) plug', qty: 1, where: 'End of the supply’s lead' },
      { item: 'XT90 plug', qty: 1, where: 'Robot’s power cable' },
      { item: '10 AWG silicone wire, red and black (m)', qty: 3, where: 'Robot’s power cable and the supply’s lead' }
    ],
    assemble: `
1. Run a 10 AWG power cable from the motor drivers out through the 16 mm hole in the back panel, and put the XT90 on its end.
2. Turn the supply down to 23 V. Fit the regen clamp in its lead, then the XT90-S, and check the polarity with a multimeter.
3. Hang the robot from its stand, plug it in, and keep the cable clear of the legs.

You can add the battery backpack later: it uses the same plug and clips on without reprinting the torso. See [open3dhumanoid.github.io/guides/battery.html](https://open3dhumanoid.github.io/guides/battery.html).`
  },
  power_battery: {
    title: 'Power: battery backpack',
    order: 60,
    files: ['STL/backpack/print/*.stl', 'tools/backpack_leds/backpack.yaml'],
    preview: ['STL/backpack/*.stl'],
    extras: { assembly: ['STL/backpack/*.stl'], source: ['tools/torso_fixes/battery_pack.py'] },
    docs: ['STL/backpack/README.md'],
    copies: { '**/*_x4.stl': 4, '**/*_x2.stl': 2 },
    picture: { dir: [-1, 0.45, -0.8] },
    siteFigures: [
      { src: 'assets/img/battery/still_exploded.webp', caption: 'Every part, in the order it goes together' },
      { src: 'assets/img/battery/loop_rails.webp', caption: 'Step 1: rails on the torso' },
      { src: 'assets/img/battery/loop_body.webp', caption: 'Step 2: pack body' },
      { src: 'assets/img/battery/loop_cells.webp', caption: 'Step 3: batteries and wiring bay' },
      { src: 'assets/img/battery/loop_cover.webp', caption: 'Step 4: cover, LED bars and BMS' },
      { src: 'assets/img/battery/wiring.svg', caption: 'Step 5: wiring' },
      { src: 'assets/img/battery/loop_shut.webp', caption: 'Step 6: close the pack' },
      { src: 'assets/img/battery/loop_dock.webp', caption: 'Step 7: clip it on' }
    ],
    hardware: [
      { item: '6S 5000 mAh LiPo battery (up to 158×51×57 mm)', qty: 2, where: 'Side by side in the pack, wired in parallel' },
      { item: 'JK-B1A8S10P battery management system (BMS)', qty: 1, where: 'In the cover. Measure it before printing the cover' },
      { item: 'MAXI fuse holder with 60 A fuse', qty: 2, where: 'One in each battery’s positive lead' },
      { item: '2 A resettable fuse (PTC), 30 V or more', qty: 14, where: 'One in each balance wire' },
      { item: 'Battery plug and 6S JST-XH balance lead, to match your batteries', qty: 2, where: 'Battery harness' },
      { item: 'XT90-S (anti-spark) plug', qty: 1, where: 'Pack output' },
      { item: 'XT90 plug', qty: 1, where: 'Robot’s power cable' },
      { item: '8-LED WS2812 stick (51×10 mm)', qty: 2, where: 'Charge bars in the cover' },
      { item: 'ESP32-S3 board', qty: 1, where: 'Wiring bay: reads the BMS, drives the charge bars' },
      { item: '5 V step-down converter, 30 V input, 2 A', qty: 1, where: 'Wiring bay' },
      { item: '10 AWG silicone wire, red and black (m)', qty: 2, where: 'Battery, BMS and output leads' },
      { item: 'M5×30 socket head', qty: 4, where: 'Rails, in place of the back panel’s bolts' },
      { item: 'M3 heat-set insert (hole Ø4.0)', qty: 18, where: 'Backpack: clips 6, cover 4, BMS clips 4, handle 4' },
      { item: 'M3×8 countersunk', qty: 10, where: 'Backpack clips and handle' },
      { item: 'M3×8 socket head', qty: 8, where: 'Backpack cover and BMS clips' },
      { item: '25 mm velcro strap', qty: 2, where: 'Round the batteries' },
      { item: 'Foam sheet, 3–5 mm', qty: 1, where: 'Behind and beside the batteries, over the BMS' }
    ],
    print: `
- **PETG or ASA**, not PLA: the clips have to flex and the pack gets warm.
- Print \`fit_test_pack_corner_L\`, one rail and one clip first, and check they hook on, drop and click.
- Rails: 5 walls, 40 % infill. Clips: on edge, solid, 8 mm brim. Body and cover: 4 walls.
- Four \`pack_bms_clip_x4\` and two \`pack_led_diffuser_x2\` (white or clear).`,
    assemble: `
1. **Rails.** Swap the back panel's four bolts, one at a time, for M5×30 through the two rails. Bring the robot's power cable out of the 16 mm hole.
2. **Body.** Press in the M3 inserts, then fit the two clips, the handle and the BMS power button.
3. **Batteries.** Foam on the front wall, batteries in with their leads down through the shelf, a strap round both at each height. Fuses, converter and ESP32 go in the bay below. Dry fit it, then take the batteries out for the wiring.
4. **Cover.** Diffusers, LED sticks (first LED at the bottom), then the BMS on its ribs with four clips.
5. **Wiring.** Batteries unplugged and fuses out. Wire both packs in **parallel**, never in series, each through its own 60 A fuse. The BMS goes in the negative lead, and everything on the robot side returns to P−, never B−. Check every connection with a multimeter before plugging in a battery.
6. **Settings.** In the JK app: Li-ion, 6 cells, 10 Ah, 4.20 V over-voltage, 3.10 V under-voltage. Flash \`tools/backpack_leds/backpack.yaml\` to the ESP32.
7. **Close and clip on.** Hook the cover's top edge in, fit its 4 screws. Hold the pack against the rails 10 mm high and let it drop until both clips click, then plug it in.

Do the wiring from the full guide, which has the diagram, the checks and the charging advice: [open3dhumanoid.github.io/guides/battery.html](https://open3dhumanoid.github.io/guides/battery.html).`
  }
};

export const CONNECTIONS = [
  {
    need: ['legs', 'waist'],
    title: 'Waist to pelvis',
    md: `The waist actuator sits in the top of the pelvis, output up. Fit it after the pelvis halves are joined, and before the torso goes on.`
  },
  {
    need: ['waist', 'torso'],
    title: 'Torso to waist',
    md: `The torso frame stands on the waist yaw link. Check the fixing against \`robot_assembly.scad\` (torso_link frame, 44 mm above the waist yaw axis).`
  },
  {
    need: ['torso', 'arms_common'],
    title: 'Arms to torso',
    hardware: [
      { item: 'M3 heat-set insert (hole Ø4.0)', qty: 4, where: 'Shoulder pitch servo ear seat in the torso (4 per shoulder)', per: ['arm_left', 'arm_right'] },
      { item: 'M3×8 socket head', qty: 4, where: 'Shoulder pitch servo ears (4 per shoulder)', per: ['arm_left', 'arm_right'] }
    ],
    md: `
1. **Shoulder pitch servo (in the torso).** Press 4 M3 inserts into the servo seat in the shoulder block. With the hatch off, push the servo's plug down the cable bay and out through the drop shaft into the torso. Slide the servo in from the hatch side with its ears on, lead lying in the bay, until it stops on its ears. Screw the 4 ears down with M3×8 into the inserts, then fit the hatch.
2. **Arm.** Fit the shoulder pitch horn hub (with its clamp) to the servo with the centre screw. Slide the pitch link's hex socket onto the hub and fit 2 radial M3×8, one from the top and one from the bottom.
3. Run each arm's servo leads back to the torso with a service loop across every joint.

The hub assumes the servo horn sits about 2 mm inboard of the pitch link face; check it against your torso.`
  },
  {
    need: ['torso', 'head'],
    title: 'Head to torso',
    md: `
1. Bolt the top panel to the 2020 frame first, with the M5 bolts down its shafts: the neck foot covers their tops.
2. Press the four M3 heat-set inserts into the underside of the neck foot.
3. Feed the camera cable (or ribbons) down the Ø18 neck bore and through the top panel's centre hole.
4. Sit the head on the panel. With the front panel off, put the four M3×16 screws up through the bosses from inside the torso into the inserts. A 2.5 mm ball-end key reaches them at an angle from below.

Every head, the skull included, fixes on the same way.`
  }
];

/* ---------------------------------------------------------------- helpers */
function armBundle(side, order) {
  const s = side;
  return {
    title: side === 'left' ? 'Left arm' : 'Right arm',
    order,
    files: [`STL/arms/${s}/actuators/**`, `STL/arms/${s}/links/${s}_shoulder_pitch_link.stl`],
    // No longer used since the 6803 shoulder-yaw rebuild and the elbow horn hub (STL/arms/README.md)
    exclude: [`**/${s}_shoulder_yaw_backcap.stl`, `**/${s}_shoulder_yaw_horn_clamp.stl`, `**/${s}_elbow_horn_clamp.stl`],
    preview: [`STL/arms/${s}/**`],
    extras: { assembly: [`STL/arms/${s}/links/**`] },
    hardware: [
      { item: 'Standard 40×20 servo, 35 kg·cm (DS3235)', qty: 2, where: 'Shoulder pitch (in the torso), shoulder roll' },
      { item: 'Standard 40×20 servo (DS3218 / DS3235)', qty: 1, where: 'Elbow' },
      { item: 'Micro 23×12 servo, TowerPro MG92B (≥5 kg·cm)', qty: 1, where: 'Shoulder yaw' },
      { item: 'Micro 23×12 servo (MG90S / MG92B)', qty: 3, where: 'Wrist roll, pitch, yaw' },
      { item: '6803-2RS bearing (17×26×5)', qty: 4, where: 'Roll, wrist pitch and yaw idlers, shoulder yaw' },
      { item: '6805-2RS bearing (25×37×7)', qty: 1, where: 'Wrist roll' },
      { item: 'M3 heat-set insert (hole Ø4.0)', qty: 41, where: 'Arm joints' },
      { item: 'M3 heat-set insert, short (M3×4, hole Ø4.0)', qty: 4, where: 'Elbow horn hub' },
      { item: 'M2 heat-set insert (M2×3, hole Ø3.2)', qty: 4, where: 'Shoulder pitch hub' },
      { item: 'M3×6 socket head', qty: 12, where: 'Wrist ears → horn plates, wrist-roll base → plate' },
      { item: 'M3×8 socket head', qty: 12, where: 'Roll ear → plate, shoulder pitch hub, shoulder roll servo ears, elbow disc → hub' },
      { item: 'M3×10 socket head', qty: 12, where: 'Cartridge flanges, shoulder roll servo ears (far end)' },
      { item: 'M3×12 socket head', qty: 1, where: 'Wrist roll flange, into the forearm' },
      { item: 'M3×16 socket head', qty: 2, where: 'Roll link → shoulder yaw horn plate' },
      { item: 'M3×30 socket head', qty: 2, where: 'Shoulder yaw cartridge → upper arm' },
      { item: 'M3×8 countersunk', qty: 3, where: 'Shoulder roll idler pin flange' },
      { item: 'M3×10 countersunk', qty: 4, where: 'Elbow retaining ring' },
      { item: 'M2×6 countersunk', qty: 4, where: 'Shoulder pitch horn clamp' },
      { item: 'M2×12 socket or pan head', qty: 2, where: 'Shoulder yaw horn plate A → horn cup B' },
      { item: 'M2×4 self-tapping', qty: 4, where: 'Horn into the wrist pitch plate' },
      { item: 'M2×5 self-tapping', qty: 6, where: 'Micro servo ears: shoulder yaw, wrist pitch, wrist roll' },
      { item: 'M2×6 self-tapping', qty: 24, where: 'Horn arms into horn pockets (about 24 per arm)' },
      { item: 'M2×8 self-tapping', qty: 2, where: 'Micro servo ears: wrist yaw' },
      { item: 'M2×12 self-tapping', qty: 2, where: 'Wrist pitch and wrist yaw flanges' }
    ]
  };
}

function piBundle(kind) {
  const stereo = kind === 'stereo';
  const n = stereo ? 2 : 1;
  return {
    title: stereo ? 'Camera: 2 × Raspberry Pi Camera Module 3 (stereo)' : 'Camera: Raspberry Pi Camera Module 3',
    order: 51,
    files: [`STL/head/cameras/pi_${kind}/frame_mm.stl`, `STL/head/cameras/pi_${kind}/fit_test_pi_camera.stl`],
    picture: { dir: [1, 0.2, 0.3] },
    preview: [`STL/head/cameras/pi_${kind}/frame_mm.stl`],
    figures: [{ src: 'Assets/head_camera_eyes_cut.png', caption: 'Cut through each camera eye' }],
    hardware: [
      { item: 'Raspberry Pi Camera Module 3', qty: n, where: 'Head' },
      { item: 'Camera ribbon cable (long enough to reach the torso)', qty: n, where: 'Camera → torso, down the neck' },
      ...(stereo ? [{ item: 'Raspberry Pi 5 (two camera ports)', qty: 1, where: 'Runs both cameras' }] : []),
      { item: 'M2×6 self-tapping', qty: 4 * n, where: 'Camera boards, from the front into the posts' }
    ],
    print: `
- This camera has its own head frame, \`cameras/pi_${kind}/frame_mm.stl\`: the stock frame with the D455 opening closed by a 3 mm face and ${stereo ? 'two eyes' : 'one eye'} for the camera board${stereo ? 's' : ''}. Print it the same way as the stock frame.
- Print \`fit_test_pi_camera.stl\` first, face down: one eye and its socket on a small plate. The board should slide in, and the screws should line up with the posts.`,
    assemble: `
1. Plug the ribbon into the camera before it goes in, and feed the ribbon ahead of the board: down through the slot in the floor of the socket, then through the cradle floor into the space under the cradle.${stereo ? '' : ' The single frame has an extra slot under the centre for it.'}
2. Slide the board in through its eye, connector at the bottom (the eye is 25 × 24 mm plus 0.25 mm). The lens housing comes up to about 1 mm inside the face on a Camera Module 3, about flush on the Wide.
3. Fix it with 4 × M2×6 self-tapping screws from the front, through the board's holes into the posts behind it.${stereo ? '\n4. Repeat for the second eye. The cameras are 80 mm apart, one under each brow; a Raspberry Pi 5 has two camera ports, so one Pi runs both.' : ''}
${stereo ? 5 : 4}. Take the ribbon${stereo ? 's' : ''} through the opening in the front of the neck and down the bore into the torso. Feed the Pi end first: on the Pi 5 cable it is 13 mm wide.`
  };
}
