/* Backpack animations: which parts arrive in which step, for render.html.
   Keys and groups are from assembly.py; positions are in the torso frame (x forward, y robot's left, z up, mm).
   Camera directions are [x, z, -y]. Frames run 0..47. The step texts are also used on the guide page
   (render.py writes them into battery-data.js). */

export const STYLES = {
  robot:    { fill: 0xe9e3d2, edge: 0x6d6752 },
  robot2:   { fill: 0xd5cfbd, edge: 0x6d6752 },
  rail:     { fill: 0x54606e, edge: 0x1d242c },
  body:     { fill: 0xd27a2c, edge: 0x6a3510 },
  cover:    { fill: 0xe09a55, edge: 0x6a3510 },
  clip:     { fill: 0xe2c25a, edge: 0x6e5a17 },
  screw:    { fill: 0x5d6168, edge: 0x1e2024 },
  brass:    { fill: 0xc9a54a, edge: 0x6b5417 },
  foam:     { fill: 0x8d8a83, edge: 0x4d4b46 },
  batteryL: { fill: 0x2f4f9f, edge: 0x13254f },
  batteryR: { fill: 0x3a5fb8, edge: 0x13254f },
  label:    { fill: 0xf3ebcf, edge: 0x8a7d5c },
  red:      { fill: 0xb5391a, edge: 0x5a1a0a },
  black:    { fill: 0x34322d, edge: 0x111111 },
  white:    { fill: 0xf7f4ea, edge: 0x8a8573 },
  strap:    { fill: 0x3c3a36, edge: 0x111111 },
  fuse:     { fill: 0xb5391a, edge: 0x5a1a0a },
  pcb:      { fill: 0x26272b, edge: 0x0c0c0d },
  pcb2:     { fill: 0x2f4f9f, edge: 0x13254f },
  bms:      { fill: 0x4e9a57, edge: 0x1f4a26 },
  metal:    { fill: 0xb9bcc0, edge: 0x45484d },
  xt90:     { fill: 0xe2b93b, edge: 0x6e5a17 },
  segment:  { fill: 0x4fbf5f, edge: 0x1f4a26 }
};

const steps = (n, list) => { const w = 48 / n; return list.map((s, i) => ({ f0: Math.round(i * w), f1: Math.round((i + 1) * w) - 1, ...s })); };
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const ramp = (n, a, b) => ease((n - a) / (b - a));

const BODY = ['pack_body', 'inserts', 'inserts_handle', 'clips', 'clip_screws_L', 'clip_screws_R', 'pack_handle', 'handle_screws', 'switch'];
const INSIDE = ['foam', 'batteries', 'straps', 'fuses', 'controller', 'pack_lead'];
const COVER = ['pack_cover', 'diffusers', 'led_sticks', 'bms', 'bms_clips', 'bms_screws'];
const PACK = [...BODY, 'pack_lead', 'pack_cover', 'cover_screws', 'led_sticks', 'bms'];
const ROBOT = ['torso', 'rails', 'rail_bolts'];
const REAR_LEFT = [-1, 0.45, -0.72];
const CABLES = Array.from({ length: 9 }, (_, i) => 'cable_' + i);

/* move the whole pack; `cable` 0..8 picks how far the robot's cable has swung over to it */
function pose(M, { dx = 0, dz = 0, clip = 0, cable = 0, lit = 0 }) {
  M.move([...PACK, 'segments'], [dx, 0, dz]);
  M.bend(clip);
  CABLES.forEach((c, i) => M.show([c], i === Math.round(cable)));
  for (let i = 0; i < 8; i++) M.tint('seg_' + i, i < lit ? 0x4fbf5f : 0x3a3a36);
}

