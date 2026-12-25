/* The coloured demo STL: the robot in the preview, as one binary STL (mm, z up, zero pose).

   - Every triangle carries its print colour in the STL's two spare bytes (15-bit colour, the VisCAM
     layout: bit 15 on, then 5 bits each of red, green, blue), which MeshLab and similar viewers show.
   - Each part starts with a marker: a triangle whose three corners are the same point, so nothing
     draws it. Its normal is the part's exact colour (red, green, blue from 0 to 1) and its two spare
     bytes are the number of the robot body the part moves with, counting from 1 in BODIES.
     humanoid-gym uses the markers to split the robot at its joints (src/openG1/demo.py there reads
     this format, and has the same BODIES list).
   - The leg actuators aren't in the preview, but the simulator draws them: a marker with no
     triangles after it gives their colour. */

/* Same order as BODIES in humanoid-gym's src/openG1/demo.py. Only ever add to the end. */
export const BODIES = [
  'pelvis', 'waist_yaw_link', 'torso_link', 'head_link',
  ...['left', 'right'].flatMap((s) => [
    'hip_pitch', 'hip_roll', 'hip_yaw', 'knee', 'ankle_pitch', 'ankle_roll',
    'shoulder_pitch', 'shoulder_roll', 'shoulder_yaw', 'elbow', 'wrist_roll', 'wrist_pitch', 'wrist_yaw'
  ].map((j) => `${s}_${j}_link`)),
  'leg_actuators'
];

/* parts: [{ body, colour: '#rrggbb', pos: Float32Array, idx }] (pos and idx may be left out) -> Blob */
export function demoStl(parts, title) {
  const max = parts.reduce((n, p) => n + 1 + (p.idx ? p.idx.length / 3 : 0), 0);
  const buf = new ArrayBuffer(84 + 50 * max);
  const view = new DataView(buf);
  const head = `OpenG1 demo v1 | ${title}`.replace(/[^\x20-\x7e]/g, '').slice(0, 80);
  for (let i = 0; i < 80; i++) view.setUint8(i, i < head.length ? head.charCodeAt(i) : 32);
  let o = 84, n = 0;
  const tri = (normal, corners, attr) => {
    for (const v of normal) { view.setFloat32(o, v, true); o += 4; }
    for (const v of corners) { view.setFloat32(o, v, true); o += 4; }
    view.setUint16(o, attr, true);
    o += 2;
    n++;
  };
  const anchor = [...(parts.find((p) => p.pos)?.pos.subarray(0, 3) || [0, 0, 0])];
  for (const { body, colour, pos, idx } of parts) {
    const number = BODIES.indexOf(body) + 1;
    if (!number) throw new Error(`${body} is not in BODIES (demo-stl.js)`);
    const rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
    const at = pos ? [...pos.subarray(0, 3)] : anchor;
    tri(rgb.map((c) => c / 255), [...at, ...at, ...at], number);
    if (!idx) continue;
    const five = rgb.map((c) => Math.round(c * 31 / 255));
    const attr = 0x8000 | (five[0] << 10) | (five[1] << 5) | five[2];
    for (let t = 0; t < idx.length; t += 3) {
      const c = [0, 1, 2].flatMap((k) => { const i = idx[t + k] * 3; return [pos[i], pos[i + 1], pos[i + 2]]; });
      const u = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], w = [c[6] - c[0], c[7] - c[1], c[8] - c[2]];
      const nrm = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const len = Math.hypot(...nrm);
      if (!len) continue; // no area: nothing to draw, and it could be mistaken for a marker
      tri(nrm.map((v) => v / len), c, attr);
    }
  }
  view.setUint32(80, n, true);
  return new Blob([new Uint8Array(buf, 0, o)], { type: 'model/stl' });
}
