/**
 * Removes the flat light-blue backdrop of RepDB illustrations so the app can
 * show them on its own paper colour (RepDB Free Tier License, term 4:
 * "Images may be resized, cropped, or recolored for in-app use"; the result
 * stays inside the app bundle, term 3). Deterministic pixel maths only: no
 * generative model is involved (term 5).
 *
 * Method: the backdrop colour is the median of the border pixels. A pixel is
 * "backdrop" when it has the backdrop's hue and is the same or darker (the
 * floor shadow is the backdrop, darkened). Backdrop pixels connected to the
 * border become transparent; darkened ones become a neutral shadow whose
 * opacity is how much darker they are. The figure is outlined, so the flood
 * stops at its contour. Edge pixels that mix backdrop and outline get their
 * backdrop share removed, so no blue halo is left.
 */

/** Smallest enclosed backdrop region removed, in pixels (small highlights stay). */
const MIN_POCKET = 60;

const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** @param {Uint8Array|Buffer} rgba  @returns {Uint8ClampedArray} */
export function knockOutBackground(rgba, width, height) {
  const n = width * height;
  const border = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
  const bg = [0, 1, 2].map((c) => median(border.map((p) => rgba[p * 4 + c])));
  const bgSum = bg[0] + bg[1] + bg[2];

  // k: brightness relative to the backdrop; drift: how far the hue strays from it.
  const k = new Float32Array(n);
  const drift = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const r = rgba[p * 4];
    const g = rgba[p * 4 + 1];
    const b = rgba[p * 4 + 2];
    const kk = (r + g + b) / bgSum;
    k[p] = kk;
    drift[p] = Math.max(Math.abs(r / bg[0] - kk), Math.abs(g / bg[1] - kk), Math.abs(b / bg[2] - kk));
  }
  const isBackdrop = (p) => drift[p] < 0.06 && k[p] > 0.55 && k[p] < 1.08;

  const filled = new Uint8Array(n);
  const stack = [];
  for (const p of border) if (!filled[p] && isBackdrop(p)) {
    filled[p] = 1;
    stack.push(p);
  }
  while (stack.length) {
    const p = stack.pop();
    const x = p % width;
    const y = (p - x) / width;
    const next = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1];
    for (const q of next) if (q >= 0 && !filled[q] && isBackdrop(q)) {
      filled[q] = 1;
      stack.push(q);
    }
  }

  // Pockets of backdrop enclosed by the figure or the equipment (inside a
  // jump rope, between the uprights of a rack). They do not touch the border,
  // so take any sizeable region of near-exact backdrop colour as well.
  const isPocket = (p) => drift[p] < 0.035 && k[p] > 0.9 && k[p] < 1.06;
  const seen = new Uint8Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (filled[s0] || seen[s0] || !isPocket(s0)) continue;
    const region = [s0];
    seen[s0] = 1;
    for (let r = 0; r < region.length; r++) {
      const p = region[r];
      const x = p % width;
      const y = (p - x) / width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1])
        if (q >= 0 && !seen[q] && !filled[q] && isPocket(q)) {
          seen[q] = 1;
          region.push(q);
        }
    }
    if (region.length >= MIN_POCKET) for (const p of region) filled[p] = 1;
  }

  const out = new Uint8ClampedArray(rgba.length);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (filled[p]) {
      // Shadow: same hue, darker. Keep only the darkening, as a neutral tone.
      const a = Math.max(0, Math.min(1, 1 - k[p]));
      out[i] = 40;
      out[i + 1] = 32;
      out[i + 2] = 28;
      out[i + 3] = a < 0.04 ? 0 : Math.round(a * 255);
      continue;
    }
    out[i] = rgba[i];
    out[i + 1] = rgba[i + 1];
    out[i + 2] = rgba[i + 2];
    out[i + 3] = rgba[i + 3] ?? 255;
  }

  // Contour pixels: a blend of backdrop and figure. Estimate the backdrop
  // share t from the darkest figure neighbour and unmix it.
  for (let p = 0; p < n; p++) {
    if (filled[p]) continue;
    const x = p % width;
    const y = (p - x) / width;
    let touches = false;
    for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1])
      if (q >= 0 && filled[q]) touches = true;
    if (!touches) continue;
    // Reference figure colour: the darkest non-backdrop pixel within 2 px.
    let ref = -1;
    let refSum = Infinity;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const q = yy * width + xx;
        if (filled[q]) continue;
        const s = rgba[q * 4] + rgba[q * 4 + 1] + rgba[q * 4 + 2];
        if (s < refSum) {
          refSum = s;
          ref = q;
        }
      }
    if (ref < 0 || ref === p) continue;
    const i = p * 4;
    const pixSum = rgba[i] + rgba[i + 1] + rgba[i + 2];
    // pix = t·bg + (1−t)·ref  →  t from brightness.
    const t = Math.max(0, Math.min(1, (pixSum - refSum) / Math.max(1, bgSum - refSum)));
    if (t < 0.05) continue;
    const alpha = 1 - t;
    out[i + 3] = Math.round(alpha * 255);
    for (let c = 0; c < 3; c++) out[i + c] = alpha > 0.02 ? (rgba[i + c] - t * bg[c]) / alpha : rgba[ref * 4 + c];
  }
  return out;
}
