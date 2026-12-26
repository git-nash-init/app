/**
 * Draws every MileSnap illustration as flat SVG and writes it to two places:
 *   assets/illustrations/*.svg   used by the website
 *   src/art/generated.ts         the same markup as strings, for react-native-svg
 *
 * Run with: npm run art
 * Colours come only from the palette below (see DESIGN.md). A unit test checks that no
 * other hue slips in and that the generated files match.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const Y = '#FFED00'; // road paint
const YD = '#D9C400'; // the same paint in shade
const A = '#F5A623'; // golden hour
const AD = '#C97A12';
const K = '#111111';
const K2 = '#2A2A28';
const W = '#FFFFFF';
const C = '#FFF3D1'; // low sun on everything
const S = '#F2D08A';
const G = '#0B7A3B'; // guide-sign green
const GD = '#07552A';
const GL = '#3E9A5F';
const R = '#B3261E';
const M = '#C9C9C3'; // bare metal
const M2 = '#8C8C86';
const N = '#1A1814'; // night sky, warm
const N2 = '#2B2720';

const n = (v) => String(Math.round(v * 10) / 10);
const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ''} fill="${fill}"${extra}/>`;
const circ = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d, stroke, width, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="${extra.includes('linecap') ? 'butt' : 'round'}" stroke-linejoin="round"${extra.replace(' stroke-linecap="butt"', '')}/>`;
const g = (body, transform) => `<g transform="${transform}">${body}</g>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// --- Vehicles ---------------------------------------------------------------

/** One car wheel, centred on 0,0. Separate from the body so it can turn. */
function carWheel() {
  let spokes = '';
  for (let i = 0; i < 5; i++) spokes += g(path('M-4 -4 L-6 -17 H6 L4 -4 Z', M), `rotate(${i * 72})`);
  return circ(0, 0, 27, K) + circ(0, 0, 19, K2) + spokes + circ(0, 0, 19, 'none', ` stroke="${M}" stroke-width="3"`) + circ(0, 0, 5, W);
}

/** Small hatchback seen from the side, facing right. Wheels touch y=140. Box 300 x 150. */
function carBody() {
  return (
    // shell
    path('M18 112 L16 84 Q17 74 30 71 L58 66 Q82 34 106 29 L176 27 Q194 28 210 46 L230 66 L268 73 Q286 77 288 92 L289 112 Q289 118 282 118 H26 Q18 118 18 112 Z', Y) +
    // shade along the sill
    path('M17 100 H289 V112 Q289 118 282 118 H26 Q18 118 18 112 Z', YD) +
    // glass
    path('M74 66 Q92 42 110 39 L140 38 V66 Z', K) +
    path('M150 38 L174 37 Q186 38 198 51 L211 66 H150 Z', K) +
    path('M94 66 L112 40 L124 39 L106 66 Z', K2) +
    path('M168 66 L182 40 Q188 43 193 48 L184 66 Z', K2) +
    // seams, handle, mirror
    line('M145 34 V112', AD, 1.6) +
    line('M222 70 Q226 94 214 112', AD, 1.6) +
    line('M70 70 Q62 90 74 104', AD, 1.6) +
    rect(154, 76, 16, 4, K, 2) +
    path('M206 60 L220 58 L221 67 L209 68 Z', K) +
    // lamps, bumpers
    path('M270 78 L285 82 L286 91 L272 89 Z', W) +
    rect(16, 80, 8, 14, R, 2) +
    rect(262, 106, 32, 8, K2, 3) +
    rect(10, 106, 30, 8, K2, 3) +
    // wheel arches
    path('M40 118 A32 32 0 0 1 104 118 Z', K) +
    path('M200 118 A32 32 0 0 1 264 118 Z', K)
  );
}
const CAR_WHEELS = [
  [72, 113],
  [232, 113],
];
const carSide = () => carBody() + CAR_WHEELS.map(([x, y]) => g(carWheel(), `translate(${x} ${y})`)).join('');

