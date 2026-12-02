// The Hexagon mark: Pip the bee as a honey hexagon with wings, antennae, a face and two stripes, on a green tile.
// One definition drives everything, so the SVG, the in-app logo and the PNG app icons always match:
//   svg(opts)    -> an SVG string (used for public/favicon.svg and src/components/logoArt.ts)
//   sample(...)  -> a pixel of the same art (used by generate-icons.mjs to make the PNGs, no dependencies)
// All coordinates are in a 512 x 512 space.

const C = [256, 292]; // centre of the hexagon
const BASE_R = 118; // circumradius of the hexagon before rounding
const ROUND = 34; // corner rounding
const EDGE = 14; // dark outline thickness

const DARK = [43, 26, 6];
const HONEY_TOP = [255, 216, 77];
const HONEY_BOT = [245, 166, 35];
const BG_TOP = [92, 214, 112];
const BG_BOT = [24, 152, 86];
const WHITE = [255, 255, 255];
const CHEEK = [255, 122, 89];

const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const f = (n) => Math.round(n * 100) / 100;

const hexPts = (R) => Array.from({ length: 6 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 3;
  return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)];
});
const BASE = hexPts(BASE_R);

// Outward normals of the hexagon's sides (side i runs from vertex i to vertex i+1).
const NORMALS = Array.from({ length: 6 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 3 + Math.PI / 6;
  return [Math.cos(a), Math.sin(a)];
});

/** The honey shape as an SVG path: the hexagon's sides pushed out by ROUND, with round corners. */
function roundedHexPath() {
  const p = (v, n) => `${f(v[0] + ROUND * n[0])} ${f(v[1] + ROUND * n[1])}`;
  let d = `M${p(BASE[0], NORMALS[0])}`;
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    d += `L${p(BASE[next], NORMALS[i])}A${ROUND} ${ROUND} 0 0 1 ${p(BASE[next], NORMALS[next])}`;
  }
  return `${d}Z`;
}

const quad = (a, c, b) => Array.from({ length: 25 }, (_, i) => {
  const t = i / 24;
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
});

// Antennae and smile, as quadratic curves [start, control, end].
const ANT_L = [[236, 152], [222, 102], [190, 80]];
const ANT_R = [[276, 152], [290, 102], [322, 80]];
const SMILE = [[222, 298], [256, 332], [290, 298]];
const WINGS = [
  { cx: 160, cy: 162, rx: 52, ry: 90, rot: -38 },
  { cx: 352, cy: 162, rx: 52, ry: 90, rot: 38 },
];
const EYES = [[214, 262], [298, 262]];
const CHEEKS = [[180, 300], [332, 300]];
const BANDS = [[338, 364], [392, 418]];
const HEX_TOP = C[1] - BASE_R - ROUND;
const HEX_BOT = C[1] + BASE_R + ROUND;

// ---------- geometry helpers for the pixel version ----------
function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = clamp01(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function polyDist(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  if (inside) return 0;
  let d = Infinity;
  for (let i = 0; i < pts.length; i++) d = Math.min(d, segDist(p, pts[i], pts[(i + 1) % pts.length]));
  return d;
}
function lineDist(p, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(p, pts[i], pts[i + 1]));
  return d;
}
function inEllipse(p, e, grow = 0) {
  const a = (-e.rot * Math.PI) / 180;
  const x = p[0] - e.cx;
  const y = p[1] - e.cy;
  const u = x * Math.cos(a) - y * Math.sin(a);
  const v = x * Math.sin(a) + y * Math.cos(a);
  return (u / (e.rx + grow)) ** 2 + (v / (e.ry + grow)) ** 2 <= 1;
}
const inHoney = (p) => polyDist(p, BASE) <= ROUND;
const inOutline = (p) => polyDist(p, BASE) <= ROUND + EDGE;
const ANT_L_PTS = quad(...ANT_L);
const ANT_R_PTS = quad(...ANT_R);
const SMILE_PTS = quad(...SMILE);
const GLINT = { cx: 214, cy: 196, rx: 62, ry: 26, rot: -28 };

/**
 * One sample of the art at pixel position (px, py) of a 512 space.
 * `bg`: 'rounded' (transparent corners), 'square' (full bleed) or 'none'. `scale` shrinks the mark towards the middle (maskable safe zone).
 * Returns [r, g, b, a] with a from 0 to 1, not premultiplied.
 */
