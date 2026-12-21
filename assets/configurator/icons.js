/* Line-drawn hardware icons for the build guide's shopping list, in the site's plotter style.
   kindOf(item) guesses what an item is from its name; a hardware entry in options.js can
   also set `icon` to one of the kinds below. Every icon is a 96 × 64 SVG. */

const INK = '#1e1c17', ACC = '#b5391a', PAPER = '#f6f0dc', TINT = '#e9b39d', BLUE = '#2f4f9f', SKY = '#c9d3ec';
const f = (n) => +n.toFixed(1);
const svg = (body, label) =>
  `<svg class="g-ico" viewBox="0 0 96 64" width="96" height="64" role="img" aria-label="${label}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const GROUPS = [
  ['filament', 'Filament'],
  ['motion', 'Motors and actuators'],
  ['electronics', 'Cameras and electronics'],
  ['frame', 'Frame'],
  ['bearing', 'Bearings'],
  ['insert', 'Heat-set inserts'],
  ['screw', 'Screws and bolts'],
  ['other', 'Other']
];

export function kindOf(item) {
  const s = item.toLowerCase();
  if (/actuator|brushless|outrunner/.test(s)) return 'actuator';
  if (/servo/.test(s)) return /micro/.test(s) ? 'servo_micro' : 'servo';
  if (/bearing/.test(s)) return 'bearing';
  if (/heat-set|insert/.test(s)) return 'insert';
  if (/extrusion|2020/.test(s)) return 'extrusion';
  if (/realsense/.test(s)) return 'depthcam';
  if (/raspberry pi 5/.test(s)) return 'board';
  if (/cable|ribbon/.test(s)) return /ribbon/.test(s) ? 'ribbon' : 'cable';
  if (/camera|evk4|prophesee/.test(s)) return /pi camera/.test(s) ? 'picam' : 'eventcam';
  if (/wire|jst/.test(s)) return 'cable';
  if (/esc\b|esc1|driver|encoder|as5600/.test(s)) return 'board';
  if (/standoff/.test(s)) return 'insert';
  if (/\bm\d+(\.\d+)?×\d+|screw|bolt|socket head|countersunk|1\/4-20/.test(s)) return 'screw';
  return 'other';
}

export function groupOf(kind) {
  return { actuator: 'motion', servo: 'motion', servo_micro: 'motion', depthcam: 'electronics', picam: 'electronics',
    eventcam: 'electronics', board: 'electronics', cable: 'electronics', ribbon: 'electronics', extrusion: 'frame',
    bearing: 'bearing', insert: 'insert', screw: 'screw' }[kind] || 'other';
}

export function icon(item, kind = kindOf(item), colour) {
  const draw = DRAW[kind] || DRAW.other;
  return svg(draw(item, colour), kind.replace('_', ' '));
}

const DRAW = {
  /* screw drawn side-on, roughly to scale: head on the left, shank to the right */
  screw(item) {
    const m = item.match(/M(\d+(?:\.\d+)?)×(\d+)/i);
    const imp = /1\/4-20/.test(item);
    const d = imp ? 6.35 : m ? +m[1] : 3;
    const len = imp ? 12.7 : m ? +m[2] : 10;
    const k = Math.min(4.6, 64 / (len + d * 1.6)); // as big as fits; short screws are drawn larger
    const sh = d * k * 1.15, L = len * k, cy = 32;
    const countersunk = /countersunk/i.test(item);
    const selfTap = /self-tapping/i.test(item);
    const pan = /pan/i.test(item);
    const hw = d * 1.8 * k * 1.15, hl = (countersunk ? d * 0.6 : d) * k;
    const x0 = 48 - (L + hl) / 2, xs = x0 + hl, xe = xs + L;
    let head;
    if (countersunk) head = `<path d="M${f(x0)} ${f(cy - hw / 2)}L${f(xs)} ${f(cy - sh / 2)}V${f(cy + sh / 2)}L${f(x0)} ${f(cy + hw / 2)}Z" fill="${PAPER}"/><path d="M${f(x0)} ${f(cy - hw / 4)}V${f(cy + hw / 4)}" stroke="${ACC}"/>`;
    else if (pan) head = `<path d="M${f(xs)} ${f(cy - hw / 2)}H${f(x0 + hl * 0.4)}Q${f(x0)} ${f(cy - hw / 2)} ${f(x0)} ${cy}Q${f(x0)} ${f(cy + hw / 2)} ${f(x0 + hl * 0.4)} ${f(cy + hw / 2)}H${f(xs)}Z" fill="${PAPER}"/>`;
    else head = `<rect x="${f(x0)}" y="${f(cy - hw / 2)}" width="${f(hl)}" height="${f(hw)}" rx="${f(hl * 0.18)}" fill="${PAPER}"/><path d="M${f(x0 + hl * 0.25)} ${f(cy - hw / 4)}H${f(x0 + hl * 0.75)}M${f(x0 + hl * 0.25)} ${f(cy + hw / 4)}H${f(x0 + hl * 0.75)}" stroke="${ACC}"/>`;
    const tip = selfTap ? `L${f(xe + sh * 0.9)} ${cy}L${f(xe)} ${f(cy + sh / 2)}` : `V${f(cy + sh / 2)}`;
    let threads = '';
    const pitch = Math.max(2.2, sh * 0.55);
    for (let x = xs + pitch * 0.8; x < xe - pitch * 0.3; x += pitch) threads += `M${f(x)} ${f(cy - sh / 2)}L${f(x + pitch * 0.45)} ${f(cy + sh / 2)}`;
    const dim = `<path d="M${f(xs)} 52V56M${f(xe)} 52V56M${f(xs)} 54H${f(xe)}" stroke="${BLUE}" stroke-width="0.8"/>`;
    return `<path d="M${f(xs)} ${f(cy - sh / 2)}H${f(xe)}${tip}H${f(xs)}Z" fill="${PAPER}"/><path d="${threads}" stroke-width="0.7" opacity="0.7"/>${head}${dim}`;
  },
  /* filament spool, wound in the given colour */
  spool(item, colour = '#ece6d6') {
    let wraps = '';
    for (let r = 9; r <= 21; r += 3) wraps += `<circle cx="48" cy="32" r="${r}" stroke="${INK}" stroke-width="0.35" opacity="0.35"/>`;
    return `<circle cx="48" cy="32" r="27" fill="${PAPER}"/><circle cx="48" cy="32" r="23" fill="${colour}"/>${wraps}` +
      `<circle cx="48" cy="32" r="8" fill="${PAPER}"/><circle cx="48" cy="32" r="3" fill="none"/>` +
      `<path d="M71 32C80 32 84 40 90 46" stroke="${colour}" stroke-width="2.2"/><path d="M71 32C80 32 84 40 90 46" stroke="${INK}" stroke-width="0.5"/>`;
  },
  insert() {
    let knurl = '';
    for (let x = 34; x < 62; x += 4) knurl += `M${x} 20L${x + 4} 30M${x} 34L${x + 4} 44M${x + 4} 20L${x} 30M${x + 4} 34L${x} 44`;
    return `<rect x="32" y="18" width="32" height="28" rx="2" fill="${TINT}"/><path d="${knurl}" stroke="${ACC}" stroke-width="0.8"/><path d="M32 32H64" stroke-width="0.8"/><path d="M28 32H68" stroke="${BLUE}" stroke-width="0.6" stroke-dasharray="4 2 1 2"/>`;
  },
  bearing(item) {
    const m = item.match(/(\d+)×(\d+)×(\d+)/);
    const id = m ? +m[1] : 17, od = m ? +m[2] : 26;
    const R = 25, r = R * id / od, rb = (R + r) / 2, bs = (R - r) * 0.28;
    let balls = '';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      balls += `<circle cx="${f(48 + rb * Math.cos(a))}" cy="${f(32 + rb * Math.sin(a))}" r="${f(bs)}" fill="${PAPER}"/>`;
    }
    return `<circle cx="48" cy="32" r="${R}" fill="${TINT}"/><circle cx="48" cy="32" r="${f(rb + bs + 1)}" fill="${PAPER}"/><circle cx="48" cy="32" r="${f(rb - bs - 1)}" fill="${TINT}"/><circle cx="48" cy="32" r="${f(r)}" fill="${PAPER}"/>${balls}<path d="M48 4V60M20 32H76" stroke="${BLUE}" stroke-width="0.6" stroke-dasharray="4 2 1 2"/>`;
  },
  servo: (item) => servo(1),
  servo_micro: (item) => servo(0.62),
  actuator() {
    // cycloidal disc: an epitrochoid with 10 lobes, inside the housing ring
    let d = '';
    for (let i = 0; i <= 360; i += 2) {
      const t = i * Math.PI / 180, N = 10, e = 1.6, R = 15;
      const x = R * Math.cos(t) - e * Math.cos(N * t), y = R * Math.sin(t) - e * Math.sin(N * t);
      d += (i ? 'L' : 'M') + f(48 + x) + ' ' + f(32 + y);
    }
    let pins = '';
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; pins += `<circle cx="${f(48 + 21 * Math.cos(a))}" cy="${f(32 + 21 * Math.sin(a))}" r="2" fill="${PAPER}"/>`; }
    return `<circle cx="48" cy="32" r="26" fill="${TINT}"/><circle cx="48" cy="32" r="23.5" fill="${PAPER}"/>${pins}<path d="${d}Z" fill="${TINT}" stroke="${ACC}"/><circle cx="48" cy="32" r="4" fill="${PAPER}"/>`;
  },
  extrusion() {
    // 2020 profile cross-section with four T-slots
    const s = 22, c = 48, cy = 32, h = s, sl = 6, dp = 7;
    const side = (rot) => `<g transform="rotate(${rot} ${c} ${cy})"><path d="M${c - sl / 2} ${cy - h}V${cy - h + 2.5}H${c - sl}V${cy - h + dp}H${c + sl}V${cy - h + 2.5}H${c + sl / 2}V${cy - h}" fill="${PAPER}" stroke="${INK}"/></g>`;
    return `<rect x="${c - h}" y="${cy - h}" width="${2 * h}" height="${2 * h}" rx="2" fill="${TINT}"/>${side(0)}${side(90)}${side(180)}${side(270)}<circle cx="${c}" cy="${cy}" r="4" fill="${PAPER}"/><path d="M${c - h - 4} ${cy + h + 4}H${c + h + 4}" stroke="${BLUE}" stroke-width="0.6"/>`.replace(/(\d+\.\d{2,})/g, (n) => f(+n));
  },
  depthcam() {
    return `<rect x="8" y="22" width="80" height="20" rx="9" fill="#4a4639"/><circle cx="20" cy="32" r="5" fill="${SKY}" stroke="${BLUE}"/><circle cx="76" cy="32" r="5" fill="${SKY}" stroke="${BLUE}"/><circle cx="40" cy="32" r="3.4" fill="${SKY}" stroke="${BLUE}"/><circle cx="56" cy="32" r="2.4" fill="${ACC}" stroke="none"/>`;
  },
  picam() {
    return `<rect x="30" y="14" width="36" height="36" rx="2" fill="#3e7a52"/><circle cx="34" cy="18" r="1.8" fill="${PAPER}"/><circle cx="62" cy="18" r="1.8" fill="${PAPER}"/><circle cx="34" cy="36" r="1.8" fill="${PAPER}"/><circle cx="62" cy="36" r="1.8" fill="${PAPER}"/><rect x="40" y="18" width="16" height="16" fill="#1e1c17"/><circle cx="48" cy="26" r="5" fill="${SKY}" stroke="${BLUE}"/><rect x="36" y="44" width="24" height="5" fill="${PAPER}"/>`;
  },
  eventcam() {
    return `<rect x="26" y="16" width="32" height="32" rx="2" fill="#4a4639"/><rect x="58" y="20" width="18" height="24" fill="#6a6557"/><circle cx="42" cy="32" r="10" fill="${SKY}" stroke="${BLUE}"/><circle cx="42" cy="32" r="5" fill="${BLUE}" stroke="none"/><path d="M14 32H26" stroke="${ACC}" stroke-dasharray="2 2"/>`;
  },
  board() {
    let pins = '';
    for (let i = 0; i < 20; i++) pins += `<rect x="${20 + i * 2.8}" y="13" width="1.6" height="1.6" fill="${INK}" stroke="none"/>`;
    return `<rect x="16" y="10" width="64" height="44" rx="3" fill="#3e7a52"/>${pins}<circle cx="20" cy="14" r="1.8" fill="${PAPER}" stroke="none"/><circle cx="76" cy="50" r="1.8" fill="${PAPER}" stroke="none"/><rect x="34" y="26" width="16" height="16" fill="#cfcfc8"/><rect x="64" y="22" width="16" height="12" fill="#cfcfc8"/><rect x="64" y="38" width="16" height="10" fill="#cfcfc8"/>`;
  },
  cable() {
    return `<path d="M14 44C30 44 30 20 48 20S66 44 82 44" stroke="${INK}" stroke-width="2.4"/><rect x="6" y="40" width="10" height="8" rx="2" fill="#cfcfc8"/><rect x="80" y="40" width="10" height="8" rx="2" fill="#cfcfc8"/>`;
  },
  ribbon() {
    return `<path d="M14 46C30 46 32 18 48 18S66 46 82 46" stroke="#e7e1cf" stroke-width="7"/><path d="M14 46C30 46 32 18 48 18S66 46 82 46" stroke="${ACC}" stroke-width="0.8" transform="translate(0 -3)"/><rect x="6" y="41" width="10" height="10" fill="${PAPER}"/><rect x="80" y="41" width="10" height="10" fill="${PAPER}"/>`;
  },
  other() {
    return `<path d="M30 24L48 14L66 24V42L48 52L30 42Z" fill="${PAPER}"/><path d="M30 24L48 34L66 24M48 34V52" />`;
  }
};

function servo(s) {
  const w = 60 * s, h = 30 * s, ew = 76 * s, eh = 5 * s, x = 48 - w / 2, y = 34 - h / 2;
  const sx = x + w * 0.27;
  return `<rect x="${f(48 - ew / 2)}" y="${f(y + h * 0.28)}" width="${f(ew)}" height="${f(eh)}" fill="${TINT}"/>` +
    `<circle cx="${f(48 - ew / 2 + 3.5 * s)}" cy="${f(y + h * 0.28 + eh / 2)}" r="${f(1.3 * s + 0.4)}" fill="${PAPER}"/>` +
    `<circle cx="${f(48 + ew / 2 - 3.5 * s)}" cy="${f(y + h * 0.28 + eh / 2)}" r="${f(1.3 * s + 0.4)}" fill="${PAPER}"/>` +
    `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="2" fill="#2a2824"/>` +
    `<rect x="${f(sx - 6 * s)}" y="${f(y - 5 * s)}" width="${f(12 * s)}" height="${f(5 * s)}" fill="#2a2824"/>` +
    `<circle cx="${f(sx)}" cy="${f(y - 6.5 * s)}" r="${f(3.4 * s)}" fill="${PAPER}" stroke="${ACC}"/>` +
    `<path d="M${f(x + w)} ${f(y + h * 0.8)}C${f(x + w + 8)} ${f(y + h * 0.8)} ${f(x + w + 6)} ${f(y + h + 10)} ${f(x + w + 14)} ${f(y + h + 10)}" stroke="${ACC}" stroke-width="1.6"/>`;
}