/** The same car from behind, centred on x=0 with its tyres on y=0. About 210 wide. */
function carRear() {
  return (
    rect(-92, -34, 34, 36, K, 6) +
    rect(58, -34, 34, 36, K, 6) +
    path('M-62 -146 Q-58 -154 -46 -155 H46 Q58 -154 62 -146 L84 -92 H-84 Z', Y) +
    path('M-51 -140 Q-49 -145 -42 -145 H42 Q49 -145 51 -140 L68 -98 H-68 Z', K) +
    path('M-51 -140 Q-49 -145 -42 -145 H-14 L-34 -98 H-68 Z', K2) +
    path('M-84 -96 H84 Q100 -94 101 -80 V-26 Q101 -18 92 -18 H-92 Q-101 -18 -101 -26 V-80 Q-100 -94 -84 -96 Z', Y) +
    rect(-101, -40, 202, 22, K2, 4) +
    rect(-96, -84, 34, 18, R, 3) +
    rect(62, -84, 34, 18, R, 3) +
    rect(-90, -80, 12, 10, A, 2) +
    rect(78, -80, 12, 10, A, 2) +
    rect(-34, -70, 68, 20, W, 3) +
    rect(-26, -63, 52, 6, K, 1) +
    line('M-20 -100 L18 -112', M, 3) +
    path('M-96 -118 h-18 q-6 0 -6 6 v10 h24 z', K) +
    path('M96 -118 h18 q6 0 6 6 v10 h-24 z', K)
  );
}

// --- Scenery ----------------------------------------------------------------

/** Rows of tail-end trees: trunk and two leaf blocks. */
const tree = (x, y, s, dark = GD, light = G) =>
  g(rect(-4, -26, 8, 26, K2) + path('M0 -108 L30 -22 H-30 Z', dark) + path('M0 -108 L30 -22 H4 Z', light), `translate(${x} ${y}) scale(${s})`);
const lamp = (x, y, h, lit) =>
  line(`M${x} ${y} V${y - h} q0 -14 16 -14 h16`, M2, 5) +
  rect(x + 24, y - h - 18, 30, 8, M, 3) +
  (lit ? path(`M${x + 26} ${y - h - 10} h26 l34 ${h + 10} h-94 z`, Y, ' fill-opacity="0.22"') : '');

function sun(x, y, r) {
  let bars = '';
  // Screen-print style: the disc breaks into stripes towards the horizon.
  for (let i = 0; i < 5; i++) bars += rect(x - r - 4, y + r * (0.12 + i * 0.18), r * 2 + 8, 5 + i * 3.4, C);
  return circ(x, y, r, A) + bars;
}

function sign(x, y, w, h, fill, edge, body, post = 80) {
  return (
    rect(x + w * 0.22 - 4, y + h - 4, 8, post, M2) +
    rect(x + w * 0.78 - 4, y + h - 4, 8, post, M2) +
    rect(x, y, w, h, fill, 12) +
    rect(x + 6, y + 6, w - 12, h - 12, 'none', 7, ` stroke="${edge}" stroke-width="3.5"`) +
    body
  );
}

/** Receipt with a torn lower edge, centred on x with its top at y. */
function receipt(x, y, w, h, rows, tilt = 0, total = K) {
  const teeth = Math.round(w / 12);
  let d = `M${n(-w / 2)} 0 H${n(w / 2)} V${n(h)}`;
  for (let i = 0; i < teeth; i++) {
    const step = w / teeth;
    d += ` l${n(-step / 2)} -7 l${n(-step / 2)} 7`;
  }
  let body = path(d + ' Z', W) + rect(-w * 0.26, 16, w * 0.52, 9, K, 1);
  for (let i = 0; i < rows; i++) {
    const ry = 40 + i * 15;
    body += rect(-w / 2 + 12, ry, w * (0.34 + ((i * 7) % 3) * 0.08), 5, M) + rect(w / 2 - 12 - w * 0.17, ry, w * 0.17, 5, M);
  }
  const ty = 40 + rows * 15 + 4;
  body += rect(-w / 2 + 12, ty, w - 24, 2, K) + rect(-w / 2 + 12, ty + 10, w * 0.3, 9, total) + rect(w / 2 - 12 - w * 0.3, ty + 10, w * 0.3, 9, total);
  return g(body, `translate(${x} ${y}) rotate(${tilt})`);
}

// --- Scenes (800 x 600, safe to crop to a wide strip) -------------------------

