"""People, the dog and the cars, cut from Codex's green-screen sheets."""
import cv2, numpy as np
from scene import W, H, N, FPS, load, soft

def key(bgr):
    """Green screen to premultiplied BGRA, 0..1, with the green spill taken off the edges."""
    f = bgr.astype(np.float32) / 255; b, g, r = cv2.split(f)
    a = 1 - np.clip((g - np.maximum(r, b) - .06) / .40, 0, 1)
    a = np.clip((a - .12) / .80, 0, 1)
    g = np.minimum(g, np.maximum(r, b) * 1.02 + .01)
    return cv2.merge([b * a, g * a, r * a, a])

def biggest(p, keep=.02):
    n, lab, st, _ = cv2.connectedComponentsWithStats((p[..., 3] > .3).astype(np.uint8))
    if n < 3: return p
    big = st[1:, 4].max(); ok = np.isin(lab, [i for i in range(1, n) if st[i, 4] > keep * big]).astype(np.uint8)
    return p * cv2.dilate(ok, np.ones((5, 5), np.uint8))[..., None]

def between(a, b, k):
    """Pose part-way from a to b, following the limbs instead of cross-fading them."""
    ga, gb = [np.clip((p[..., :3].mean(2) + (1 - p[..., 3]) * .9) * 255, 0, 255).astype(np.uint8) for p in (a, b)]
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    ab, ba = d.calc(ga, gb, None), d.calc(gb, ga, None)
    F = np.float32; y, x = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32)
    A = cv2.remap(a, x - ab[..., 0] * F(k), y - ab[..., 1] * F(k), cv2.INTER_LINEAR)
    B = cv2.remap(b, x - ba[..., 0] * F(1 - k), y - ba[..., 1] * F(1 - k), cv2.INTER_LINEAR)
    m = A * (1 - k) + B * k; al = m[..., 3:]
    return m / np.maximum(al, 1e-3) * np.clip((al - .3) / .45, 0, 1)  # no see-through paws

def cycle(name, height, ground, steps=40, pin=(0, .4), points=None):
    """8 poses to a smooth walk of `steps` frames. The `pin` band of the body is held steady.
    `points` (one per pose, in cell pixels) come back measured from the bottom centre."""
    sheet = load("sprites/" + name); h, w = sheet.shape[:2]; poses = []
    for i in range(8):
        c = biggest(key(sheet[h // 2 * (i // 4):h // 2 * (i // 4 + 1), w // 4 * (i % 4):w // 4 * (i % 4 + 1)]))
        ys, _ = np.where(c[..., 3] > .5); poses.append((c, ys.min()))
    s = height / (ground - np.median([p[1] for p in poses])); CW, CH = int(height * 2.4), int(height * 1.25); out, pts = [], []
    for i, (c, y0) in enumerate(poses):
        band = c[int(y0 + (ground - y0) * pin[0]):int(y0 + (ground - y0) * pin[1]), :, 3]
        cx = (band.sum(0) * np.arange(band.shape[1])).sum() / band.sum()
        out.append(cv2.warpAffine(soft(c, max(.05, .38 / s)), np.float32([[s, 0, CW / 2 - cx * s], [0, s, CH - 6 - ground * s]]), (CW, CH)))
        if points: pts.append(((points[i][0] - cx) * s, (points[i][1] - ground) * s))
    k = np.arange(steps) * 8 / steps
    frames = [between(out[int(j)], out[(int(j) + 1) % 8], j % 1) if j % 1 else out[int(j)] for j in k]
    if not points: return frames
    return frames, [np.array(pts[int(j)]) * (1 - j % 1) + np.array(pts[(int(j) + 1) % 8]) * (j % 1) for j in k]

def put(dst, spr, x, y, hide=None):
    """Lay a premultiplied sprite with its bottom centre at x, y (part pixels allowed)."""
    h, w = spr.shape[:2]; fx, fy = x - w / 2, y - h + 6; ix, iy = int(np.floor(fx)), int(np.floor(fy))
    if ix > W or ix + w < -1: return
    spr = cv2.warpAffine(spr, np.float32([[1, 0, fx - ix], [0, 1, fy - iy]]), (w + 1, h + 1)); h += 1; w += 1
    x0, x1, y0, y1 = max(ix, 0), min(ix + w, W), max(iy, 0), min(iy + h, H)
    if x0 >= x1 or y0 >= y1: return
    s = spr[y0 - iy:y1 - iy, x0 - ix:x1 - ix]
    if hide is not None: s = s * (1 - hide[y0:y1, x0:x1, None])
    dst[y0:y1, x0:x1] = dst[y0:y1, x0:x1] * (1 - s[..., 3:]) + s[..., :3]

def shade(dst, x, y, rx, ry, k, hide=None):
    """Soft contact shadow."""
    x0, x1, y0, y1 = [int(v) for v in (max(0, x - 2 * rx), min(W, x + 2 * rx), max(0, y - 3 * ry), min(H, y + 3 * ry))]
    if x0 >= x1 or y0 >= y1: return
    Y, X = np.mgrid[y0:y1, x0:x1]; m = k * np.exp(-(np.abs((X - x) / rx) ** 4 + ((Y - y) / ry) ** 2))
    if hide is not None: m = m * (1 - hide[y0:y1, x0:x1])
    dst[y0:y1, x0:x1] *= (1 - m)[..., None]

class Car:
    def __init__(self, name, width, ground, wheels, radius):
        c = biggest(key(load("sprites/" + name))); _, xs = np.where(c[..., 3] > .5); x0 = xs.min(); s = width / (xs.max() - x0)
        self.w, self.h = int(width) + 24, int(ground * s) + 8
        self.img = cv2.warpAffine(soft(c, .38 / s), np.float32([[s, 0, 12 - x0 * s], [0, s, self.h - 6 - ground * s]]), (self.w, self.h))
        self.wheels = [((x - x0) * s + 12, (y - ground) * s + self.h - 6) for x, y in wheels]; self.r = radius * s
        Y, X = np.mgrid[:self.h, :self.w]
        self.disc = [np.clip(self.r * .9 - np.hypot(X - x, Y - y) + .5, 0, 1)[..., None] for x, y in self.wheels]
    def at(self, dist, per_frame):
        im = self.img.copy()
        for (x, y), m in zip(self.wheels, self.disc):
            turn = sum(cv2.warpAffine(self.img, cv2.getRotationMatrix2D((x, y), -np.degrees((dist + per_frame * k) / self.r), 1), (self.w, self.h)) for k in (-.2, 0, .2)) / 3
            im = im * (1 - m) + turn * m
        return cv2.blur(im, (max(1, int(abs(per_frame) * .4)) | 1, 1))
