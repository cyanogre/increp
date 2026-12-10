#!/usr/bin/env python3
"""
Evens out colour drift between the frames of the owner's animated GIFs
(assets/illustrations/*.gif). Image generators repaint each frame, so flat
colours (fur, headband, mat) shift a few levels from frame to frame and the
loop flickers. This script:

  1. groups the opaque pixels of all frames into flat-colour clusters (k-means),
  2. moves every cluster in every frame to the cluster's mean across frames,
  3. saves all frames with ONE shared palette and no dithering.

Shapes and motion are untouched; only colour is aligned. Then regenerate the
app copies with `npm run brand:illustrations`.

Run: python3 scripts/brand/harmonize-gifs.py [files…]   (needs Pillow + numpy)
"""
import glob
import os
import sys

import numpy as np
from PIL import Image

K = 28            # flat-colour clusters
MIN_PIXELS = 400  # ignore clusters that barely exist in a frame


def load_frames(path):
    im = Image.open(path)
    frames, durations = [], []
    for i in range(getattr(im, "n_frames", 1)):
        im.seek(i)
        frames.append(np.asarray(im.convert("RGBA"), dtype=np.float32))
        durations.append(im.info.get("duration", 400))
    return frames, durations


def kmeans(samples, k, iters=20, seed=7):
    rng = np.random.default_rng(seed)
    centres = samples[rng.choice(len(samples), k, replace=False)]
    for _ in range(iters):
        labels = nearest(samples, centres)
        for c in range(k):
            members = samples[labels == c]
            if len(members):
                centres[c] = members.mean(axis=0)
    return centres


def nearest(px, centres):
    d = ((px[:, None, :] - centres[None, :, :]) ** 2).sum(axis=2)
    return d.argmin(axis=1)


def harmonize(path):
    frames, durations = load_frames(path)
    if len(frames) < 2:
        return None
    h, w = frames[0].shape[:2]
    opaque = [f[..., 3] > 127 for f in frames]
    rgb = [f[..., :3].reshape(-1, 3) for f in frames]
    masks = [m.reshape(-1) for m in opaque]

    pool = np.concatenate([r[m] for r, m in zip(rgb, masks)])
    rng = np.random.default_rng(1)
    sample = pool[rng.choice(len(pool), min(40000, len(pool)), replace=False)]
    centres = kmeans(sample, K)

    labels = [nearest(r, centres) for r in rgb]
    out = [r.copy() for r in rgb]
    for c in range(K):
        means, counts = [], []
        for r, l, m in zip(rgb, labels, masks):
            sel = (l == c) & m
            counts.append(sel.sum())
            means.append(r[sel].mean(axis=0) if sel.any() else None)
        valid = [(mu, n) for mu, n in zip(means, counts) if n >= MIN_PIXELS]
        if len(valid) < 2:
            continue
        target = sum(mu * n for mu, n in valid) / sum(n for _, n in valid)
        for i, (l, m) in enumerate(zip(labels, masks)):
            if counts[i] >= MIN_PIXELS:
                sel = (l == c) & m
                out[i][sel] += target - means[i]

    images = []
    for o, m in zip(out, masks):
        arr = np.clip(o, 0, 255).reshape(h, w, 3).astype(np.uint8)
        alpha = np.where(m.reshape(h, w), 255, 0).astype(np.uint8)
        images.append(Image.fromarray(np.dstack([arr, alpha]), "RGBA"))

    # One palette for every frame: quantize a strip of all frames together (255 colours + transparency).
    strip = Image.new("RGB", (w * len(images), h))
    for i, im in enumerate(images):
        strip.paste(im.convert("RGB"), (i * w, 0), im)
    palette_img = strip.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = palette_img.getpalette()[: 255 * 3]
    ref = Image.new("P", (1, 1))
    ref.putpalette([0, 0, 0] + pal)  # index 0 = transparent

    out_frames = []
    for im in images:
        q = im.convert("RGB").quantize(palette=ref, dither=Image.Dither.NONE)
        a = np.asarray(q).copy()
        a[a == 0] = 1  # opaque pixels never take the transparent slot
        a[np.asarray(im)[..., 3] < 128] = 0
        f = Image.fromarray(a, "P")
        f.putpalette([0, 0, 0] + pal)
        out_frames.append(f)

    before = drift(frames)
    out_frames[0].save(path, save_all=True, append_images=out_frames[1:], duration=durations, loop=0,
                       transparency=0, disposal=2, optimize=False)
    after = drift(load_frames(path)[0])
    return before, after


def drift(frames):
    """Mean colour difference of each flat region between frames (lower = steadier)."""
    a, b = frames[0], frames[1]
    m = (a[..., 3] > 127) & (b[..., 3] > 127)
    pa, pb = a[..., :3][m], b[..., :3][m]
    centres = kmeans(np.concatenate([pa, pb])[::50], 12, iters=10)
    la, lb = nearest(pa, centres), nearest(pb, centres)
    diffs = [np.abs(pa[la == c].mean(0) - pb[lb == c].mean(0)).mean()
             for c in range(12) if (la == c).sum() > 400 and (lb == c).sum() > 400]
    return float(np.mean(diffs)) if diffs else 0.0


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "illustrations")
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(root, "*.gif")))
    for f in files:
        res = harmonize(f)
        if res:
            print(f"{os.path.basename(f)}: colour drift {res[0]:.1f} → {res[1]:.1f}")