function sceneRoad() {
  let dashes = '';
  // Lane paint in perspective: each dash is nearer, so longer and wider.
  const cx = (t) => 400 + Math.sin((1 - t) * 2.6) * 70 * (1 - t);
  const yy = (t) => 330 + 290 * t * t;
  for (let i = 0; i < 9; i++) {
    const a = 0.1 + i * 0.105;
    const b = a + 0.055;
    const wa = 1 + a * a * 11;
    const wb = 1 + b * b * 11;
    dashes += path(`M${n(cx(a) - wa)} ${n(yy(a))} H${n(cx(a) + wa)} L${n(cx(b) + wb)} ${n(yy(b))} H${n(cx(b) - wb)} Z`, Y);
  }
  let left = '';
  let right = '';
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    left += `${i ? 'L' : 'M'}${n(cx(t) - 5 - t * t * 330)} ${n(yy(t))} `;
    right = `L${n(cx(t) + 5 + t * t * 330)} ${n(yy(t))} ` + right;
  }
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, C) +
      sun(400, 236, 122) +
      path('M0 300 L90 236 L170 286 L262 214 L352 300 L440 262 L520 306 L618 220 L706 284 L800 232 V340 H0 Z', S) +
      path('M0 330 Q120 270 250 318 T520 312 T800 296 V360 H0 Z', AD) +
      rect(0, 330, 800, 270, G) +
      path('M0 330 H800 V352 Q600 338 400 344 T0 356 Z', GD) +
      path('M0 470 Q160 430 250 470 L120 600 H0 Z', GL) +
      path('M800 452 Q660 430 560 470 L690 600 H800 Z', GL) +
      path(`${left}${right}Z`, K2) +
      dashes +
      tree(92, 452, 1.15) +
      tree(178, 402, 0.72) +
      tree(236, 372, 0.42) +
      tree(560, 376, 0.46) +
      tree(748, 470, 1.3) +
      sign(588, 268, 128, 82, G, W, rect(610, 292, 60, 9, W) + rect(610, 312, 84, 9, W) + path('M694 290 l8 -10 l8 10 h-5 v14 h-6 v-14 z', W, ' transform="translate(-6 4)"'), 92) +
      path('M292 566 h216 l22 22 h-260 z', K, ' fill-opacity="0.35"') +
      g(carRear(), 'translate(400 572) scale(1.08)')
  );
}

function sceneTrips() {
  const xs = [90, 245, 400, 555, 710];
  const top = [150, 112, 150, 112, 150];
  let panels = '';
  for (let i = 0; i < 4; i++) {
    const fill = i % 2 ? '#F7F7F7' : W;
    panels += path(`M${xs[i]} ${top[i]} L${xs[i + 1]} ${top[i + 1]} V${top[i + 1] + 350} L${xs[i]} ${top[i] + 350} Z`, fill);
  }
  const roads = [
    'M90 260 L245 222 L400 260 L555 222 L710 260',
    'M90 392 L245 354 L400 392 L555 354 L710 392',
    'M162 132 V482',
    'M322 132 V482',
    'M478 132 V482',
    'M640 132 V482',
  ];
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, Y) +
      path('M118 536 L262 500 L400 536 L556 500 L730 532 L710 560 L120 566 Z', YD) +
      panels +
      path('M90 402 L245 364 V462 L90 500 Z', GL) +
      path('M555 122 L640 134 V232 L555 222 Z', GL) +
      path('M400 300 Q470 280 555 302 V360 Q470 340 400 356 Z', M) +
      roads.map((d) => line(d, M, 7)).join('') +
      xs.slice(1, 4).map((x, i) => line(`M${x} ${top[i + 1]} v350`, M2, 1.5)).join('') +
      line('M162 244 V350 Q162 374 190 368 L245 354 L400 392 L555 354 L616 369 Q640 374 640 350 V246', K, 24) +
      line('M162 244 V350 Q162 374 190 368 L245 354 L400 392 L555 354 L616 369 Q640 374 640 350 V246', Y, 9, ' stroke-dasharray="20 20"') +
      circ(162, 244, 24, K) +
      circ(162, 244, 12, W) +
      path('M640 246 c-34 -44 -52 -66 -52 -98 a52 52 0 0 1 104 0 c0 32 -18 54 -52 98 z', R) +
      circ(640, 147, 21, W) +
      g(carSide(), 'translate(268 256) scale(0.88)')
  );
}

function sceneReceipts() {
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, C) +
      circ(660, 150, 74, A) +
      path('M0 350 Q180 290 360 346 T800 320 V600 H0 Z', S) +
      // canopy
      rect(60, 96, 470, 54, K) +
      rect(60, 132, 470, 18, Y) +
      rect(96, 150, 20, 330, M) +
      rect(470, 150, 20, 330, M) +
      rect(0, 474, 800, 126, K2) +
      rect(0, 474, 800, 12, M) +
      // pump
      rect(170, 262, 118, 212, R, 6) +
      rect(170, 262, 118, 26, K, 6) +
      rect(186, 302, 86, 54, W) +
      rect(196, 312, 66, 12, K) +
      rect(196, 332, 44, 10, M2) +
      rect(186, 372, 86, 78, W) +
      path('M229 384 q24 30 24 44 a24 18 0 0 1 -48 0 q0 -14 24 -44 z', A) +
      line('M288 312 h22 q14 0 14 16 v92 q0 22 22 22 q20 0 20 -22 v-88', K, 9) +
      path('M352 306 h34 v16 h-14 v26 h-14 v-26 h-6 z', K) +
      // the receipts coming out of the pump and across the forecourt
      receipt(438, 176, 118, 236, 9, -7, G) +
      receipt(560, 214, 96, 176, 6, 9) +
      receipt(652, 262, 78, 132, 4, 21) +
      g(carSide(), 'translate(470 400) scale(1.05)')
  );
}

