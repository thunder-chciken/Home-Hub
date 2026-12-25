"""Shared pieces of the hero loop: the street, what the wind moves, and what stands in front of walkers."""
import os
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, "..", "codex")
W, H, FPS, N = 2040, 770, 30, 600
TAU = 2 * np.pi

def load(name, flags=cv2.IMREAD_COLOR):
    im = cv2.imread(os.path.join(ART, name), flags)
    assert im is not None, name
    return im

def street():
    return load("street-clean.png")[:H, 1:1 + W]

def soft(m, s): return cv2.GaussianBlur(m, (0, 0), s)

def foliage(img):
    """0..1: leaves, flowers and ferns. Grass, lettering, cars and people are left out."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); h, s, v = cv2.split(hsv)
    green = (h > 22) & (h < 85) & (s > 70)
    pink = ((h > 160) | (h < 4)) & (s > 60) & (v > 150)
    m = (green | pink).astype(np.uint8)
    keep = np.zeros((H, W), np.uint8)
    for x0, y0, x1, y1 in [(0, 60, 150, 470), (90, 90, 335, 250), (335, 40, 925, 470), (1100, 80, 2040, 480), (640, 400, 780, 590),
                           (770, 340, 1060, 440), (1230, 340, 1340, 430), (780, 480, 1180, 612), (1270, 440, 1500, 612),
                           (1370, 240, 1640, 600), (0, 540, 95, 600), (1060, 470, 1140, 530), (1210, 450, 1300, 510), (1480, 450, 1640, 580)]:
        keep[y0:y1, x0:x1] = 1
    for x0, y0, x1, y1 in [(100, 270, 400, 420), (425, 290, 495, 412), (1590, 340, 2040, 480), (520, 460, 625, 640), (1360, 300, 1416, 372)]:
        keep[y0:y1, x0:x1] = 0
    m = m & keep
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    return soft(m.astype(np.float32), 4)

def grab(img, rect, sure=()):
    """Cut one object out of the street so walkers can pass behind it."""
    m = np.zeros((H, W), np.uint8); bg = np.zeros((1, 65)); fg = np.zeros((1, 65))
    cv2.grabCut(img, m, rect, bg, fg, 6, cv2.GC_INIT_WITH_RECT)
    for x0, y0, x1, y1 in sure: m[y0:y1, x0:x1] = cv2.GC_FGD
    cv2.grabCut(img, m, rect, bg, fg, 3, cv2.GC_INIT_WITH_MASK)
    out = ((m == 1) | (m == 3)).astype(np.uint8)
    out = cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(out)
    if n > 1: out = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    return soft(out.astype(np.float32), 0.8)

def fronts(img):
    truck = grab(img, (600, 545, 305, 158), [(640, 600, 870, 660), (700, 565, 790, 600)])
    lamp = grab(img, (376, 185, 78, 495), [(409, 300, 419, 640), (396, 625, 432, 668)])
    lamp[:, 440:] = 0
    return np.maximum(truck, lamp)
