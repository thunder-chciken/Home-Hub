"""Turns Grok's take into the hero loop, with a blue sky, slowly drifting clouds and passing birds behind the trees.

python build_loop.py                 render the videos and the poster
python build_loop.py --still o.jpg 40 150 260    a sheet of single frames
"""
import cv2, numpy as np, subprocess, sys
OUT = "../../../public/home/"
W, H, FPS, N, K = 1920, 1088, 24, 361, 16      # K = frames where the end melts into the start
L = N - K                                      # loop length in frames
SKY_H = 640                                    # sky never reaches below this line

# ---- where sky can be: everything above the rooftops (buildings never move)
ok_zone = np.zeros((H, W), np.uint8); ok_zone[:606] = 255
for poly in (
    [(95, 531), (320, 590), (320, 650), (0, 650), (0, 545), (95, 545)],                      # cafe
    [(250, 575), (292, 536), (420, 544), (420, 650), (250, 650)],                            # house behind, lamp globe
    [(745, 650), (800, 572), (838, 502), (882, 502), (960, 440), (972, 429), (985, 439), (1062, 501), (1275, 501), (1292, 580), (1312, 650)],  # cottage
    [(1480, 660), (1590, 602), (1617, 614), (1663, 603), (1730, 640), (1730, 660)],          # garage
):
    cv2.fillPoly(ok_zone, [np.int32(poly)], 0, cv2.LINE_AA)
ZONE = (cv2.GaussianBlur(ok_zone, (3, 3), 0)[:SKY_H].astype(np.float32) / 255)[..., None]