function sceneCity() {
  // Repeatable "random": the same skyline every time the script runs.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let back = '';
  for (let x = -20; x < 820; ) {
    const w = 46 + rnd() * 50;
    const h = 170 + rnd() * 190;
    back += rect(x, 440 - h, w, h, N2);
    x += w + 3;
  }
  let front = '';
  let windows = '';
  const blocks = [
    [20, 104, 210],
    [138, 82, 290],
    [232, 118, 180],
    [470, 96, 250],
    [578, 74, 330],
    [664, 124, 220],
  ];
  for (const [x, w, h] of blocks) {
    front += rect(x, 440 - h, w, h, K) + rect(x + w * 0.4, 440 - h - 16, w * 0.2, 16, K);
    for (let wy = 440 - h + 16; wy < 414; wy += 24)
      for (let wx = x + 12; wx < x + w - 14; wx += 19) if (rnd() > 0.42) windows += rect(wx, wy, 9, 13, rnd() > 0.72 ? A : Y);
  }
  let stars = '';
  for (let i = 0; i < 34; i++) stars += circ(rnd() * 800, rnd() * 190, 1 + rnd() * 1.4, C);
  let paint = '';
  for (let x = -10; x < 800; x += 92) paint += rect(x, 520, 52, 7, Y);
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, N) +
      stars +
      circ(404, 118, 52, C) +
      circ(426, 104, 46, N) +
      back +
      front +
      windows +
      rect(0, 440, 800, 160, K2) +
      rect(0, 440, 800, 9, M2) +
      paint +
      lamp(66, 446, 150, true) +
      lamp(690, 446, 150, true) +
      sign(292, 206, 174, 96, G, W, rect(318, 234, 92, 10, W) + rect(318, 256, 60, 10, W) + rect(396, 256, 44, 10, Y), 142) +
      path('M556 474 L800 420 V560 L556 500 Z', Y, ' fill-opacity="0.28"') +
      g(carSide(), 'translate(268 370) scale(1.02)')
  );
}

function sceneHome() {
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, A) +
      circ(140, 330, 92, Y) +
      path('M0 400 Q200 330 420 392 T800 372 V600 H0 Z', GD) +
      rect(0, 492, 800, 108, K2) +
      path('M330 492 H640 L712 600 H258 Z', M2) +
      // house
      path('M150 262 L300 156 L450 262 Z', K) +
      rect(172, 258, 256, 236, W) +
      rect(204, 330, 66, 82, K) +
      rect(209, 335, 26, 36, Y) +
      rect(239, 335, 26, 36, Y) +
      rect(209, 375, 26, 32, Y) +
      rect(239, 375, 26, 32, A) +
      rect(204, 412, 66, 8, M) +
      circ(300, 216, 19, W) +
      circ(300, 216, 12, K) +
      // garage with its door rolled up
      path('M312 272 H680 L650 232 H342 Z', K) +
      rect(322, 270, 348, 224, W) +
      rect(346, 300, 300, 194, K) +
      rect(346, 300, 300, 13, M) +
      rect(346, 317, 300, 13, M2) +
      rect(384, 346, 60, 40, K2) +
      rect(460, 346, 84, 10, K2) +
      path('M494 330 l-86 164 h196 z', Y, ' fill-opacity="0.16"') +
      rect(478, 326, 34, 7, Y) +
      g(carSide(), 'translate(352 356) scale(0.96)') +
      // door, padlock mark, hedge, letterbox
      tree(92, 500, 1.2, GD, GL) +
      tree(734, 502, 1.5, GD, GL) +
      rect(696, 446, 6, 48, K) +
      path('M680 430 q0 -12 12 -12 h24 q10 0 10 12 v16 h-46 z', R)
  );
}

