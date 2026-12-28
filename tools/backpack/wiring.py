"""The wiring diagram in guides/battery.html.  python tools/backpack/wiring.py
Writes assets/img/battery/wiring.svg (used in the downloaded guide) and puts the same drawing into the page, between
the <!-- wiring --> comments. Groups with data-w="n" light up with step n of the list beside it."""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(os.path.dirname(HERE))
RED, BLK, BLU, GRN, ORG = '#b5391a', '#1e1c17', '#2f4f9f', '#3e7a52', '#b8791c'
o = []
def g(w, *items): o.append(f'<g data-w="{w}">' + ''.join(items) + '</g>')
def wire(d, c, w=4, dash=''): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"' + (f' stroke-dasharray="{dash}"' if dash else '') + '/>'
def dot(x, y, c, r=5): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def t(x, y, s, size=14, a='start', c=BLK): return f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{a}" fill="{c}">{s}</text>'
def rect(x, y, w, h, fill='#f6f0dc', st=BLK, r=0): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{st}" stroke-width="1.5"/>'
def tag(x, y, s, c): return f'<rect x="{x - 4 - 4.3 * len(s)}" y="{y - 10}" width="{8 + 8.6 * len(s)}" height="19" fill="#fff"/>' + t(x, y + 4, s, 13, 'middle', c)

# 1 battery negatives -> B-   2 positives through the fuses   3 P- to the output   4 balance leads   5 converter and ESP32   6 LEDs   7 button
g(1, wire('M50 125 H22 V432 H470', BLK, 6), wire('M50 325 H22', BLK, 6), dot(22, 325, BLK, 6), tag(250, 432, '10 AWG', BLK))
g(2, wire('M210 90 H262 M338 90 H800', RED, 6), wire('M210 290 H262 M338 290 H380 V90', RED, 6), dot(380, 90, RED, 6),
  *[rect(262, y, 76, 32, '#fff', RED, 4) + t(300, y + 21, '60 A', 14, 'middle', RED) for y in (74, 274)],
  wire('M565 90 V190', RED, 3), dot(565, 90, RED), tag(610, 142, 'B+ sense', RED))
g(3, wire('M660 250 H760 V160 H800', BLK, 6))
g(4, wire('M210 125 H262 M338 125 H372 M388 125 H420 V230 H470', BLU, 3), wire('M210 325 H262 M338 325 H420 V230', BLU, 3), dot(420, 230, BLU),
  *[rect(262, y, 76, 26, '#fff', BLU, 4) + t(300, y + 18, '7 × PTC', 13, 'middle', BLU) for y in (112, 312)], wire('M372 125 A8 8 0 0 1 388 125', BLU, 3))
g(5, wire('M700 90 V241 A9 9 0 0 1 700 259 V340', RED, 3), dot(700, 90, RED), wire('M760 250 V340', BLK, 3), dot(760, 250, BLK),
  wire('M715 400 V450', RED, 3), wire('M745 400 V450', BLK, 3), t(708, 430, '5 V', 13, 'end', RED), t(752, 430, 'GND', 13, 'start', BLK))
g(6, wire('M790 360 H930 V382', RED, 3), wire('M865 360 V382', RED, 3), dot(865, 360, RED, 4), wire('M790 382 H803 V566 H930 V552 M865 566 V552', BLK, 3), dot(865, 566, BLK, 4),
  wire('M790 490 H836 V528 H846', GRN, 3), wire('M884 402 H897 V528 H911', GRN, 3), '')
g(7, wire('M565 460 V500', ORG, 3))
# parts, drawn over the wires
P = []
for y, n in ((70, 1), (270, 2)):
    P += [rect(50, y, 160, 110, '#dfe5f2', BLU), t(130, y + 38, f'Battery {n}', 16, 'middle'), t(130, y + 60, '6S LiPo', 14, 'middle'), t(130, y + 80, '5000 mAh', 14, 'middle'),
          t(203, y + 25, '+', 18, 'end', RED), t(58, y + 60, '−', 20, 'start'), t(203, y + 60, 'bal', 12, 'end', BLU)]
P += [rect(470, 190, 190, 270, '#e0ecdf', GRN), t(565, 312, 'BMS', 22, 'middle'), t(565, 336, 'JK-B1A8S10P', 14, 'middle'),
      t(480, 235, 'balance', 13, 'start', BLU), t(480, 437, 'B−', 17), t(650, 256, 'P−', 17, 'end'), t(565, 210, 'B+', 14, 'middle', RED), t(565, 452, 'switch', 13, 'middle', ORG)]
P += [rect(800, 70, 76, 110, '#f3dc9a', '#6e5a17', 6), t(838, 120, 'XT90-S', 15, 'middle'), t(838, 140, 'output', 13, 'middle'), t(808, 96, '+', 18, 'start', RED), t(808, 166, '−', 20)]
P += [wire('M876 90 H905', RED, 6), wire('M876 160 H905', BLK, 6), rect(905, 70, 76, 110, '#e9e3d2'), t(943, 112, 'Robot’s', 14, 'middle'), t(943, 130, 'power', 14, 'middle'), t(943, 148, 'cable', 14, 'middle')]
P += [rect(680, 340, 110, 60, '#dfe5f2', BLU), t(735, 366, '5 V', 15, 'middle'), t(735, 386, 'converter', 14, 'middle')]
P += [rect(680, 450, 110, 90, '#26272b'), t(735, 490, 'ESP32-S3', 15, 'middle', '#f6f0dc'), t(735, 512, 'data: GPIO4', 12, 'middle', '#9fd3a6')]
for x, n in ((846, 1), (911, 2)):
    P += [rect(x, 382, 38, 170, '#26272b')] + [f'<rect x="{x + 11}" y="{392 + i * 20}" width="16" height="13" fill="{"#4fbf5f" if i > 1 else "#55534c"}"/>' for i in range(8)]
P += [t(897, 590, 'LED bars, chained', 14, 'middle'), rect(510, 500, 110, 40, '#fff', ORG, 20), t(565, 525, 'power button', 13, 'middle')]
P += [wire('M664 420 q8 24 0 48', BLU, 2, '4 4'), t(655, 492, 'Bluetooth', 13, 'end', BLU)]
P += [t(22, 40, 'Battery side: always live', 14, 'start', RED), t(981, 40, 'Robot side: powered only when the BMS is on', 14, 'end', GRN)]
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 610" role="img" aria-label="Wiring diagram: two 6S batteries in parallel through a 60 A fuse each, '
       'a BMS in the negative lead, the XT90-S output, and a 5 V converter, ESP32 and LED bars on the output side" font-family="\'Share Tech Mono\', ui-monospace, Menlo, Consolas, monospace">'
       + ''.join(o) + '<g>' + ''.join(P) + '</g></svg>')
open(os.path.join(SITE, 'assets/img/battery/wiring.svg'), 'w').write(svg.replace('610"', '610"', 1).replace('<g data', '<rect width="1000" height="610" fill="#fff"/><g data', 1))
p = os.path.join(SITE, 'guides/battery.html')
if os.path.exists(p):
    s = open(p).read(); s = re.sub(r'<!-- wiring -->.*?<!-- /wiring -->', lambda m: '<!-- wiring -->' + svg + '<!-- /wiring -->', s, flags=re.S); open(p, 'w').write(s)