# ---- the sky picture, a little lighter so black type reads on it
DRIFT = 44                                     # pixels the clouds travel in one loop
src = cv2.imread("sky.jpg"); s = (W + 2 * DRIFT + 8) / src.shape[1]
src = cv2.resize(src, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
y0 = 330
SKY = src[y0:y0 + SKY_H].astype(np.float32)
SKY = 255 - (255 - SKY) * 0.86

# Each patch of cloud changes over at its own moment, so the clouds billow instead of showing a double edge.
_r = np.random.default_rng(7)
_n = sum(cv2.resize(_r.random((SKY_H // c + 2, W // c + 2)).astype(np.float32), (W, SKY_H), interpolation=cv2.INTER_CUBIC) * k for c, k in ((150, 1.0), (64, 0.7), (26, 0.35)))
WHEN = (np.argsort(np.argsort(cv2.resize(_n, (W // 4, SKY_H // 4)).ravel())).reshape(SKY_H // 4, W // 4) / (W // 4 * (SKY_H // 4))).astype(np.float32)
WHEN = cv2.resize(WHEN, (W, SKY_H), interpolation=cv2.INTER_CUBIC).clip(0, 1)[..., None]
SOFT = 0.30

def sky(p):
    """p runs 0..1 over the loop. Two copies one drift apart change over, so the end meets the start."""
    def at(off):
        M = np.float32([[1, 0, off - DRIFT], [0, 1, 0]])
        return cv2.warpAffine(SKY, M, (W, SKY_H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    w = np.clip((p - WHEN * (1 - SOFT)) / SOFT, 0, 1); w = w * w * (3 - 2 * w)
    return at(DRIFT * p) * (1 - w) + at(DRIFT * (p - 1)) * w

# ---- birds: small, far away, flap a few beats and then glide
#        start s, seconds to cross, from x, to x, y, rise, size, beats/s, phase
BIRDS = [(0.7, 12.4, -60, 1990, 292, -52, 17, 2.5, 0.0), (0.9, 12.5, -110, 1960, 322, -50, 14, 2.7, 1.9), (0.6, 12.8, -150, 1960, 268, -46, 14, 2.6, 3.6),
         (1.0, 12.8, -210, 1960, 340, -60, 13, 2.8, 0.9), (0.8, 13.0, -240, 1970, 250, -40, 12, 2.75, 4.6),
         (2.4, 11.0, 1980, -60, 196, 34, 11, 2.9, 2.2), (2.7, 11.0, 2030, -60, 214, 30, 10, 3.0, 5.0)]
SS = 4
def birds(img, t):
    for t0, dur, xa, xb, y, rise, size, bps, ph in BIRDS:
        q = (t - t0) / dur
        if not 0 <= q <= 1: continue
        x = xa + (xb - xa) * q; yy = y + rise * q + 7 * np.sin(q * 9 + ph)
        glide = np.clip(1.6 * np.sin(t * 0.95 + ph) + 0.75, 0, 1)            # 1 = flapping, 0 = gliding
        a = np.sin(2 * np.pi * bps * t + ph) * glide + 0.28 * (1 - glide)     # wing angle
        b = np.sin(2 * np.pi * bps * t + ph - 0.9) * glide                    # tips trail behind
        yy -= a * size * 0.10
        r = int(size * 1.7) + 3; cx, cy = int(np.floor(x)), int(np.floor(yy))
        if cx - r < 0 or cx + r >= W or cy - r < 0: 
            if cx + r < 0 or cx - r >= W: continue
        m = np.zeros((2 * r * SS, 2 * r * SS), np.uint8)
        o = np.array([(x - cx + r) * SS, (yy - cy + r) * SS]); u = size * SS; d = 1 if xb > xa else -1
        P = lambda *q: np.int32([o + np.array(v) * u for v in q])
        for sd, reach in ((1, 1.0), (-1, 0.86)):                              # near and far wing
            ex, ey = sd * 0.52 * reach, -0.40 * a - 0.10
            tx, ty = sd * 1.12 * reach, ey - 0.42 * b + 0.10
            cv2.fillPoly(m, [P((d * 0.20, 0.0), (ex + d * 0.10, ey - 0.03), (tx - d * 0.10, ty), (ex - d * 0.12, ey + 0.13), (-d * 0.20, 0.07))], 255, cv2.LINE_AA)
        cv2.ellipse(m, tuple(int(v) for v in o), (int(0.40 * u), int(0.105 * u)), -4 * d, 0, 360, 255, -1, cv2.LINE_AA)
        cv2.fillPoly(m, [P((-d * 0.30, -0.03), (-d * 0.62, 0.02), (-d * 0.58, 0.10), (-d * 0.28, 0.06))], 255, cv2.LINE_AA)
        m = cv2.resize(m, (2 * r, 2 * r), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255 * 0.80
        X0, Y0 = cx - r, cy - r; xa_, xb_ = max(X0, 0), min(X0 + 2 * r, W); ya_, yb_ = max(Y0, 0), min(Y0 + 2 * r, SKY_H)
        if xa_ >= xb_ or ya_ >= yb_: continue
        mm = m[ya_ - Y0:yb_ - Y0, xa_ - X0:xb_ - X0]
        img[ya_:yb_, xa_:xb_] = img[ya_:yb_, xa_:xb_] * (1 - mm) + np.float32([88, 66, 52]) * mm
    return img

# ---- a gentle breeze: only leaves and flowers move; buildings, lamp, tent and people stay put
#        box x0, y0, x1, y1, how far it sways (px)
PLANTS = [(0, 410, 312, 545, 1.8), (0, 440, 135, 800, 2.6), (362, 395, 868, 800, 3.4), (1035, 435, 1205, 505, 1.6), (1200, 430, 1525, 850, 3.0),
          (1450, 440, 1745, 625, 1.7), (1715, 425, 1920, 540, 1.7), (1690, 515, 1920, 770, 3.0),
          (715, 700, 805, 775, 1.5), (905, 690, 1000, 775, 1.5), (1175, 690, 1255, 775, 1.5),
          (760, 840, 925, 935, 2.0), (935, 865, 1060, 935, 2.0), (1190, 840, 1390, 940, 2.0), (995, 805, 1075, 862, 1.6), (1140, 782, 1225, 842, 1.6),
          (0, 872, 92, 938, 1.6), (605, 750, 692, 900, 1.6), (1305, 790, 1375, 880, 1.6)]
STILL = [[(362, 520), (424, 520), (424, 1010), (362, 1010)], [(396, 630), (464, 630), (464, 750), (396, 750)],                    # lamp, banner
         [(1620, 790), (1788, 676), (1920, 742), (1920, 800), (1620, 800)]]                                                        # tent

def plant_mask(plate):
    h, s, v = cv2.split(cv2.cvtColor(plate, cv2.COLOR_BGR2HSV))
    leaf = ((h > 24) & (h < 92) & (s > 70)) | ((h > 140) & (s > 60)) | ((h > 98) & (h < 128) & (s > 90) & (v > 90))
    amp = np.zeros((H, W), np.float32)
    white = np.zeros((H, W), bool); white[840:935, 760:925] = v[840:935, 760:925] > 150; white[840:940, 1190:1390] = v[840:940, 1190:1390] > 150
    for x0, y0, x1, y1, a in PLANTS:
        m = (leaf | white)[y0:y1, x0:x1].astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        m = cv2.dilate(m, np.ones((7, 7), np.uint8))
        amp[y0:y1, x0:x1] = np.maximum(amp[y0:y1, x0:x1], m * a)
    st = np.zeros((H, W), np.uint8)
    for p in STILL: cv2.fillPoly(st, [np.int32(p)], 1)
    amp = cv2.GaussianBlur(amp, (0, 0), 5)
    return amp * (1 - cv2.GaussianBlur(cv2.dilate(st, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 3))

YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
qx, qy = XX[::4, ::4], YY[::4, ::4]
AMP = PLATE = None

def breeze(f, i):
    """Whole-number cycles per loop, so the leaves are back where they began when it restarts."""
    p = 2 * np.pi * i / L
    gust = 0.72 + 0.28 * np.sin(2 * p - qx * 0.0042)                                                     # soft gusts roll left to right
    dx = gust * (0.62 * np.sin(5 * p - qx * 0.011 + qy * 0.004) + 0.22 * np.sin(8 * p - qx * 0.023 + qy * 0.017 + 1.3)
                 + 0.26 * np.sin(17 * p - qx * 0.115 + qy * 0.083)) + 0.14 * gust
    dy = gust * (0.16 * np.sin(5 * p - qx * 0.013 + 0.9) + 0.22 * np.sin(14 * p + qx * 0.097 + qy * 0.121 + 2.1))
    someone = cv2.absdiff(f, PLATE).max(2); someone = (cv2.blur(someone, (9, 9)) > 30).astype(np.uint8)
    someone = cv2.morphologyEx(someone, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); someone[:690] = 0       # walkers never reach above this line
    keep = AMP * (1 - cv2.blur(cv2.dilate(someone, np.ones((19, 19), np.uint8)).astype(np.float32), (13, 13)))
    dx, dy = (cv2.resize(d.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR) * keep for d in (dx, dy))
    return cv2.remap(f, XX - dx, YY - dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)

def finish(f, i):
    return add_sky(breeze(f, i), i)

def add_sky(f, i):
    """Swap the white behind the trees for sky: the share of white in each pixel is the share of sky."""
    top = f[:SKY_H].astype(np.float32)
    a = np.clip((top.min(2, keepdims=True) - 104) / (250 - 104), 0, 1) * ZONE
    bg = birds(sky(i / L), i / FPS)
    f = f.copy(); f[:SKY_H] = np.clip(top + a * (bg - 252), 0, 255).round().astype(np.uint8)
    return f

def frames():
    global AMP, PLATE
    c = cv2.VideoCapture("take3.mp4"); some = []; head = []
    for n in range(N):                                                       # a typical frame: whoever walks past drops out
        c.grab()
        if n % 40 == 20: some.append(c.retrieve()[1])
    PLATE = np.median(np.stack(some), 0).astype(np.uint8); AMP = plant_mask(PLATE)
    c = cv2.VideoCapture("take3.mp4")
    for n in range(N):
        f = c.read()[1]
        if n < K: head.append(f); continue
        i = n - K
        if n >= N - K:
            t = (n - (N - K) + 1) / (K + 1); t = t * t * (3 - 2 * t)
            f = cv2.addWeighted(f, 1 - t, head[n - (N - K)], t, 0)
        yield i, f

if __name__ == "__main__":
    if "--still" in sys.argv:
        want = [int(v) for v in sys.argv[3:]]; got = [finish(f, i) for i, f in frames() if i in want]
        cv2.imwrite(sys.argv[2], np.vstack(got), [1, 92]); sys.exit()
    from collections import deque
    from concurrent.futures import ThreadPoolExecutor
    # mbtree off + ipratio 1: the last frame is as sharp as the first, so the restart does not show
    x = ["-c:v", "libx264", "-preset", "slow", "-x264-params", "keyint=400:scenecut=0:ipratio=1.0:mbtree=0", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an"]
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        *x, "-crf", "28", OUT + "hero-sky.mp4", "-vf", "scale=1270:720:flags=lanczos", *x, "-crf", "31", OUT + "hero-sky-small.mp4"], stdin=subprocess.PIPE)
    def put(i, f):
        if i == 0: cv2.imwrite(OUT + "hero-sky-poster.webp", f, [cv2.IMWRITE_WEBP_QUALITY, 86])
        p.stdin.write(f.tobytes())
    cv2.setNumThreads(2)
    with ThreadPoolExecutor(5) as pool:
        q = deque()
        for i, f in frames():
            q.append((i, pool.submit(finish, f, i)))
            if len(q) >= 10: j, r = q.popleft(); put(j, r.result())
        for j, r in q: put(j, r.result())
    p.stdin.close(); p.wait()
