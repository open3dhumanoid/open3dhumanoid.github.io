/* Actuator animations: which parts arrive in which step, for render.html.
   Keys and groups are from assembly.py. Frames run 0..47; each step is 12 frames
   (parts move for the first ~9, then hold). The step texts are also used on the
   guide page (render.py writes them into actuator-data.js). */

export const STYLES = {
  housing: { fill: 0xd27a2c, edge: 0x6a3510 },
  output:  { fill: 0x4e9a57, edge: 0x1f4a26 },
  disc:    { fill: 0xe2c25a, edge: 0x6e5a17 },
  shaft:   { fill: 0xb9bcc0, edge: 0x45484d },
  cage:    { fill: 0x7d8ea8, edge: 0x2c3a52 },
  bearing: { fill: 0x9aa0a6, edge: 0x34383d },
  brass:   { fill: 0xc9a54a, edge: 0x6b5417 },
  motor:   { fill: 0x3c3a36, edge: 0x111111 },
  magnet:  { fill: 0xb5391a, edge: 0x5a1a0a },
  pcb:     { fill: 0x2f4f9f, edge: 0x13254f },
  screw:   { fill: 0x5d6168, edge: 0x1e2024 }
};

const S = (i, text, add, extra = {}) => ({ f0: i * 12, f1: i * 12 + 11, text, add, ...extra });
const GEARBOX_FRONT = ['output_front', 'mr106', 'b6809_front', 'housing_front', 'housing_middle'];
const GEARBOX_INSIDE = ['standoff', 'input_shaft', 'disc_b', 'b6701_b', 'spacers', 'disc_a', 'b6701_a'];
const GEARBOX = [...GEARBOX_FRONT, ...GEARBOX_INSIDE, 'output_rear', 'b6809_rear', 'housing_rear', 'clamp_screws', 'output_screws'];

const deg = Math.PI / 180;

