/* ==========================================================================
   Lorem Ipsum — generated plotter art
   Every <path data-art="key"> in index.html gets its "d" attribute from
   buildArt()[key] (dotted keys like "tape.holes" reach into nested objects).
   ========================================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  /* ---------- path helpers ---------- */
  const f = (n) => n.toFixed(1);
  const polyline = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('');
  const circle = (cx, cy, r) =>
    `M${f(cx - r)} ${f(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const segment = (x1, y1, x2, y2) => `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;

  /* Brand mark: 1:2 Lissajous figure, x = sin t, y = sin 2t */
  function logo() {
    const pts = [];
    for (let t = 0; t <= TAU + 1e-4; t += Math.PI / 60) {
      pts.push([20 + 12 * Math.sin(t), 20 + 12 * Math.sin(2 * t)]);
    }
    return polyline(pts);
  }

  /* Hero: protractor ticks every 5°, outside the Vitruvian circle (r = 231) */
  function protractorTicks() {
    let d = '';
    for (let i = 0; i < 72; i++) {
      const a = i * 5 * DEG;
      const len = i % 6 === 0 ? 16 : i % 2 === 0 ? 9 : 5;
      d += segment(
        300 + 231 * Math.cos(a), 300 + 231 * Math.sin(a),
        300 + (231 + len) * Math.cos(a), 300 + (231 + len) * Math.sin(a)
      );
    }
    return d;
  }

  /* Seeded PRNG (mulberry32) so the generated art is the same on every visit */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const closed = (pts) => polyline(pts) + 'Z';
  const ellipse = (cx, cy, rx, ry) =>
    `M${f(cx - rx)} ${f(cy)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;

  /* convex hull (monotone chain) */
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  /* hull of two circles: a tapered printed link */
  function capsule(c1, r1, c2, r2) {
    const pts = [];
    for (let i = 0; i < 96; i++) {
      const a = i * TAU / 96;
      pts.push([c1[0] + r1 * Math.cos(a), c1[1] + r1 * Math.sin(a)]);
      pts.push([c2[0] + r2 * Math.cos(a), c2[1] + r2 * Math.sin(a)]);
    }
    return hull(pts);
  }
  /* keep the side of the line a→b where side(p) >= 0 (Sutherland–Hodgman, one plane) */
  function clipHalf(poly, side) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) {
        const t = sp / (sp - sq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }
  /* move every edge of a convex polygon inwards by g */
  function inset(poly, g) {
    const n = poly.length, lines = [];
    for (let i = 0; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n];
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L; // inward normal for clockwise-on-screen order
      lines.push([p[0] + nx * g, p[1] + ny * g, dx, dy]);
    }
    let poly2 = poly;
    lines.forEach((l) => {
      poly2 = clipHalf(poly2, (p) => (l[2] * (p[1] - l[1]) - l[3] * (p[0] - l[0])));
    });
    return poly2;
  }
  /* corner-cutting smoothing, so struts read as grown rather than drawn */
  function chaikin(poly, n) {
    for (let k = 0; k < n; k++) {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length];
        out.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]]);
        out.push([0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]);
      }
      poly = out;
    }
    return poly;
  }
  const area = (poly) => poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;

  /* Card A.01: bone-style infill. A printed link (hull of two circles) with three
     perimeter walls, like a slicer, and a trabecular Voronoi core whose cells shrink
     near the joint bores and the outer wall, where a bone puts its material. */
  function boneInfill() {
    const C1 = [56, 80], R1 = 46, C2 = [152, 80], R2 = 30;
    const B1 = 13, B2 = 8.5;                      // bore radii
    let walls = '';
    for (let k = 0; k < 3; k++) walls += closed(capsule(C1, R1 - k * 2.2, C2, R2 - k * 2.2));
    const core = capsule(C1, R1 - 6.6, C2, R2 - 6.6);
    const coreHull = core;

    // distance from p to the core's outline
    const edgeDist = (p) => {
      let m = Infinity;
      for (let i = 0; i < coreHull.length; i++) {
        const a = coreHull[i], b = coreHull[(i + 1) % coreHull.length];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
        m = Math.min(m, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
      }
      return m;
    };
    const inside = (p) => coreHull.every((a, i) => {
      const b = coreHull[(i + 1) % coreHull.length];
      return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0;
    });
    const boss1 = B1 + 4, boss2 = B2 + 3.5;
    const spacing = (p) => {
      const dB = Math.min(Math.hypot(p[0] - C1[0], p[1] - C1[1]) - boss1, Math.hypot(p[0] - C2[0], p[1] - C2[1]) - boss2);
      const d = Math.min(dB * 0.9, edgeDist(p) * 1.5);
      return Math.min(17, 3.6 + d * 0.42);
    };

    // variable-density Poisson-disc sites
    const rand = rng(1907);
    const sites = [];
    for (let tries = 0; tries < 6000; tries++) {
      const p = [6 + rand() * 188, 30 + rand() * 100];
      if (!inside(p)) continue;
      if (Math.hypot(p[0] - C1[0], p[1] - C1[1]) < boss1 + 1.5) continue;
      if (Math.hypot(p[0] - C2[0], p[1] - C2[1]) < boss2 + 1.5) continue;
      const r = spacing(p);
      if (sites.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > Math.min(r, spacing(q)))) sites.push(p);
    }
    // phantom sites inside each boss carve a round hole out of the lattice
    const phantoms = [];
    [[C1, boss1], [C2, boss2]].forEach(([c, r]) => {
      phantoms.push(c);
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14;
        phantoms.push([c[0] + r * 0.72 * Math.cos(a), c[1] + r * 0.72 * Math.sin(a)]);
      }
    });
    const all = sites.concat(phantoms);

    let cells = '';
    sites.forEach((s) => {
      let poly = core;
      for (const o of all) {
        if (o === s) continue;
        const mx = (s[0] + o[0]) / 2, my = (s[1] + o[1]) / 2, nx = s[0] - o[0], ny = s[1] - o[1];
        if (Math.hypot(nx, ny) > 40) continue;
        poly = clipHalf(poly, (p) => (p[0] - mx) * nx + (p[1] - my) * ny);
        if (poly.length < 3) return;
      }
      if (area(poly) < 0) poly.reverse();
      const strut = 0.55 + 0.05 * spacing(s);         // thicker struts where cells are big
      poly = inset(poly, strut);
      if (poly.length < 3 || Math.abs(area(poly)) < 3) return;
      cells += closed(chaikin(poly, 2));
    });

    const bores = circle(C1[0], C1[1], B1) + circle(C1[0], C1[1], boss1) +
      circle(C2[0], C2[1], B2) + circle(C2[0], C2[1], boss2);
    // bolt circle on the big boss, like the G1-style actuator faces
    let bolts = '';
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.3;
      bolts += circle(C1[0] + (B1 + 2) * Math.cos(a), C1[1] + (B1 + 2) * Math.sin(a), 0.9);
    }
    return { boneWalls: walls, boneCells: cells, boneBores: bores + bolts };
  }

  /* Card A.02: a chip fanning its traces out to every edge of the board,
     like an open design spreading outwards. 45° routing; outer pins bend first. */
  function fanout() {
    const cx = 100, cy = 80, half = 18, n = 7, p = 4.4, P = 14, stub = 3;
    const s = p * Math.SQRT2 - p; // keeps the diagonals the same pitch as the pins
    const rand = rng(1968);
    let ink = '', blue = '', viasInk = '', viasBlue = '', pins = '';
    // directions: up, right, down, left. (u = along the trace, v = across it)
    const sides = [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]];
    sides.forEach(([ux, uy, vx, vy], si) => {
      const reach = (ux ? 100 : 80) - half - stub - 5;   // pin end → via, along u
      for (let i = 0; i < n; i++) {
        const j = i - (n - 1) / 2, aj = Math.abs(j), sg = Math.sign(j);
        const P0 = [cx + ux * half + vx * j * p, cy + uy * half + vy * j * p];
        const P1 = [P0[0] + ux * stub, P0[1] + uy * stub];
        pins += segment(P0[0], P0[1], P1[0], P1[1]);
        const h = 3 + (3 - aj) * s;
        const d = aj * (P - p);
        const P2 = [P1[0] + ux * h, P1[1] + uy * h];
        const P3 = [P2[0] + ux * d + vx * sg * d, P2[1] + uy * d + vy * sg * d];
        const P4 = [P1[0] + ux * reach + vx * sg * d, P1[1] + uy * reach + vy * sg * d];
        const tr = polyline([P1, P2, P3, P4]);
        const v = circle(P4[0], P4[1], 2.1);
        if ((i + si * 2) % 3 === 1) { blue += tr; viasBlue += v; } else { ink += tr; viasInk += v; }
        if (rand() < 0.35) { // a few extra vias part way, for the hand-plotted feel
          const t = 0.35 + rand() * 0.4;
          const q = [P3[0] + (P4[0] - P3[0]) * t, P3[1] + (P4[1] - P3[1]) * t];
          if ((i + si * 2) % 3 === 1) viasBlue += circle(q[0], q[1], 1.3); else viasInk += circle(q[0], q[1], 1.3);
        }
      }
    });
    // the chip: package, die, pin-1 mark and a hatched die face
    let chip = `M${cx - half} ${cy - half}H${cx + half}V${cy + half}H${cx - half}Z`;
    chip += `M${cx - 9} ${cy - 9}H${cx + 9}V${cy + 9}H${cx - 9}Z` + circle(cx - half + 5, cy - half + 5, 1.6);
    let hatch = '';
    for (let k = -16; k <= 16; k += 3) {
      const a = Math.max(-9, k - 9), b = Math.min(9, k + 9);
      hatch += segment(cx + a, cy + (a - k), cx + b, cy + (b - k));
    }
    return { fanInk: ink + pins, fanBlue: blue, fanVias: viasInk, fanViasBlue: viasBlue, fanChip: chip + hatch };
  }

  /* Card A.03: GitHub. A contribution calendar plotted as hatching (more commits,
     more strokes) under a branch-and-merge graph whose commits sit on the grid. */
  function gitGraph() {
    const cols = 16, rows = 7, pitch = 12, cell = 9;
    const x0 = 100 - (cols * pitch) / 2 + (pitch - cell) / 2, y0 = 80 - (rows * pitch) / 2 + (pitch - cell) / 2;
    const rand = rng(2026);
    let boxes = '', hatch = '';
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const x = x0 + c * pitch, y = y0 + r * pitch;
        boxes += `M${f(x)} ${f(y)}h${cell}v${cell}h${-cell}Z`;
        const busy = 0.25 + 0.6 * Math.sin(c * 0.55 + 1.2) ** 2 - (r === 0 || r === 6 ? 0.25 : 0);
        const level = Math.max(0, Math.min(4, Math.floor((rand() + busy) * 2.6) - 1));
        for (let k = 1; k <= level * 2; k++) {        // diagonal hatching, 2 strokes per level
          const t = (k / (level * 2 + 1)) * 2 * cell;
          const a = [x + Math.max(0, t - cell), y + Math.min(cell, t)];
          const b = [x + Math.min(cell, t), y + Math.max(0, t - cell)];
          hatch += segment(a[0], a[1], b[0], b[1]);
        }
      }
    }
    const X = (c) => x0 + c * pitch + cell / 2, Y = (r) => y0 + r * pitch + cell / 2;
    const fork = (c1, r1, c2, r2) => {   // smooth S-bend between two grid points
      const xm = (X(c1) + X(c2)) / 2;
      return `M${f(X(c1))} ${f(Y(r1))}C${f(xm)} ${f(Y(r1))} ${f(xm)} ${f(Y(r2))} ${f(X(c2))} ${f(Y(r2))}`;
    };
    const main = `M0 ${f(Y(3))}H200`;
    // [fork col, branch row, commit cols, merge col]
    const red = [[1, 1, [3, 4, 6], 8], [10, 1, [12, 13], 14]];
    const blue = [[5, 5, [7, 9, 10], 12]];
    let redPath = '', bluePath = '', redDots = [], blueDots = [], merges = [];
    const branch = ([c0, r, commits, cm], dots) => {
      const first = commits[0], last = commits[commits.length - 1];
      dots.push(...commits.map((c) => [X(c), Y(r)]));
      merges.push([X(cm), Y(3)]);
      return fork(c0, 3, first, r) + `M${f(X(first))} ${f(Y(r))}H${f(X(last))}` + fork(last, r, cm, 3);
    };
    red.forEach((b) => { redPath += branch(b, redDots); });
    blue.forEach((b) => { bluePath += branch(b, blueDots); });
    const mainDots = [0, 2, 4, 6, 9, 11, 15].map((c) => [X(c), Y(3)]);
    const dots = (list, r) => list.map(([x, y]) => circle(x, y, r)).join('');
    return {
      gitBoxes: boxes, gitHatch: hatch, gitMain: main, gitRed: redPath, gitBlue: bluePath,
      gitDots: dots(mainDots, 3.2) + dots(merges, 3.2), gitMerge: dots(merges, 1.4),
      gitDotsRed: dots(redDots, 3.2), gitDotsBlue: dots(blueDots, 3.2)
    };
  }

  /* Card A.04: part by part. An exploded view of a cycloidal actuator, one part
     per tier with numbered balloons, as in a build guide. Oblique top view. */
  function exploded() {
    const cx = 84, k = 0.28;
    const P = (x, y, yc) => [cx + x, yc + y * k];
    // face outline + sides (filled to hide the axis), then details on top
    const cyl = (yc, r, t) =>
      `M${f(cx - r)} ${f(yc)}A${r} ${f(r * k)} 0 0 1 ${f(cx + r)} ${f(yc)}V${f(yc + t)}` +
      `A${r} ${f(r * k)} 0 0 1 ${f(cx - r)} ${f(yc + t)}Z`;
    const top = (yc, r) => ellipse(cx, yc, r, r * k);
    const ringOf = (yc, n, rad, r, a0 = 0) => {
      let d = '';
      for (let i = 0; i < n; i++) {
        const a = a0 + i * TAU / n, c = P(rad * Math.cos(a), rad * Math.sin(a), yc);
        d += ellipse(c[0], c[1], r, r * k);
      }
      return d;
    };
    // cycloidal disc profile, N pins → N−1 lobes
    const cycloid = (yc, scale) => {
      const N = 12, R = 1, Rr = 0.09, E = 0.045, pts = [];
      for (let i = 0; i <= 720; i++) {
        const t = i * TAU / 720;
        const psi = Math.atan2(Math.sin((1 - N) * t), R / (E * N) - Math.cos((1 - N) * t));
        const x = R * Math.cos(t) - Rr * Math.cos(t + psi) - E * Math.cos(N * t);
        const y = -R * Math.sin(t) + Rr * Math.sin(t + psi) + E * Math.sin(N * t);
        pts.push(P(x * scale, y * scale, yc));
      }
      return polyline(pts);
    };
    const parts = [
      { yc: 14, r: 28, t: 5 },     // 1 output flange
      { yc: 46, r: 32, t: 0 },     // 2 cycloid disc
      { yc: 82, r: 40, t: 8 },     // 3 pin ring housing
      { yc: 122, r: 36, t: 14 }    // 4 motor
    ];
    let bodies = '', ink = '', red = '', blue = '';
    // 1 output flange: bolt circle, output pins, bore
    bodies += cyl(14, 28, 5);
    ink += top(14, 28) + top(14, 6) + ringOf(14, 6, 18, 2.6, 0.5);
    // 2 cycloid disc (the moving part, in red)
    bodies += cycloid(46, 33) + 'Z';
    red += cycloid(46, 33) + ringOf(46, 6, 16, 4.4, 0.5) + top(46, 6);
    // 3 housing with its ring of pins
    bodies += cyl(82, 40, 8);
    ink += top(82, 40) + top(82, 31);
    red += ringOf(82, 12, 35.5, 2.2);
    // 4 motor: stator teeth, drawn radially, and the shaft
    bodies += cyl(122, 36, 14);
    ink += top(122, 36) + top(122, 12) + top(122, 4);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, c = Math.cos(a), s = Math.sin(a);
      const p = P(14 * c, 14 * s, 122), q = P(31 * c, 31 * s, 122);
      ink += segment(p[0], p[1], q[0], q[1]);
    }
    // plotter shading on the visible side walls, denser towards the right
    const sideHatch = (yc, r, t, n) => {
      let d = '';
      for (let i = 1; i < n; i++) {
        const u = Math.pow(i / n, 0.6);               // bunch the strokes up on the shadow side
        const th = Math.PI * (1 - u);                 // front half of the wall: θ from π to 0
        const x = cx + r * Math.cos(th), y = yc + r * k * Math.sin(th);
        d += `M${f(x)} ${f(y)}V${f(y + t)}`;
      }
      return d;
    };
    ink += sideHatch(14, 28, 5, 16) + sideHatch(82, 40, 8, 22) + sideHatch(122, 36, 14, 26);
    // assembly lines between tiers and numbered balloons
    let dash = '';
    [[14 + 5, 46, 28, 30], [46 + 2, 82, 30, 38], [82 + 8, 122, 38, 34]].forEach(([a, b, ra, rb]) => {
      dash += segment(cx - ra, a + ra * k * 0.2, cx - rb, b) + segment(cx + ra, a + ra * k * 0.2, cx + rb, b);
    });
    const balloons = [];
    parts.forEach((p, i) => {
      const by = p.yc + p.t / 2, bx = 176;
      blue += segment(cx + p.r + 3, by, bx - 8, by) + circle(bx, by, 7.5);
      balloons.push([bx, by + 3, String(i + 1)]);
    });
    return {
      expAxis: `M${cx} 0V160`, expBodies: bodies, expInk: ink, expRed: red, expBlue: blue,
      expDash: dash, balloons
    };
  }

  /* CTA: two radial line fields, offset centres, counter-rotated by CSS → moiré */
  function rays() {
    let a = '';
    let b = '';
    for (let i = 0; i < 90; i++) {
      const t = i * Math.PI / 90, c = Math.cos(t), s = Math.sin(t);
      a += segment(200 - 184 * c, 200 - 184 * s, 200 + 184 * c, 200 + 184 * s);
      b += segment(208 - 172 * c, 194 - 172 * s, 208 + 172 * c, 194 + 172 * s);
    }
    return { rays: a, rays2: b };
  }

  /* Paper tape: 8-level ASCII (7 data bits + even parity), sprocket holes
     between tracks 3 and 4. The message is doubled so the CSS translateX(-50%)
     loop is seamless. */
  function paperTape() {
    const msg = 'LOREM IPSUM DOLOR SIT AMET CONSECTETUR ADIPISCING ELIT SED DO EIUSMOD TEMPOR INCIDIDUNT UT LABORE ET DOLORE MAGNA ALIQUA UT ENIM AD MINIM VENIAM ';
    const cols = (msg + msg).split('');
    const rowsY = [18, 30, 42, 54, 66, 78, 90, 102, 114];
    let holes = '';
    let feed = '';
    cols.forEach((ch, c) => {
      const x = 7 + c * 14;
      const code = ch.charCodeAt(0) & 127;
      let ones = 0;
      for (let b = 0; b < 7; b++) if ((code >> b) & 1) ones++;
      const bits = [
        code & 1, (code >> 1) & 1, (code >> 2) & 1,
        -1, // sprocket track
        (code >> 3) & 1, (code >> 4) & 1, (code >> 5) & 1, (code >> 6) & 1,
        ones % 2 // even parity
      ];
      bits.forEach((bit, r) => {
        if (bit === -1) feed += circle(x, rowsY[r], 1.8);
        else if (bit) holes += circle(x, rowsY[r], 4);
      });
    });
    const w = cols.length * 14;
    return { w, holes, feed, edge: `M0 6H${w}M0 122H${w}` };
  }

  function buildArt() {
    const tape = paperTape();
    return {
      logo: logo(),
      ticks: protractorTicks(),
      ...boneInfill(),
      ...fanout(),
      ...gitGraph(),
      ...exploded(),
      ...rays(),
      tape,
      tapeEdge: tape.edge
    };
  }

  /* ---------- render ---------- */
  const lookup = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

  function render() {
    const art = buildArt();

    document.querySelectorAll('[data-art]').forEach((el) => {
      const d = lookup(art, el.dataset.art);
      if (typeof d === 'string') el.setAttribute('d', d);
    });

    document.querySelectorAll('[data-balloons]').forEach((g) => {
      if (g.childNodes.length) return;
      art.balloons.forEach(([x, y, n]) => {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('text-anchor', 'middle');
        t.textContent = n;
        g.appendChild(t);
      });
    });

    const tapeSvg = document.querySelector('[data-tape]');
    if (tapeSvg) {
      tapeSvg.setAttribute('width', art.tape.w);
      tapeSvg.setAttribute('viewBox', `0 0 ${art.tape.w} 128`);
    }
  }

  /* ---------- sign-up form ---------- */
  function initSignup() {
    const form = document.querySelector('.signup');
    if (!form) return;

    const status = form.querySelector('.signup-status');
    const submitButton = form.querySelector('button[type="submit"]');

    const publicKey = 'sb_publishable_w4Y1k9-b3Mm-xp3ZYEZovw_4Dm6-4ys'
    const url = 'https://hktfojsaclokomuwnraf.supabase.co/functions/v1/email-sender'

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const email = new FormData(form).get('email');

      if (typeof email !== 'string' || !email.trim()) {
        if (status) status.textContent = 'Please enter a valid email address.';
        return;
      }

      if (status) status.textContent = 'Sending...';
      if (submitButton) submitButton.disabled = true;

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${publicKey}`,
            apikey: publicKey
          },
          body: JSON.stringify({ email: email.trim() })
        });

        if (!response.ok) {
          throw new Error(`Signup request failed with status ${response.status}`);
        }

        if (status) status.textContent = 'Successfully signed up, thanks for joining.';
        form.reset();
      } catch (error) {
        console.error('Unable to send signup email:', error);
        if (status) status.textContent = 'Email not sent, it is possible you have already signed up.';
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  render();
  initSignup();
})();