function sceneEmpty() {
  let dashes = '';
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.4) / 7;
    const u = t + 0.07;
    const y1 = 316 + 284 * t * t;
    const y2 = 316 + 284 * u * u;
    dashes += path(`M${n(400 - t * 7)} ${n(y1)} H${n(400 + t * 7)} L${n(400 + u * 7)} ${n(y2)} H${n(400 - u * 7)} Z`, Y);
  }
  const cactus = (x, y, s) =>
    g(line('M0 0 V-92', G, 20) + line('M0 -34 H-26 V-62', G, 14) + line('M0 -48 H26 V-78', G, 14) + line('M-4 -8 V-86', GL, 3), `translate(${x} ${y}) scale(${s})`);
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, C) +
      circ(590, 172, 58, A) +
      path('M0 316 V250 H86 L104 228 H190 L212 262 H276 L300 316 Z', AD) +
      path('M520 316 L548 268 H604 L622 240 H716 L740 272 H800 V316 Z', AD) +
      path('M0 316 V262 H86 L104 246 H140 V316 Z', A) +
      rect(0, 314, 800, 286, S) +
      path('M394 316 H406 L650 600 H150 Z', K2) +
      path('M392 316 h2 L150 600 h-12 Z', W) +
      path('M406 316 h2 L662 600 h-12 Z', W) +
      dashes +
      cactus(126, 452, 1.25) +
      cactus(238, 372, 0.52) +
      cactus(690, 398, 0.78) +
      rect(556, 420, 9, 112, M2) +
      path('M560 296 L632 368 L560 440 L488 368 Z', K) +
      path('M560 304 L624 368 L560 432 L496 368 Z', Y) +
      path('M560 316 L612 368 L560 420 L508 368 Z', 'none', ` stroke="${K}" stroke-width="3.5"`) +
      rect(554, 344, 12, 48, K, 2) +
      rect(536, 362, 48, 12, K, 2)
  );
}

function sceneWrong() {
  const arrow = (x, y, w, flip, fill, ink, tilt) => {
    const d = flip ? `M${x + w} ${y} H${x + 34} L${x} ${y + 30} L${x + 34} ${y + 60} H${x + w} Z` : `M${x} ${y} H${x + w - 34} L${x + w} ${y + 30} L${x + w - 34} ${y + 60} H${x} Z`;
    return g(path(d, fill, ` stroke="${ink}" stroke-width="5" stroke-linejoin="round"`) + rect(x + (flip ? 52 : 24), y + 20, w * 0.42, 8, ink) + rect(x + (flip ? 52 : 24), y + 35, w * 0.26, 8, ink), `rotate(${tilt} ${x + w / 2} ${y + 30})`);
  };
  return svg(
    800,
    600,
    rect(0, 0, 800, 600, A) +
      circ(620, 170, 80, Y) +
      path('M0 392 L120 300 L226 372 L330 284 L470 392 L590 316 L800 396 V600 H0 Z', AD) +
      rect(0, 392, 800, 208, GD) +
      path('M0 520 H300 Q400 520 400 440 V392 H452 V446 Q452 520 552 520 H800 V600 H0 Z', K2) +
      line('M0 562 H800', Y, 7, ' stroke-dasharray="46 34" stroke-linecap="butt"') +
      rect(336, 96, 14, 432, K) +
      arrow(214, 116, 250, false, G, W, -3) +
      arrow(196, 194, 240, true, Y, K, 4) +
      arrow(248, 270, 226, false, W, K, 2) +
      arrow(186, 344, 216, true, R, W, -5) +
      tree(76, 506, 1.2, K, G) +
      tree(706, 494, 1.5, K, G) +
      g(carSide(), 'translate(454 412) scale(0.98)')
  );
}

const files = {
  road: sceneRoad(),
  trips: sceneTrips(),
  receipts: sceneReceipts(),
  city: sceneCity(),
  home: sceneHome(),
  empty: sceneEmpty(),
  wrong: sceneWrong(),
  car: svg(300, 145, carSide()),
  carBody: svg(300, 145, carBody()),
  carWheel: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-28 -28 56 56">${carWheel()}</svg>`,
};

mkdirSync(join(root, 'assets/illustrations'), { recursive: true });
mkdirSync(join(root, 'src/art'), { recursive: true });
let ts = '// Generated by scripts/illustrations.mjs (npm run art). Do not edit by hand.\n\n';
for (const [name, markup] of Object.entries(files)) {
  writeFileSync(join(root, 'assets/illustrations', `${name}.svg`), `${markup}\n`);
  ts += `export const ${name} =\n  '${markup}';\n\n`;
}
writeFileSync(join(root, 'src/art/generated.ts'), ts.trimEnd() + '\n');
console.log(Object.entries(files).map(([k, v]) => `${k} ${(v.length / 1024).toFixed(1)}K`).join('  '));
