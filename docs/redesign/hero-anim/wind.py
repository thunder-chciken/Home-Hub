"""Breeze. Every motion repeats a whole number of times in the loop, so the last frame flows into the first."""
import cv2, numpy as np
from scene import W, H, N, TAU, foliage, soft

def tile_noise(seed, scale):
    """Smooth noise that wraps left to right."""
    r = np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32)
    p = int(scale * 5)
    r = np.concatenate([r[:, -p:], r, r[:, :p]], 1)
    r = soft(r, scale)[:, p:-p]
    return r / r.std()

class Wind:
    def __init__(self, img):
        self.img = img; self.m = foliage(img) * self.clear_of_house()
        self.gust = tile_noise(1, 90); self.a = tile_noise(2, 13); self.b = tile_noise(3, 11); self.c = tile_noise(4, 28)
        self.gx, self.gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
        self.tall = np.clip((560 - self.gy) / 460, .15, 1)
        self.phase = self.gx * TAU / 900
        aw = np.zeros((H, W), np.float32); aw[388:416, 108:396] = 1
        self.awn = soft(aw, 4) * (self.gx / 14)
        self.awm = soft(aw, 4)
        # small nods and leans: head x, head y, reach, amount, cycles per loop, phase
        self.people = [(205, 505, 26, 1.5, 5, 0), (267, 516, 26, 1.7, 6, 2), (342, 492, 20, 1.1, 5, 1), (373, 492, 20, 1.2, 4, 3),
                       (555, 478, 30, 1.6, 3, 1), (589, 498, 30, 1.7, 4, 4), (1673, 455, 32, 2.0, 4, 2), (1800, 470, 24, 1.7, 6, 5), (1868, 472, 30, 2.0, 5, 0)]

    @staticmethod
    def clear_of_house():
        """Fade the breeze out where leaves touch the roof line, so straight edges stay straight."""
        solid = np.ones((H, W), np.uint8)
        cv2.fillPoly(solid, [np.int32([(1085, 150), (1356, 148), (1392, 325), (1412, 345), (1405, 362), (1345, 350), (1345, 470), (1240, 470), (1240, 230)])], 0)
        cv2.fillPoly(solid, [np.int32([(1595, 390), (1690, 262), (1770, 262), (1835, 330), (1835, 370), (1600, 520)])], 0)
        cv2.fillPoly(solid, [np.int32([(270, 200), (300, 190), (400, 195), (400, 290), (335, 290), (335, 245), (100, 190)])], 0)
        keep = np.clip((cv2.distanceTransform(solid, cv2.DIST_L2, 5) - 3) / 30, 0, 1)
        ferns = np.zeros((H, W), np.float32)
        for x, y in ((811, 395), (1014, 400), (1290, 395)): cv2.ellipse(ferns, (x, y), (48, 42), 0, 0, 360, 1, -1)
        return np.maximum(keep, .55 * soft(ferns, 5))

    def frame(self, f):
        t = f / N * TAU
        roll = lambda n, k: np.roll(n, int(round(k * W * f / N)), 1)
        g = 1 + .45 * np.clip(roll(self.gust, 1), -1.6, 2)
        sway = np.sin(5 * t - self.phase) + .5 * np.sin(8 * t - 1.7 * self.phase + 1)
        dx = self.m * g * (2.6 * self.tall * sway + 1.7 * roll(self.a, 1) + 1.5 * roll(self.c, 1))
        dy = self.m * g * (1.3 * roll(self.b, 1) + .8 * np.sin(6 * t - self.phase) * self.tall)
        dy += self.awm * 1.5 * np.sin(self.awn * .8 - 14 * t)
        for x, y, r, a, k, p in self.people:
            x0, x1, y0, y1 = max(0, x - 3 * r), min(W, x + 3 * r), max(0, y - 3 * r), min(H, y + 3 * r)
            w = np.exp(-(((self.gx[y0:y1, x0:x1] - x) / r) ** 2 + ((self.gy[y0:y1, x0:x1] - y) / (r * 1.1)) ** 2))
            dx[y0:y1, x0:x1] += w * a * (np.sin(k * t + p) + .4 * np.sin((2 * k + 1) * t + p))
            dy[y0:y1, x0:x1] += w * a * .6 * np.sin((k + 2) * t + p)
        return cv2.remap(self.img, self.gx + dx.astype(np.float32), self.gy + dy.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
