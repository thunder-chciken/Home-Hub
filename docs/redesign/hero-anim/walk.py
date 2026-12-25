"""Jointed walkers. The legs are cut from one clean standing leg and solved from the foot up,
so a planted shoe stays exactly where it was put while the body passes over it."""
import cv2, numpy as np
from scene import load, soft
from actors import key
SS = 2  # draw large, then shrink, for clean edges

def poly(shape, pts, circles=(), feather=1.0):
    m = np.zeros(shape, np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255)
    for x, y, r in circles: cv2.circle(m, (int(x), int(y)), int(r), 255, -1)
    return soft(m.astype(np.float32) / 255, feather)[..., None]

def cell(sheet, i): return key(sheet[528 * (i // 4):528 * (i // 4 + 1), 384 * (i % 4):384 * (i % 4 + 1)])

def rot(p, a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); return np.array([p[0] * c - p[1] * s, p[0] * s + p[1] * c])

class Walker:
    def __init__(self, kind, height, lap, cycles):
        w = kind == "woman"; sheet = load(f"sprites/{kind}-walk.png"); leg = cell(sheet, 2); sh = leg.shape[:2]
        self.s = s = height / 472; self.D = lap / cycles / s
        J = dict(hip=(200, 268), knee=(200, 362), ankle=(188, 468), heel=(174, 497), ball=(226, 497)) if w else dict(hip=(183, 262), knee=(183, 362), ankle=(172, 466), heel=(150, 498), ball=(214, 498))
        self.J = {k: np.array(v, float) for k, v in J.items()}
        if w:
            thigh = poly(sh, [(176, 262), (222, 262), (226, 290), (221, 330), (217, 366), (182, 366), (179, 300)], [(200, 362, 18), (200, 270, 22)])
            shin = poly(sh, [(182, 354), (217, 354), (212, 385), (207, 410), (204, 440), (205, 473), (172, 473), (174, 440), (180, 400)], [(200, 362, 18)])
            foot = poly(sh, [(168, 463), (207, 463), (216, 474), (248, 486), (248, 501), (168, 501)])
            up = leg; m = np.zeros(sh, np.float32); m[:258] = 1
            Y = np.arange(sh[0], dtype=np.float32)[:, None]; m[:, 166:226] = np.maximum(m, np.clip((288 - Y) / 26, 0, 1))[:, 166:226] * (Y < 288)
            m[258:294, :166] = 1; bag = poly(sh, [(214, 225), (292, 262), (264, 296), (226, 292)], feather=.7)[..., 0]
            self.up = up * np.maximum(m, bag)[..., None]; self.uphip = np.array([200., 268]); self.arm = None; self.hand = np.array([143., 277])
        else:
            thigh = poly(sh, [(153, 262), (217, 262), (216, 290), (208, 325), (205, 366), (161, 366), (157, 310)], [(183, 362, 22), (184, 266, 31)])
            shin = poly(sh, [(161, 352), (205, 352), (203, 370), (198, 400), (193, 430), (195, 475), (151, 475), (153, 430), (158, 390)], [(183, 362, 22)])
            foot = poly(sh, [(144, 467), (198, 467), (216, 478), (240, 490), (240, 502), (144, 502)])
            a, b = cell(sheet, 0), cell(sheet, 4)
            armp = [(162, 108), (146, 128), (137, 155), (132, 178), (122, 200), (114, 235), (104, 262), (82, 285), (86, 316), (108, 316), (130, 285), (134, 262), (152, 226), (161, 200), (171, 191), (183, 166), (191, 142), (186, 120), (174, 107)]
            armm = poly(sh, armp, feather=1.2); self.arm = a * armm
            m = np.zeros(sh, np.float32); Y = np.arange(sh[0], dtype=np.float32)[:, None]; m[:] = np.clip((276 - Y) / 28, 0, 1)
            back = np.zeros(sh, np.uint8); cv2.fillPoly(back, [np.int32([(140, 100), (192, 100), (192, 145), (184, 172), (176, 178), (176, 232), (140, 232)])], 1)
            fill = cv2.warpAffine(b, np.float32([[1, 0, -2], [0, 1, 0]]), sh[::-1]) * back[..., None].astype(np.float32)
            t = a * (1 - np.clip(armm * 1.6, 0, 1)); self.up = (t + fill * (1 - t[..., 3:])) * m[..., None]
            self.uphip = np.array([186., 262]); self.hand = None
        self.parts = [(leg * p) for p in (thigh, shin, foot)]
        k = max(.05, .38 / (s * SS)); self.parts = [soft(p, k) for p in self.parts]; self.up = soft(self.up, k)
        if self.arm is not None: self.arm = soft(self.arm, k)
        self.CW, self.CH = int(height * 1.7), int(height * 1.2)
        self.frames = [self.draw(i / 60) for i in range(60)]

    def foot(self, p):
        """Ankle position (x from the hip, y from the ground) and shoe pitch at phase p of the stride."""
        J, D = self.J, self.D; ank = J["ankle"] - (J["ankle"][0], J["heel"][1])
        heel, ball = J["heel"] - (J["ankle"][0], J["heel"][1]), J["ball"] - (J["ankle"][0], J["heel"][1])
        ease = lambda u: u * u * (3 - 2 * u)
        def stance(q):
            base = np.array([D * (.3 - q), 0.])
            if q < .1: a, piv = -20 * (1 - ease(q / .1)), heel
            elif q < .33: a, piv = 0, heel
            else: a, piv = 48 * ((q - .33) / .27) ** 1.7, ball
            return base + piv + rot(ank - piv, a), a
        if p < .6: return stance(p)
        u = (p - .6) / .4; (p0, a0), (p1, a1) = stance(.5999), stance(0)
        v = np.array([-D * .4, 0]); h = lambda a, b, c, d: a * (2 * u**3 - 3 * u**2 + 1) + c * (u**3 - 2 * u**2 + u) + b * (3 * u**2 - 2 * u**3) + d * (u**3 - u**2)
        q = h(p0, p1, v * .8, v * .5); q[1] -= 20 * np.sin(np.pi * u) ** 1.3
        return q, a0 + (a1 - a0) * ease(min(1, u * 1.25))

    def draw(self, ph):
        s, J = self.s * SS, self.J; can = np.zeros((self.CH * SS, self.CW * SS, 4), np.float32); ox, oy = self.CW * SS / 2, (self.CH - 6) * SS
        L1, L2 = np.hypot(*(J["knee"] - J["hip"])), np.hypot(*(J["ankle"] - J["knee"]))
        reach = lambda p: (lambda q: -q[0][1] + np.sqrt(max(0, ((L1 + L2) * .997) ** 2 - q[0][0] ** 2)))(self.foot(p % 1))
        want = J["heel"][1] - J["hip"][1] - 6 - 8 * np.cos(4 * np.pi * (ph - .03)); hy = want
        for p in (ph, ph + .5):
            if p % 1 < .56: hy = min(hy, reach(p))
        def lay(img, src, dst, ang, shade=1.):
            c, n = np.cos(np.radians(ang)) * s, np.sin(np.radians(ang)) * s
            M = np.float32([[c, -n, ox + dst[0] * s - (c * src[0] - n * src[1])], [n, c, oy + dst[1] * s - (n * src[0] + c * src[1])]])
            w = cv2.warpAffine(img, M, (can.shape[1], can.shape[0]), flags=cv2.INTER_LINEAR)
            if shade != 1: w[..., :3] *= shade
            can[:] = can * (1 - w[..., 3:]) + w
        for off, tone, dx in ((.5, .74, 5), (0, 1, 0)):
            q, pitch = self.foot((ph + off) % 1); hip = np.array([dx, -hy]); ank = q + (dx, 0)
            d = ank - hip; r = min(np.hypot(*d), (L1 + L2) * .999); base = np.arctan2(d[0], d[1])
            bend = np.arccos(np.clip((L1**2 + r**2 - L2**2) / (2 * L1 * r), -1, 1)); a1 = base + bend
            knee = hip + L1 * np.array([np.sin(a1), np.cos(a1)]); e = ank - knee; a2 = np.arctan2(e[0], e[1])
            r1 = np.arctan2(*(J["knee"] - J["hip"])); r2 = np.arctan2(*(J["ankle"] - J["knee"]))
            lay(self.parts[2], J["ankle"], ank, pitch, tone); lay(self.parts[1], J["knee"], knee, -np.degrees(a2 - r2), tone); lay(self.parts[0], J["hip"], hip, -np.degrees(a1 - r1), tone)
        lean = 1.2 + .7 * np.sin(4 * np.pi * ph); lay(self.up, self.uphip, (0, -hy), lean)
        if self.arm is not None:
            sh = np.array([176., 128]); lay(self.arm, sh, np.array([0, -hy]) + rot(sh - self.uphip, lean), -(24 - 22 * np.cos(2 * np.pi * (ph - .03))))
        out = cv2.resize(can, (self.CW, self.CH), interpolation=cv2.INTER_AREA)
        if self.hand is None: return out, None
        return out, (np.array([0, -hy]) + rot(self.hand - self.uphip, lean)) * self.s

    def at(self, phase): return self.frames[int(round(phase * 60)) % 60]