export function sample(px, py, { bg = 'rounded', scale = 1 } = {}) {
  let out = [0, 0, 0, 0];
  const put = (c, a = 1) => {
    // source over
    const na = a + out[3] * (1 - a);
    if (na <= 0) return;
    out = [(c[0] * a + out[0] * out[3] * (1 - a)) / na, (c[1] * a + out[1] * out[3] * (1 - a)) / na, (c[2] * a + out[2] * out[3] * (1 - a)) / na, na];
  };

  if (bg !== 'none') {
    const r = 112;
    let inBg = true;
    if (bg === 'rounded') {
      const cx = Math.min(Math.max(px, r), 512 - r);
      const cy = Math.min(Math.max(py, r), 512 - r);
      inBg = Math.hypot(px - cx, py - cy) <= r;
    }
    if (inBg) put(mix(BG_TOP, BG_BOT, clamp01(py / 512)));
  }

  const p = [256 + (px - 256) / scale, 256 + (py - 256) / scale];
  // soft honey glow behind the bee
  const gd = Math.hypot(p[0] - 256, p[1] - 300);
  if (gd < 250 && bg !== 'none') put(HONEY_TOP, 0.16 * (1 - gd / 250));

  for (const w of WINGS) {
    if (inEllipse(p, w, 9)) put(DARK);
    if (inEllipse(p, w)) put(WHITE, 0.96);
  }
  if (lineDist(p, ANT_L_PTS) <= 6 || lineDist(p, ANT_R_PTS) <= 6) put(DARK);
  if (Math.hypot(p[0] - ANT_L[2][0], p[1] - ANT_L[2][1]) <= 14 || Math.hypot(p[0] - ANT_R[2][0], p[1] - ANT_R[2][1]) <= 14) put(DARK);

  if (inOutline(p)) put(DARK);
  if (inHoney(p)) {
    put(mix(HONEY_TOP, HONEY_BOT, clamp01((p[1] - HEX_TOP) / (HEX_BOT - HEX_TOP))));
    for (const [a, b] of BANDS) if (p[1] >= a && p[1] <= b) put(DARK);
    if (inEllipse(p, GLINT)) put(WHITE, 0.3);
    for (const c of CHEEKS) if (Math.hypot(p[0] - c[0], p[1] - c[1]) <= 15) put(CHEEK, 0.55);
    for (const e of EYES) {
      if (Math.hypot(p[0] - e[0], p[1] - e[1]) <= 19) put(DARK);
      if (Math.hypot(p[0] - (e[0] + 6), p[1] - (e[1] - 7)) <= 6) put(WHITE);
    }
    if (lineDist(p, SMILE_PTS) <= 5.5) put(DARK);
  }
  return out;
}