export const ANIMS = {
  rails: {
    title: 'Rails on the torso', frames: 48,
    start: ['torso'], fit: ['torso', 'rails'], dir: REAR_LEFT, zoom: 0.93,
    steps: steps(3, [
      { text: 'Take out the four M5 bolts that hold the back panel to the frame. Hold a rail over each pair of holes, hooks pointing up and towards you. L goes on the robot’s left.', add: ['rails'], from: [-95, 0, 0] },
      { text: 'Fit four M5×30 bolts through the rails and the panel into the same T-nuts. Do one at a time so the panel stays put.', add: ['rail_bolts'], from: [-80, 0, 0] },
      { text: 'Feed the power cable out of the 16 mm hole between the rails and zip-tie it to the two slots above it.', add: ['cable_0'], from: [0, 0, 0], grow: true }
    ])
  },

  body: {
    title: 'Pack body', frames: 48,
    start: ['pack_body'], fit: ['pack_body', 'pack_handle', 'clips'], dir: [-1, 0.5, -0.8], zoom: 0.96,
    steps: steps(4, [
      { text: 'Press in the M3 inserts with a soldering iron: three in each side for the clips, four in the back rim for the cover, four in the feet of the handle.', add: ['inserts'], each: { inserts_side: [0, 0, 0], inserts_rim: [-55, 0, 0] }, spread: 'inserts_side' },
      { text: 'Fit a clip to each side with three M3×8 countersunk screws. The barb points inwards and the tab points up and out.', add: ['clips', 'clip_screws_L', 'clip_screws_R'], sides: 62 },
      { text: 'Hold the handle on top and fit four M3×8 countersunk screws up into it from inside the body.', add: ['pack_handle', 'inserts_handle', 'handle_screws'], each: { pack_handle: [0, 0, 60], inserts_handle: [0, 0, 60], handle_screws: [-75, 0, -30] } },
      { text: 'Fit the BMS power button in the 16 mm hole low on the robot’s right side.', add: ['switch'], from: [0, -60, 0] }
    ]),
    // the button is on the far side, so the body turns round for it
    motion(n, M) { M.turn(-1.35 * ramp(n, 34, 39)); }
  },

  cells: {
    title: 'Batteries and wiring bay', frames: 48,
    start: BODY, fit: ['pack_body', 'pack_handle'], dir: [-1, 0.42, -0.5], zoom: 0.95,
    steps: steps(4, [
      { text: 'Stick 3–5 mm foam to the inside of the front wall, so the batteries can’t rattle or meet a screw.', add: ['foam'], from: [-100, 0, 0] },
      { text: 'Slide both batteries in with their leads pointing down through the openings in the shelf. Pack any gap at the sides with foam.', add: ['batteries'], from: [-125, 0, 0] },
      { text: 'Run a 25 mm velcro strap round both batteries at each height. It goes through the slots and lies in the recess on the front face.', add: ['straps'], from: [-60, 0, 0] },
      { text: 'The bay under the shelf takes the two fuses, the output lead, the ESP32 and its 5 V converter. Leave the fuses out of their holders until the wiring is checked.', add: ['fuses', 'controller', 'pack_lead'], each: { fuses: [-70, 0, 0], controller: [-100, 0, 0], pack_lead: [0, 0, -45] } }
    ])
  },

  cover: {
    title: 'Cover, LED bars and BMS', frames: 48,
    start: ['pack_cover'], fit: ['pack_cover', 'bms'], dir: [1, 0.5, -0.62], zoom: 0.94,
    steps: steps(4, [
      { text: 'Lay the white diffusers in the frames behind the two rows of windows.', add: ['diffusers'], from: [75, 0, 0] },
      { text: 'Press an LED stick on top of each, LEDs towards the windows and the first LED at the bottom. Fix it with a dab of hot glue.', add: ['led_sticks'], from: [80, 0, 0] },
      { text: 'Sit the BMS on the ribs with its metal side towards the vents.', add: ['bms'], from: [95, 0, 0] },
      { text: 'Hold its edges down with the four small clips and M3×8 screws. They’re slotted, so slide them in to suit your board.', add: ['bms_clips', 'bms_screws'], each: { bms_clips: [55, 0, 0], bms_screws: [95, 0, 0] } }
    ])
  },

  shut: {
    title: 'Close the pack', frames: 48,
    start: [...BODY, ...INSIDE], fit: ['pack_body', 'pack_cover', 'pack_handle'], dir: [-1, 0.3, -1.15], zoom: 1.0,
    steps: steps(3, [
      { text: 'Do the wiring first (§ 10). Tilt the cover and hook its top edge under the top wall of the body.', add: [...COVER, 'segments'], from: [0, 0, 0] },
      { text: 'Fold the balance leads and cables into the bay, then swing the cover shut. Nothing should be pinched between the BMS and the batteries.', add: [], from: [0, 0, 0] },
      { text: 'Fit four M3×8 screws, two near the bottom corners and two higher up.', add: ['cover_screws'], from: [-70, 0, 0] }
    ]),
    motion(n, M) {
      const back = 1 - ramp(n, 0, 11), tilt = 1 - ramp(n, 16, 28);
      M.hinge([...COVER, 'segments'], [-147, 0, 291], 0.62 * tilt, [-40 * back, 0, 10 * back]);
      for (let i = 0; i < 8; i++) M.tint('seg_' + i, 0x3a3a36);
    }
  },

  dock: {
    title: 'Clip it on', frames: 48,
    start: [...ROBOT, 'head', ...PACK, 'segments', ...CABLES], fit: ['torso', 'head', 'pack_body', 'pack_handle'], dir: [-1, 0.3, -0.95], zoom: 0.92,
    steps: steps(4, [
      { text: 'Hold the pack flat against the rails, about 10 mm higher than where it will sit, so the hooks go into the four windows.', add: [] },
      { text: 'Let it drop. The clips ride over the ridges on the rails and snap in underneath. Listen for two clicks and tug the handle.', add: [] },
      { text: 'Plug the robot’s power cable into the lead under the pack.', add: [] },
      { text: 'Press the power button. The bars show a moving blue dot while they connect, then the charge.', add: [] }
    ]),
    motion(n, M) {
      const dx = -120 * (1 - ramp(n, 0, 10)), dz = 10 * (1 - ramp(n, 13, 21));
      // the barbs are pushed out while they pass the ridge, between 7 and 1 mm from home
      const clip = dz < 6.8 && dz > 0.3 ? Math.min(1, (6.8 - dz) / 2.6) : 0;
      pose(M, { dx, dz, clip, cable: 8 * ramp(n, 25, 34), lit: Math.round(6 * ramp(n, 37, 43)) });
    }
  },

  latch: {
    title: 'How the clip locks', frames: 48,
    start: ['pack_rail_L', 'pack_clip_L', 'clip_screws_L', 'pack_body'], fit: ['pack_clip_L'], dir: [0.62, 0.2, -0.55], zoom: 1.35, steps: [],
    motion(n, M) {
      // drop, hold, pull the tab, lift, reset
      const dz = n < 26 ? 10 * (1 - ramp(n, 3, 15)) : 10 * ramp(n, 34, 44);
      const push = dz < 6.8 && dz > 0.3 ? Math.min(1, (6.8 - dz) / 2.6) : 0;
      M.move(['pack_clip_L', 'clip_screws_L', 'pack_body'], [0, 0, dz]);
      M.bend(n < 26 ? push : ramp(n, 27, 32) * (1 - ramp(n, 44, 47)));
    }
  },

  undock: {
    title: 'Take it off', frames: 48,
    start: [...ROBOT, 'head', ...PACK, 'segments', ...CABLES], fit: ['torso', 'head', 'pack_body', 'pack_handle'], dir: [-1, 0.3, -0.95], zoom: 0.92,
    steps: steps(4, [
      { text: 'Sit or hang the robot, switch the pack off and unplug it.', add: [] },
      { text: 'Pull both clip tabs outwards with your thumbs.', add: [] },
      { text: 'Holding them out, lift the pack 10 mm.', add: [] },
      { text: 'Pull it straight back off the hooks. The same cable now takes the mains supply.', add: [] }
    ]),
    motion(n, M) {
      const clip = ramp(n, 13, 20) * (1 - ramp(n, 32, 35));
      pose(M, { dx: -120 * ramp(n, 37, 47), dz: 10 * ramp(n, 25, 32), clip, cable: 8 * (1 - ramp(n, 4, 11)), lit: n < 3 ? 6 : 0 });
    }
  },

  /* stills */
  hero: { title: 'The backpack', frames: 1, start: [...PACK, 'segments'], steps: [], dir: [-1, 0.4, -0.8], zoom: 0.92, motion(n, M) { for (let i = 0; i < 8; i++) M.tint('seg_' + i, i < 6 ? 0x4fbf5f : 0x3a3a36); } },
  robot: { title: 'On the robot', frames: 1, start: [...ROBOT, 'head', ...PACK, 'segments', 'cable_8'], steps: [], dir: [-1, 0.32, -0.9], zoom: 0.95, motion(n, M) { for (let i = 0; i < 8; i++) M.tint('seg_' + i, i < 6 ? 0x4fbf5f : 0x3a3a36); } },
  mains: { title: 'On mains', frames: 1, start: [...ROBOT, 'head', 'cable_0'], steps: [], dir: [-1, 0.32, -0.9], zoom: 0.95 },
  exploded: {
    title: 'Every part', frames: 1, fitMoved: true, dir: [-0.42, 0.34, -1], zoom: 0.8,
    start: ['rails', ...BODY, ...INSIDE, ...COVER, 'cover_screws'], steps: [],
    motion(n, M) {
      const at = { rails: 95, clips: 0, foam: -95, batteries: -165, straps: -165, fuses: -165, controller: -215, bms: -330, bms_clips: -285, bms_screws: -268, led_sticks: -372, diffusers: -392, pack_cover: -430, cover_screws: -480 };
      for (const [k, dx] of Object.entries(at)) M.move([k], [dx, 0, 0]);
      M.move(['pack_clip_L', 'clip_screws_L'], [0, 45, 0]); M.move(['pack_clip_R', 'clip_screws_R'], [0, -45, 0]);
      M.move(['clip_screws_L'], [0, 70, 0]); M.move(['clip_screws_R'], [0, -70, 0]);
      M.move(['pack_handle'], [0, 0, 45]); M.move(['inserts_handle'], [0, 0, 25]); M.move(['handle_screws'], [0, 0, 0]); M.move(['switch'], [0, -45, 0]); M.move(['pack_lead'], [0, 0, -45]);
    }
  }
};
