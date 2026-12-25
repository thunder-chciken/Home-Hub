"""Home Hub hero loop: python render.py [--still out.jpg f f f] | [--out hero-loop.mp4 --poster hero-poster.webp]"""
import subprocess, sys
from multiprocessing import Pool
import cv2, numpy as np
from scene import W, H, FPS, N, street, fronts
from wind import Wind
from actors import cycle, put, shade, Car
from walk import Walker

COLLAR = [(354, 87), (353, 92), (353, 93), (353, 93), (354, 89), (356, 88), (356, 87), (358, 86)]
S = {}

def setup():
    cv2.setNumThreads(2); img = street()
    S.update(wind=Wind(img), hide=fronts(img), woman=Walker("woman", 172, 2330, 20), man=Walker("man", 180, 2280, 19),
             dog=cycle("dog-walk.png", 76, 299, pin=(.2, .7), points=COLLAR),
             red=Car("car-red.png", 470, 571, [(416, 462), (1374, 461)], 110), cream=Car("car-cream.png", 462, 592, [(316, 473), (1248, 477)], 116))

def lap(x, size):
    """Walkers circle a track wider than the picture, so the jump back is never seen."""
    return (x + 75) % size - 75

def leash(dst, a, b, hide):
    t = np.linspace(0, 1, 24); sag = 9 * np.sin(np.pi * t)
    p = np.stack([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + sag], 1)
    m = np.zeros((H, W), np.uint8); cv2.polylines(m, [np.round(p * 16).astype(np.int32)], False, 255, 2, cv2.LINE_AA, 4)
    m = (m / 255. * (1 - hide))[..., None].astype(np.float32); dst[:] = dst * (1 - m) + np.float32([.10, .17, .30]) * m

def car(dst, c, x, y, step, f):
    if abs(x - W / 2) > W / 2 + c.w / 2 + 10: return
    y = y + .5 * np.sin(f * .55)
    shade(dst, x, y - 1, c.w * .47, 9, .55)
    put(dst, c.at(x, step), x, y)

def frame(f):
    d = S["wind"].frame(f).astype(np.float32) / 255; hide = S["hide"]
    x = lap(2150 - 2280 * f / N, 2280); man, _ = S["man"].at(19 * f / N % 1)
    shade(d, x, 663, 40, 4, .36, hide); put(d, man[:, ::-1], x, 663, hide)
    x = lap(1492 + 2330 * f / N, 2330); wo, hand = S["woman"].at((20 * f / N + .02) % 1); dx = x - 108
    do, col = S["dog"]; j = int((26 * f / N + .3) % 1 * 40) % 40
    shade(d, dx, 671, 48, 4, .36, hide); shade(d, x, 672, 40, 4, .38, hide)
    put(d, do[j], dx, 671, hide)
    leash(d, (dx + col[j][0], 671 + col[j][1]), (x + hand[0], 672 + hand[1]), hide)
    put(d, wo, x, 672, hide)
    car(d, S["cream"], 2300 - 12.6 * (f - 345), 738, -12.6, f)
    car(d, S["red"], -260 + 13.2 * (f - 95), 754, 13.2, f)
    return np.clip(d * 255 + .5, 0, 255).astype(np.uint8)

if __name__ == "__main__":
    if sys.argv[1] == "--still":
        setup(); cv2.imwrite(sys.argv[2], np.vstack([frame(int(a)) for a in sys.argv[3:]]), [1, 92]); sys.exit()
    out, poster = sys.argv[2], sys.argv[4]
    ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", sys.argv[5] if len(sys.argv) > 5 else "25",
                           "-x264-params", "keyint=600:scenecut=0:ipratio=1.05:zones=560,579,b=1.6/580,599,b=2.6",  # one keyframe, extra bits at the end, so no quality pulse at the join
                           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-an", out], stdin=subprocess.PIPE)
    with Pool(6, setup) as pool:
        for i, im in enumerate(pool.imap(frame, range(N), 5)):
            if i == 0: cv2.imwrite(poster, im, [cv2.IMWRITE_WEBP_QUALITY, 88])
            ff.stdin.write(im.tobytes())
    ff.stdin.close(); sys.exit(ff.wait())