export const ANIMS = {
  /* how it works: cut just behind the output flange, looking down the axis.
     Input turns 5 times; each disc orbits with it and rolls backwards round the ring
     of pins at 1/15 speed, carrying the output pins with it (120° in total). */
  how: {
    title: 'How it works',
    bench: false,
    frames: 48,
    start: ['housing_middle', 'housing_rear', 'output_front', 'output_rear', 'spacers', 'disc_a', 'disc_b', 'b6701_a', 'b6701_b', 'input_shaft'],
    fit: ['housing_middle'],
    clip: { normal: [0, -1, 0], constant: -11.6 },   // keep z < -11.6 (world y is the actuator axis here)
    dir: [0.32, 1, 0.55],
    zoom: 0.92,
    steps: [],
    motion(n, P) {
      const th = (n / 48) * 5 * 2 * Math.PI;   // input
      const psi = -th / 15;                      // discs and output
      const e = 1.25;
      P.input_shaft.pivot.rotation.z = th;
      for (const k of ['output_front', 'output_rear', 'spacer_0', 'spacer_1', 'spacer_2', 'spacer_3', 'spacer_4', 'spacer_5']) P[k].pivot.rotation.z = psi;
      // disc A centre starts at (+e, 0), disc B at (-e, 0); each orbits with the input and turns by psi
      const place = (k, c0x, sign) => {
        const cx = sign * e * Math.cos(th), cy = sign * e * Math.sin(th);
        const rx = Math.cos(psi) * c0x, ry = Math.sin(psi) * c0x;
        P[k].pivot.rotation.z = psi;
        P[k].pivot.position.set(cx - rx, cy - ry, 0);
      };
      place('disc_a', e, 1); place('b6701_a', e, 1);
      place('disc_b', -e, -1); place('b6701_b', -e, -1);
    }
  },

  output: {
    title: 'Output side',
    frames: 48,
    start: ['output_front'],
    fit: [...GEARBOX_FRONT],
    steps: [
      S(0, 'Lay the output shaft front face down. Press the MR106 bearing (6 × 10 × 3) into the small pocket in its middle.', ['mr106']),
      S(1, 'Press a 6809 bearing (45 × 58 × 7) onto the outside of the output shaft front, down to the step.', ['b6809_front']),
      S(2, 'Lower the housing front over it: its inner lip sits on the bearing’s outer ring.', ['housing_front']),
      S(3, 'Fit the housing middle, the ring of pins, on top. Line up its 12 holes with the housing front’s.', ['housing_middle'])
    ]
  },

  cycloid: {
    title: 'Cycloidal stage',
    frames: 48,
    start: GEARBOX_FRONT,
    fit: [...GEARBOX_FRONT, ...GEARBOX_INSIDE],
    steps: [
      S(0, 'Press the brass hex standoff into the hex socket in the input shaft. Push the shaft’s thin end into the MR106.', ['standoff', 'input_shaft']),
      S(1, 'Press a 6701 bearing (12 × 18 × 4) into each cycloidal disc. Lower the first disc over the six output pins and onto the eccentric lobe nearest the output.', ['disc_b', 'b6701_b']),
      S(2, 'Slide a printed spacer onto each of the six pins.', ['spacers']),
      S(3, 'Turn the second disc 180° to the first and lower it onto the other lobe. The lobes mesh with the housing pins; the input shaft should now turn by hand.', ['disc_a', 'b6701_a'], { spin: 180 })
    ]
  },

  close: {
    title: 'Close the gearbox',
    frames: 48,
    start: [...GEARBOX_FRONT, ...GEARBOX_INSIDE],
    fit: GEARBOX,
    steps: [
      S(0, 'Press the second 6809 onto the output shaft rear and lower them onto the pin ends. The bearing drops into the housing’s seat.', ['output_rear', 'b6809_rear']),
      S(1, 'Fit the housing rear; its lip holds the bearing in.', ['housing_rear']),
      S(2, 'Clamp the housing with M3 screws through its eight counterbored holes. Leave the four plain holes for the motor shell.', ['clamp_screws']),
      S(3, 'Turn it over and join the output: six M3 screws through the pins into the output shaft rear. The output should turn smoothly as you turn the input.', ['output_screws'], { from: [0, 0, 60] })
    ]
  },

  motor: {
    title: 'Motor and encoder',
    frames: 48,
    start: GEARBOX,
    fit: [...GEARBOX, 'motor_cage', 'encoder'],
    steps: [
      S(0, 'Bolt the motor shaft adapter onto the rotor of the 5010 motor. Glue the encoder’s diametric magnet to the other end of the motor shaft.', ['motor', 'motor_shaft', 'magnet'], { from: [0, 0, -90] }),
      S(1, 'Screw the motor into the base plate of the motor shell (the cage), through the four counterbored holes.', ['motor_cage'], { from: [0, 0, -90] }),
      S(2, 'Lower motor and cage onto the gearbox so the adapter meets the input shaft. Screw the four posts to the housing through its plain holes.', ['cage_screws']),
      S(3, 'Screw the AS5600 board under the base plate with its chip centred on the magnet, about 1 mm away.', ['encoder'])
    ]
  },

  /* stills */
  hero: { title: 'Assembled', frames: 1, bench: false, start: [...GEARBOX, 'motor', 'motor_shaft', 'magnet', 'motor_cage', 'cage_screws', 'encoder'], steps: [], dir: [1, 0.55, 1.3], zoom: 0.9 },
  section: {
    title: 'Cut through the axis', frames: 1, bench: false,
    start: [...GEARBOX, 'motor', 'motor_shaft', 'magnet', 'motor_cage', 'cage_screws', 'encoder'],
    steps: [], clip: { normal: [0, 0, -1], constant: 0 }, dir: [0.25, 0.3, 1], zoom: 0.85
  },
  exploded: {
    title: 'Exploded', frames: 1, bench: false,
    start: [...GEARBOX, 'motor', 'motor_shaft', 'magnet', 'motor_cage', 'cage_screws', 'encoder'],
    steps: [], benchRot: [0, Math.PI / 2, 0], fitMoved: true, dir: [0.18, 0.5, 1], zoom: 0.86,
    motion(n, P, expand) {
      // spread the parts along the axis, output end up
      const lift = {
        output_screws: 150, housing_front: 118, b6809_front: 104, output_front: 82, mr106: 62,
        disc_b: 40, b6701_b: 40, spacers: 30, disc_a: 18, b6701_a: 18, input_shaft: 50, standoff: 44,
        housing_middle: 0, b6809_rear: -16, output_rear: -30, housing_rear: -46, clamp_screws: -64,
        motor_shaft: -70, motor: -88, magnet: -100, motor_cage: -118, cage_screws: -132, encoder: -150
      };
      for (const [ref, dz] of Object.entries(lift)) for (const k of expand([ref])) P[k].pivot.position.z = dz;
      // the input shaft and its standoff sit off the axis so the discs can be seen
      for (const k of expand(['input_shaft', 'standoff'])) P[k].pivot.position.x = 58;
    }
  }
};