/** The art as SVG markup (the pieces inside an <svg viewBox="0 0 512 512">, with its gradients). */
export function inner({ bg = 'rounded', scale = 1 } = {}) {
  const q = (c) => `${f(c[0])} ${f(c[1])}`;
  const quadPath = ([a, c, b]) => `M${q(a)}Q${q(c)} ${q(b)}`;
  const bgShape = bg === 'none' ? '' : `<rect width="512" height="512"${bg === 'rounded' ? ' rx="112"' : ''} fill="url(#hxBg)"/>`;
  const glow = bg === 'none' ? '' : `<circle cx="256" cy="300" r="250" fill="url(#hxGlow)"/>`;
  const t = scale === 1 ? '' : ` transform="translate(256 256) scale(${scale}) translate(-256 -256)"`;
  const polyPts = BASE.map(q).join(' ');
  const wings = WINGS.map((w) => `<ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx + 9}" ry="${w.ry + 9}" transform="rotate(${w.rot} ${w.cx} ${w.cy})" fill="${rgb(DARK)}"/><ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx}" ry="${w.ry}" transform="rotate(${w.rot} ${w.cx} ${w.cy})" fill="#fff" fill-opacity="0.96"/>`).join('');
  return (
    `<defs>` +
    `<linearGradient id="hxBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rgb(BG_TOP)}"/><stop offset="1" stop-color="${rgb(BG_BOT)}"/></linearGradient>` +
    `<radialGradient id="hxGlow"><stop offset="0" stop-color="${rgb(HONEY_TOP)}" stop-opacity="0.16"/><stop offset="1" stop-color="${rgb(HONEY_TOP)}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="hxHoney" gradientUnits="userSpaceOnUse" x1="0" y1="${f(HEX_TOP)}" x2="0" y2="${f(HEX_BOT)}"><stop offset="0" stop-color="${rgb(HONEY_TOP)}"/><stop offset="1" stop-color="${rgb(HONEY_BOT)}"/></linearGradient>` +
    `<clipPath id="hxClip"><path d="${roundedHexPath()}"/></clipPath>` +
    `</defs>` +
    bgShape +
    glow +
    `<g${t}>` +
    wings +
    `<path d="${quadPath(ANT_L)}" fill="none" stroke="${rgb(DARK)}" stroke-width="12" stroke-linecap="round"/>` +
    `<path d="${quadPath(ANT_R)}" fill="none" stroke="${rgb(DARK)}" stroke-width="12" stroke-linecap="round"/>` +
    `<circle cx="${ANT_L[2][0]}" cy="${ANT_L[2][1]}" r="14" fill="${rgb(DARK)}"/><circle cx="${ANT_R[2][0]}" cy="${ANT_R[2][1]}" r="14" fill="${rgb(DARK)}"/>` +
    `<polygon points="${polyPts}" fill="${rgb(DARK)}" stroke="${rgb(DARK)}" stroke-width="${2 * (ROUND + EDGE)}" stroke-linejoin="round"/>` +
    `<polygon points="${polyPts}" fill="url(#hxHoney)" stroke="url(#hxHoney)" stroke-width="${2 * ROUND}" stroke-linejoin="round"/>` +
    `<g clip-path="url(#hxClip)">` +
    BANDS.map(([a, b]) => `<rect x="60" y="${a}" width="392" height="${b - a}" fill="${rgb(DARK)}"/>`).join('') +
    `<ellipse cx="${GLINT.cx}" cy="${GLINT.cy}" rx="${GLINT.rx}" ry="${GLINT.ry}" transform="rotate(${GLINT.rot} ${GLINT.cx} ${GLINT.cy})" fill="#fff" fill-opacity="0.3"/>` +
    `</g>` +
    CHEEKS.map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="15" fill="${rgb(CHEEK)}" fill-opacity="0.55"/>`).join('') +
    EYES.map((e) => `<circle cx="${e[0]}" cy="${e[1]}" r="19" fill="${rgb(DARK)}"/><circle cx="${e[0] + 6}" cy="${e[1] - 7}" r="6" fill="#fff"/>`).join('') +
    `<path d="${quadPath(SMILE)}" fill="none" stroke="${rgb(DARK)}" stroke-width="11" stroke-linecap="round"/>` +
    `</g>`
  );
}

export const svg = (opts) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inner(opts)}</svg>\n`;

/**
 * The bee in pieces, for the mascot in the app (src/components/Bee.tsx), which draws its own faces and arms for each pose:
 *   defs  gradients and the clip shape
 *   back  wings and antennae (behind the body)
 *   body  the honey hexagon with its outline, stripes, shine and cheeks
 */
export function parts() {
  const q = (c) => `${f(c[0])} ${f(c[1])}`;
  const quadPath = ([a, c, b]) => `M${q(a)}Q${q(c)} ${q(b)}`;
  const polyPts = BASE.map(q).join(' ');
  const full = inner({ bg: 'none', scale: 1 });
  const defs = full.slice(0, full.indexOf('</defs>') + '</defs>'.length);
  const back =
    WINGS.map((w) => `<ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx + 9}" ry="${w.ry + 9}" transform="rotate(${w.rot} ${w.cx} ${w.cy})" fill="${rgb(DARK)}"/><ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx}" ry="${w.ry}" transform="rotate(${w.rot} ${w.cx} ${w.cy})" fill="#fff" fill-opacity="0.96"/>`).join('') +
    `<path d="${quadPath(ANT_L)}" fill="none" stroke="${rgb(DARK)}" stroke-width="12" stroke-linecap="round"/>` +
    `<path d="${quadPath(ANT_R)}" fill="none" stroke="${rgb(DARK)}" stroke-width="12" stroke-linecap="round"/>` +
    `<circle cx="${ANT_L[2][0]}" cy="${ANT_L[2][1]}" r="14" fill="${rgb(DARK)}"/><circle cx="${ANT_R[2][0]}" cy="${ANT_R[2][1]}" r="14" fill="${rgb(DARK)}"/>`;
  const body =
    `<polygon points="${polyPts}" fill="${rgb(DARK)}" stroke="${rgb(DARK)}" stroke-width="${2 * (ROUND + EDGE)}" stroke-linejoin="round"/>` +
    `<polygon points="${polyPts}" fill="url(#hxHoney)" stroke="url(#hxHoney)" stroke-width="${2 * ROUND}" stroke-linejoin="round"/>` +
    `<g clip-path="url(#hxClip)">` +
    BANDS.map(([a, b]) => `<rect x="60" y="${a}" width="392" height="${b - a}" fill="${rgb(DARK)}"/>`).join('') +
    `<ellipse cx="${GLINT.cx}" cy="${GLINT.cy}" rx="${GLINT.rx}" ry="${GLINT.ry}" transform="rotate(${GLINT.rot} ${GLINT.cx} ${GLINT.cy})" fill="#fff" fill-opacity="0.3"/>` +
    `</g>` +
    CHEEKS.map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="15" fill="${rgb(CHEEK)}" fill-opacity="0.55"/>`).join('');
  return { defs, back, body };
}
