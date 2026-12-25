"""Turns Grok's take into the seamless hero loop: the empty street at the end melts into the empty street at the start."""
import cv2, numpy as np, subprocess, sys
OUT = "../../../public/home/"
WHITE = np.clip(np.arange(256) * 255 / 252, 0, 255).round().astype(np.uint8)   # sky 252 -> the page's 255
c = cv2.VideoCapture("take3.mp4"); F = []
while True:
    ok, f = c.read()
    if not ok: break
    F.append(cv2.LUT(f[362:1088], WHITE))          # 1920x726: the street strip, minus the empty sky
N, K = len(F), int(sys.argv[1])    # K = frames of overlap
loop = F[K:N - K]
for i in range(K):
    t = (i + 1) / (K + 1); t = t * t * (3 - 2 * t)
    loop.append(cv2.addWeighted(F[N - K + i], 1 - t, F[i], t, 0))
if "--check" in sys.argv:
    e = lambda i: np.abs(F[i][420:680, :60].astype(int) - F[0][420:680, :60]).mean()
    print(N, "frames; left edge change:", [(i, round(e(i), 1)) for i in range(0, 27, 2)])
    r = lambda i: np.abs(F[i][420:680, 1860:].astype(int) - F[N - 1][420:680, 1860:]).mean()
    print("right edge change:", [(i, round(r(i), 1)) for i in range(300, N, 5)])
    d = [np.abs(loop[i][::3, ::3].astype(int) - loop[i - 1][::3, ::3]).mean() for i in range(len(loop))]
    print(len(loop), "out, %.2fs; mean step %.2f max %.2f join %.2f; blend max %.2f" % (len(loop) / 24, np.mean(d), max(d), d[0], max(d[-K:])))
    print("biggest steps at", np.argsort(d)[-5:] + K)
    print("sky", F[0][0].mean(0), "page white 255")
    sys.exit()
p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1920x726", "-r", "24", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-x264-params", "keyint=400:scenecut=0:ipratio=1.1", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", OUT + "hero-street.mp4",
    "-vf", "scale=1280:484:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-x264-params", "keyint=400:scenecut=0:ipratio=1.1", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", OUT + "hero-street-small.mp4"], stdin=subprocess.PIPE)
for f in loop: p.stdin.write(f.tobytes())
p.stdin.close(); p.wait()
cv2.imwrite(OUT + "hero-street-poster.webp", loop[0], [cv2.IMWRITE_WEBP_QUALITY, 88])
