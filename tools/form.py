"""The two mannequins, sculpted as smooth forms rather than taken from a scan.

Each body is one continuous surface: a trunk, legs, arms, neck and head, each a tube whose outline is
drawn in the tables below, melted together with rounded volumes for the bust or chest and the seat.
The library's mesh is only the net that is drawn tight over that surface; its hands and feet are kept.
Every slider changes the same tables, so a changed body is as smooth as the plain one.

Everything here is in centimetres on a figure 172 tall. x is to the side, y up, z forward. The arms are
held out by LOWER, which is how sleeves are cut; along an arm, `s` runs from the shoulder to the wrist.
"""
from concurrent.futures import ProcessPoolExecutor

import numpy as np

TALL = 172.0

# Trunk, by height: half the width, how far forward the front comes, how far back the back goes.
TRUNK = {
    "female": [(92, 15.7, 10.4, -5.6), (96, 14.6, 11.3, -4.9), (101, 12.7, 11.5, -3.5), (106, 11.0, 11.1, -2.1), (110.5, 10.0, 10.7, -1.6), (114.5, 10.1, 10.8, -1.9),
               (119, 10.9, 11.4, -3.1), (124, 12.2, 11.9, -4.7), (129, 12.8, 11.3, -6.0), (134, 12.5, 10.0, -6.5), (138, 10.5, 8.1, -6.0), (141, 6.9, 6.0, -4.9), (144, 3.4, 3.2, -2.8)],
    "male": [(92, 14.6, 9.8, -6.0), (96, 14.2, 10.8, -5.1), (100, 13.6, 11.3, -4.1), (105, 12.8, 11.3, -3.4), (110, 12.9, 11.5, -3.3), (115, 14.0, 12.0, -3.9),
             (120, 15.5, 12.5, -5.3), (125, 16.7, 12.6, -6.9), (130, 17.1, 12.2, -8.2), (135, 15.9, 10.9, -8.6), (139, 13.1, 8.6, -7.7), (142.5, 8.6, 6.8, -5.8), (146, 4.6, 5.0, -3.4)],
}
# Leg, by height: inside edge, outside edge, front, back.
LEG = {
    "female": [(10, 4.1, 7.9, 5.5, -0.4), (14, 3.95, 8.05, 5.7, -0.2), (19, 3.5, 8.7, 6.2, -0.9), (25, 2.6, 10.0, 6.8, -2.5), (31, 1.9, 11.1, 7.4, -3.7), (37, 1.85, 11.4, 7.9, -3.8), (42, 2.2, 11.0, 8.4, -2.5),
               (47, 2.75, 10.6, 9.1, -0.9), (51, 2.7, 10.7, 9.7, -0.3), (56, 2.25, 11.6, 10.4, -0.7), (62, 1.45, 13.1, 11.2, -1.9), (70, 0.75, 14.9, 11.7, -3.2), (80, 0.45, 16.6, 11.5, -4.3), (90, 0.6, 16.4, 10.4, -5.0)],
    "male": [(10, 5.9, 10.8, 6.0, -0.8), (14, 5.7, 11.0, 6.2, -0.5), (19, 5.2, 11.7, 6.7, -1.2), (25, 4.5, 12.6, 7.2, -2.6), (31, 3.6, 13.7, 7.8, -4.0), (37, 3.1, 14.5, 8.4, -4.7), (42, 3.6, 13.9, 8.9, -3.6),
             (47, 4.3, 13.1, 9.6, -1.7), (51, 4.3, 13.1, 10.2, -0.9), (56, 3.7, 13.9, 11.0, -1.3), (62, 2.5, 15.5, 11.9, -2.8), (70, 1.3, 17.0, 12.5, -4.2), (80, 0.8, 17.0, 11.9, -5.1), (90, 0.8, 15.3, 10.1, -5.4)],
}
# Arm, by distance from the shoulder: middle (out, forward), then reach outwards, inwards, forward, back.
ARM = {
    "female": [(0, 0.2, 0.0, 3.7, 4.2, 4.1, 4.3), (5, 0.4, -0.6, 3.6, 3.8, 3.9, 4.0), (10, 0.6, -1.2, 3.2, 3.4, 3.6, 3.7), (15, 0.8, -1.6, 2.9, 3.1, 3.4, 3.4), (20, 0.9, -1.9, 2.7, 2.8, 3.1, 3.1),
               (25, 1.0, -2.0, 2.6, 2.6, 2.7, 2.9), (29, 0.9, -1.8, 2.9, 2.6, 2.9, 2.9), (34, 0.6, -1.4, 2.6, 2.4, 2.7, 2.6), (40, 0.2, -0.7, 2.0, 1.9, 2.2, 2.2), (47.5, -0.3, 0.1, 1.65, 1.6, 2.15, 2.15)],
    "male": [(0, 0.2, 0.0, 5.0, 5.0, 5.2, 5.4), (5, 0.5, -0.6, 5.1, 4.7, 5.1, 5.3), (10, 0.7, -1.2, 4.5, 4.5, 4.8, 5.0), (15, 0.8, -1.7, 4.0, 4.2, 4.6, 4.6), (20, 0.9, -2.0, 3.6, 3.8, 4.1, 4.1),
             (26, 1.0, -2.1, 3.5, 3.4, 3.4, 3.6), (30.5, 0.9, -1.9, 3.9, 3.5, 3.6, 3.6), (36, 0.6, -1.3, 3.6, 3.2, 3.4, 3.3), (43, 0.2, -0.5, 2.7, 2.5, 2.8, 2.8), (50.5, -0.3, 0.3, 2.15, 2.0, 2.75, 2.75)],
}
# Neck, by height: middle forward, half width, half depth.
NECK = {
    "female": [(138, -0.7, 5.3, 4.4), (142, -0.1, 4.3, 4.1), (146, 0.9, 3.85, 3.9), (150, 2.0, 3.75, 4.0), (156, 3.3, 4.0, 4.4)],
    "male": [(139, -1.2, 6.5, 5.7), (143, -0.6, 5.9, 5.4), (147, 0.5, 5.3, 5.2), (151, 1.7, 5.1, 5.3), (157, 3.0, 5.4, 5.6)],
}
# Head, drawn as two outlines round a middle point: from the side (forward, up), all the way round, and
# straight across it (out, up), from crown to under the jaw. How square it is between the two comes last.
HEAD = {
    "female": ((161, 3.2), [(3.2, 172), (6.9, 170.8), (9.5, 168.2), (10.9, 164.8), (11.5, 161), (11.7, 157.5), (11.6, 154.8), (10.9, 152.7), (9.0, 151.5), (3.2, 153.6),
                            (-1.2, 154.6), (-4.2, 156.6), (-5.8, 160), (-6.2, 163.5), (-5.0, 167.6), (-1.6, 170.9)],
               [(0, 172), (3.5, 170.9), (5.8, 168.1), (6.75, 164.6), (6.7, 161.4), (6.0, 158.0), (4.6, 155.3), (2.6, 153.9), (0, 153.4)], 2.0),
    "male": ((161, 3.0), [(3.0, 172), (7.1, 170.9), (9.9, 168.3), (11.3, 164.6), (11.9, 160.8), (12.1, 157.2), (12.1, 154.0), (11.5, 151.7), (9.4, 150.4), (3.0, 152.7),
                          (-1.6, 154.2), (-4.8, 156.6), (-6.6, 160), (-7.1, 163.5), (-5.9, 167.8), (-2.0, 171.0)],
             [(0, 172), (3.9, 171.0), (6.3, 168.3), (7.2, 164.8), (7.2, 161.4), (6.7, 158), (5.8, 155.0), (3.7, 153.2), (0, 152.6)], 2.12),
}
# Her bust: middle, reach (to the side, up, down, forward), lean back and turn outwards in radians. One
# drop shape: its long upper half runs up into the chest, so it slopes from the collarbone unbroken.
BUST = ((7.6, 125.6, 8.9), (6.25, 10.4, 6.0, 7.2), 0.37, 0.14)
# His chest: a plate that rises slowly from the collarbone and ends in a soft edge along these points.
PLATE = ([(0, 123.2, 0), (2, 122.7, 0), (5, 122.2, 0), (9, 122.4, 0), (12, 123.6, 0), (15, 126.4, 0), (19, 131.5, 0)], 2.7)
SEAT = {"female": ((7.7, 88.6, -3.2), (8.2, 9.2, 6.9), 4.3), "male": ((7.4, 89.2, -2.8), (7.7, 9.4, 5.8), 4.5)}
TRAPS = {"female": ((2.0, 145.2, 0.0), (13.0, 139.6, -0.2), 1.6, 2.0), "male": ((2.8, 149.0, 0.0), (16.6, 141.9, -0.8), 2.2, 3.0)}
# Fills the corner between upper chest and shoulder. Keep it level with both, or it shows as a lump.
BRIDGE = {"female": ((5.0, 133.2, 4.2), (13.2, 135.0, 1.0), 3.9, 3.5), "male": ((6.5, 133.5, 5.0), (17.0, 135.6, 1.6), 4.6, 4.3)}
SHOULDER = {"female": (14.7, 136.5, 0.6), "male": (19.4, 138.9, 0.4)}
LEGS = {"female": 0.7, "male": 0.4}  # longer legs than the tables, as shares of the slider
UPRIGHT = 1.8  # how far the shoulders come forward over the ankles
HIP, KNEE, ANKLE = {"female": (9.0, 88.2, 1.6), "male": (9.8, 90.0, 1.2)}, {"female": 50.0, "male": 50.0}, {"female": (6.0, 7.4), "male": (8.3, 7.4)}
# Muscles, each a long rounded shape between two points: reach to the side, reach in depth, where it is
# fullest (above zero is nearer the first point) and how softly it melts in.
MUSCLES = {
    "female": {
        "leg": [((5.4, 51, 1.4), (5.4, 20, 0.2), 3.0, 3.2, 0.14, 2.8), ((8.6, 51, 1.4), (8.0, 23, 0.4), 2.9, 3.0, 0.14, 2.8),  # calf
                ((13.0, 90, 3.4), (10.0, 53, 6.4), 3.2, 4.8, 0.0, 3.2), ((5.4, 67, 7.4), (5.3, 50.5, 6.8), 2.4, 2.8, -0.3, 2.6),  # thigh
                ((6.9, 53.4, 8.0), (6.9, 47.6, 7.5), 2.0, 1.9, 0.0, 2.0)],  # kneecap
        "arm": [((-3, 0.9, -0.1), (13, 1.4, -1.0), 3.1, 4.2, 0.1, 2.6), ((9, 0.6, -0.8), (25, 0.8, -1.4), 2.4, 2.5, 0.0, 2.4)],
        "trunk": [((10.6, 135, -1.4), (7.4, 106, 3.0), 2.7, 3.5, 0.3, 5.5)],
    },
    "male": {
        "leg": [((6.9, 52, 1.6), (6.9, 20, 0.0), 3.7, 4.4, 0.16, 2.5), ((11.0, 52, 1.6), (10.2, 24, 0.4), 3.4, 4.1, 0.16, 2.5),  # calf
                ((10.7, 46, 4.6), (8.6, 22, 4.2), 2.0, 2.3, 0.25, 2.6),  # shin
                ((13.7, 88, 3.4), (12.0, 53, 6.0), 3.6, 5.2, -0.05, 2.6), ((10.2, 91, 7.3), (9.2, 55, 7.9), 3.6, 4.4, 0.0, 2.4), ((5.9, 71, 7.4), (6.3, 50.5, 7.0), 2.7, 3.3, -0.35, 2.0),  # front of the thigh
                ((7.0, 86, -1.6), (6.7, 45, 2.0), 3.2, 3.6, 0.0, 3.5), ((11.4, 86, -1.6), (11.2, 45, 2.0), 3.2, 3.6, 0.0, 3.5),  # back of it
                ((8.9, 53.6, 8.5), (8.9, 47.2, 7.9), 2.4, 2.1, 0.0, 1.7)],
        # along the arm, out, forward
        "arm": [((-4.5, 2.3, -0.1), (14.5, 2.4, -1.2), 4.7, 5.8, 0.12, 1.5), ((7, 0.2, 0.3), (26.5, 0.4, -0.5), 3.0, 3.3, 0.0, 2.0), ((4, 0.8, -3.3), (25, 0.9, -3.2), 3.0, 3.2, 0.1, 2.2),
                ((22, 2.1, -0.8), (42, 0.8, 0.0), 2.9, 3.0, 0.3, 2.2), ((24, -1.2, -1.9), (44, -0.4, -0.3), 2.6, 2.8, 0.3, 2.2)],
        "trunk": [((14.6, 138, -2.2), (9.4, 101, 2.6), 4.4, 5.2, 0.3, 5.0)],
    },
}
# What bone and muscle show under a soft surface: lines that rise or sink a little. Points on the line,
# height in centimetres (below zero for a hollow), and width.
# The one down the stomach stops well above where a navel would be.
LINES = {
    "female": [([(1.6, 139.3, 7.2), (5.5, 139.6, 6.9), (9.5, 140.3, 5.0), (13.4, 140.7, 2.2)], 0.34, 1.35),  # collarbone
               ([(4.0, 154.5, 1.6), (1.4, 141, 5.2)], 0.09, 1.7), ([(0, 140.8, 6.0), (0, 140.0, 6.8)], -0.25, 1.4),  # neck
               ([(0, 121, 11.8), (0, 111, 11.4)], -0.55, 1.7),  # middle of the stomach
               ([(5.8, 119, 10.8), (6.2, 110, 9.8), (5.6, 101, 11)], -0.42, 1.7),
               ([(12.6, 99, 5.6), (9.0, 93.5, 9.0), (6.0, 90, 10.4)], -0.22, 1.7),
               ([(0, 133, -6.6), (0, 126, -5), (0, 112, -2), (0, 101, -4)], -0.8, 2.1),  # spine
               ([(7.2, 132, -6.8), (6.0, 124, -5.4)], 0.45, 2.6),  # shoulder blade
               ([(6.7, 44, 8.6), (6.5, 24, 6.9), (6.2, 12, 5.8)], 0.12, 1.2),  # shin
               ([(6.8, 50.5, -0.5), (6.8, 48, -0.8)], -0.2, 2.2)],
    "male": [([(2.0, 140.0, 8.4), (7, 141.2, 7.4), (12, 142.6, 5.2), (17.2, 143.1, 2.2)], 0.34, 1.7),
             ([(5.0, 155, 1.6), (1.7, 142.5, 5.6)], 0.2, 1.7), ([(0, 142.8, 6.6), (0, 141.4, 7.8)], -0.2, 1.8),
             ([(0, 131, 11.6), (0, 124, 12.4), (0, 110, 12)], -0.55, 1.9),
             ([(8.4, 119, 12), (8.6, 112, 10.8), (7.0, 99, 10.4)], -0.6, 1.7),  # edge of the stomach muscle
             ([(1.5, 116.6, 12.8), (7.0, 117.4, 11.8)], -0.5, 1.3), ([(1.5, 110.4, 12.4), (7.0, 110.8, 11.2)], -0.38, 1.3),
             ([(14.0, 101, 6), (10.5, 94.5, 9.4), (6.5, 89.5, 10.6)], -0.4, 1.6),  # hip line
             ([(0, 134, -8.6), (0, 126, -7.4), (0, 111, -3), (0, 100, -4)], -1.15, 2.3),
             ([(9.4, 133, -8.6), (8.0, 124, -7.2)], 0.75, 3.3),
             ([(8.8, 45, 9), (8.6, 24, 7.4), (8.4, 12, 6.2)], 0.12, 1.3), ([(8.9, 50.5, -1.2), (8.9, 48, -1.6)], -0.3, 2.4)],
}
ALONG = np.array([0.6183, -0.7795, 0.1])  # the way an arm points
ALONG = ALONG / np.linalg.norm(ALONG)
OUT = np.array([-ALONG[1], ALONG[0], 0]) / np.hypot(*ALONG[:2])
FORE = np.cross(ALONG, OUT)


def bell(x, at, wide):
    return np.exp(-(((x - at) / wide) ** 2))


def curve(rows, at, ease=1.3):
    """A table read as smooth curves."""
    rows = np.asarray(rows, float)
    x = np.arange(rows[0, 0], rows[-1, 0] + 0.25, 0.25)
    n = int(4 * ease / 0.25)
    k = bell(np.arange(-n, n + 1) * 0.25, 0, ease * 1.414)
    k /= k.sum()
    out = []
    for c in rows.T[1:]:
        y = np.interp(x, rows[:, 0], c)
        # Carry the ends on in a straight line, so smoothing does not bend them.
        a, b = y[0] + (y[1] - y[0]) * np.arange(-n, 0), y[-1] + (y[-1] - y[-2]) * np.arange(1, n + 1)
        out.append(np.interp(at, x, np.convolve(np.concatenate([a, y, b]), k, "valid")))
    return out


def outline(points, up, out):
    """A closed outline as its distance from the middle at every degree, smoothed."""
    q = np.array(points, float) - [out, up]
    at, far = np.degrees(np.arctan2(q[:, 1], q[:, 0])), np.linalg.norm(q, axis=1)
    order = np.argsort(at)
    r = np.interp(np.arange(-180, 180), at[order], far[order], period=360)
    k = bell(np.arange(-30, 31), 0, 11)
    return np.convolve(np.concatenate([r[-30:], r, r[:30]]), k / k.sum(), "valid")


def soft(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def melt(a, b, k):
    if np.isscalar(k) and not k:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def ring(dx, dz, rx, rz, n):
    """Distance from an oval of its own radius on each side."""
    size = np.sqrt(dx * dx + dz * dz) + 1e-9
    k = ((np.abs(dx) / rx) ** n + (np.abs(dz) / rz) ** n) ** (1 / n) + 1e-9
    return size - size / k


def cap(d, past, r):
    """Round off the end of a tube."""
    return np.where(past > 0, np.sqrt(np.maximum(d + r, 0) ** 2 + past ** 2) - r, d)


def ball(p, at, r):
    q = (p - np.asarray(at)) / np.asarray(r)
    k0, k1 = np.linalg.norm(q, axis=1), np.linalg.norm(q / np.asarray(r), axis=1) + 1e-9
    return k0 * (k0 - 1) / k1


def belly(p, a, b, ru, rv, full):
    """A muscle: a long rounded shape from a to b. `ru` is its reach along the second axis of an arm or to
    the side of a leg, `rv` its reach in depth."""
    long = (b - a) / 2
    h = np.linalg.norm(long)
    w = long / h
    side = np.array([0.0, 1, 0]) if abs(w[0]) > 0.8 else np.array([1.0, 0, 0])
    u = side - (side @ w) * w
    u /= np.linalg.norm(u)
    q = p - (a + b) / 2
    t = q @ w / h
    t = t + full * (1 - np.clip(t, -1, 1) ** 2)
    q = np.stack([t, q @ u / ru, q @ np.cross(w, u) / rv], 1)
    k0, k1 = np.linalg.norm(q, axis=1), np.linalg.norm(q / [h, ru, rv], axis=1) + 1e-9
    return k0 * (k0 - 1) / k1


def drop(p, at, r, lean, turn):
    """The bust, and how softly it melts in: hardly at its lower edge, broadly at its top."""
    x, y, z = (p - at).T
    x, z = x * np.cos(turn) - z * np.sin(turn), x * np.sin(turn) + z * np.cos(turn)
    y, z = y * np.cos(lean) - z * np.sin(lean), y * np.sin(lean) + z * np.cos(lean)
    size = np.stack([np.full_like(x, r[0]), np.where(y > 0, r[1], r[2]), np.full_like(x, r[3])], 1)
    q = np.stack([x, y, z], 1) / size
    k0, k1 = np.linalg.norm(q, axis=1), np.linalg.norm(q / size, axis=1) + 1e-9
    return k0 * (k0 - 1) / k1, 1.6 + 3.6 * soft(-1.5, 7, y)


def line(p, pts):
    """Distance from a run of straight pieces."""
    best = None
    for a, b in zip(np.asarray(pts[:-1], float), np.asarray(pts[1:], float)):
        t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        e = ((p - a - t[:, None] * (b - a)) ** 2).sum(1)
        best = e if best is None else np.minimum(best, e)
    return best


def cone(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - (ra + (rb - ra) * t)


class Body:
    """The tables of one build, with the sliders worked in. Sliders run from -1 to 1."""

    def __init__(self, g, **s):
        self.g, v = g, lambda k: s.get(k, 0.0)
        her = g == "female"
        T, L, A, N = (np.array(t[g], float) for t in (TRUNK, LEG, ARM, NECK))
        self.shoulder = np.array(SHOULDER[g], float)
        self.bust, seat = [np.array(BUST[0], float), np.array(BUST[1], float), *BUST[2:]], [np.array(SEAT[g][0], float), np.array(SEAT[g][1], float), SEAT[g][2]]
        traps = [np.array(TRAPS[g][0]), np.array(TRAPS[g][1]), *TRAPS[g][2:]]
        # Weight and muscle are written as amounts of the plain sliders, and a little of their own.
        fat, thin, strong, slight = max(v("weight"), 0), max(-v("weight"), 0), max(v("muscle"), 0), max(-v("muscle"), 0)
        w = {k: v(k) for k in ("shoulders", "bust", "ribs", "waist", "belly", "hips", "seat", "neck", "arms", "thighs", "calves")}
        add = lambda k, x: w.__setitem__(k, w[k] + x)
        # part: with fat, thin, strong, slight
        for k, f, t, m, l in (("shoulders", 0.3, -0.2, 0.75 if her else 0.85, -0.4), ("ribs", 1.6, -0.6, 0.65 if her else 0.95, -0.4), ("waist", 1.5, -0.45, 0.12 if her else 0.1, 0.0), ("belly", 0.85 if her else 1.3, -0.2, -0.3, 0.12), ("hips", 1.5, -0.65, 0.12, -0.15),
                              ("seat", 0.75, -0.45, 0.55 if her else 0.4, -0.4), ("neck", 1.3, -0.35, 0.6 if her else 0.95, -0.4), ("arms", 1.55, -0.7, 1.15 if her else 1.5, -0.65), ("thighs", 1.4, -0.75, 0.85 if her else 1.05, -0.6),
                              ("calves", 0.95, -0.5, 0.65 if her else 0.75, -0.5), ("bust", 0.7, -0.45, -0.15 if her else 1.2, 0.0 if her else -0.6)):
            add(k, f * fat + t * thin + m * strong + l * slight)
        y, T0, L0 = T[:, 0], T.copy(), L.copy()
        waist = (0.2 if w["waist"] > 0 else 0.09) * w["waist"]  # there is more room to gain than to lose
        wide = 1 + waist * bell(y, 111, 12) + 0.055 * fat * bell(y, 102, 6) + 0.075 * w["ribs"] * bell(y, 125, 12) + (0.105 if her else 0.085) * w["hips"] * bell(y, 92, 11) + 0.07 * w["shoulders"] * bell(y, 135, 9) + 0.015 * w["belly"] * bell(y, 103, 9)
        mid = (T[:, 2] + T[:, 3]) / 2
        deep = 1 + 0.7 * waist * bell(y, 111, 12) + 0.07 * w["ribs"] * bell(y, 125, 12) + 0.05 * w["hips"] * bell(y, 93, 10)
        T[:, 1] *= wide
        T[:, 2], T[:, 3] = mid + (T[:, 2] - mid) * deep, mid + (T[:, 3] - mid) * deep
        T[:, 2] += (4.6 if w["belly"] > 0 else 1.6) * w["belly"] * bell(y, 101 if her else 104, 10)
        # Legs: they fill outwards, forward and back, and inwards only until they touch.
        y = L[:, 0]
        fill = 0.135 * w["thighs"] * bell(y, 72, 17) + 0.12 * w["calves"] * bell(y, 32, 12) + 0.05 * w["hips"] * bell(y, 86, 13) + 0.03 * (w["thighs"] + w["calves"]) * bell(y, 48, 9) + (0.07 * fat - 0.03 * thin) * bell(y, 12, 9)
        size, mid = L[:, 2] - L[:, 1], (L[:, 3] + L[:, 4]) / 2
        inner = L[:, 1] - 0.35 * fill * size
        inner = np.maximum(inner, 0.4 + 0.25 * np.clip(inner, 0, 2)) if fill.max() > 0 else inner
        L[:, 2] += 0.65 * fill * size + (L[:, 1] - 0.35 * fill * size - inner) * -0.6 + 1.25 * w["hips"] * bell(y, 88, 14)
        L[:, 1] = inner
        half = (L[:, 3] - L[:, 4]) / 2 * (1 + fill)
        L[:, 3], L[:, 4] = mid + half, mid - half
        t = A[:, 0]
        A[:, 3:] *= (1 + 0.15 * w["arms"] * bell(t, 12, 13) + 0.075 * w["arms"] * bell(t, 32, 9))[:, None]
        N[:, 2:] *= 1 + 0.085 * w["neck"]
        self.shoulder[0] += (1.6 if her else 2.1) * w["shoulders"]
        traps[1][0] += 1.5 * w["shoulders"]
        grow = 0.10 * w["neck"] + 0.2 * strong
        traps[2] *= 1 + grow
        traps[3] *= 1 + grow
        b = w["bust"]
        ride = np.interp(self.bust[0][1], T[:, 0], T[:, 2] - T0[:, 2])
        self.bust[1] = self.bust[1] * (1 + np.array([0.2, 0.04, 0.2, 0.2]) * b)
        self.bust[0] = self.bust[0] + np.array([0.35, -0.5, 0.5 if b > 0 else 0.9]) * b + [0.3 * w["ribs"], 0, ride]
        self.plate = PLATE[1] * max(1 + (0.45 if b > 0 else 0.4) * b, 0.2)
        # Muscles go where the flesh round them goes, grow with it, and lose their edges under fat.
        grow, blur = 1 + (0.17 if her else 0.19) * strong - 0.1 * slight - 0.05 * fat, 1 + 0.9 * fat - 0.35 * strong + 0.25 * slight
        self.muscles = {}
        for part, them in MUSCLES[g].items():
            self.muscles[part] = moved = []
            for a, c, ru, rv, full, k in them:
                a, c = np.array(a, float), np.array(c, float)
                if part == "arm":
                    size = 1 + 0.15 * w["arms"] * bell((a[0] + c[0]) / 2, 12, 13) + 0.075 * w["arms"] * bell((a[0] + c[0]) / 2, 32, 9)
                    a[1:] *= size
                    c[1:] *= size
                else:
                    old, new = (L0, L) if part == "leg" else (T0, T)
                    for e in (a, c):
                        o, n = ([np.interp(e[1], t[:, 0], t[:, i]) for i in range(1, t.shape[1])] for t in (old, new))
                        if part == "trunk":
                            o, n = [-o[0]] + o, [-n[0]] + n
                        e[0] = (n[0] + n[1]) / 2 + (e[0] - (o[0] + o[1]) / 2) * (n[1] - n[0]) / (o[1] - o[0])
                        e[2] = (n[2] + n[3]) / 2 + (e[2] - (o[2] + o[3]) / 2) * (n[2] - n[3]) / (o[2] - o[3])
                    m = (a[1] + c[1]) / 2
                    size = np.interp(m, new[:, 0], new[:, -2] - new[:, -1]) / np.interp(m, old[:, 0], old[:, -2] - old[:, -1])
                moved.append((a, c, ru * size * grow, rv * size * grow, full, k * blur))
        a = w["seat"]
        seat[1] *= np.array([1 + 0.07 * a, 1 + 0.08 * a, 1 + 0.17 * a])
        seat[0] += np.array([0.25 * a + 0.4 * w["hips"], (0.2 if her else -0.5) * a, (-1.25 if her else -0.7) * a - 0.3 * w["hips"]])
        seat[2] += 1.5 * max(a, 0)  # a fuller one flows further into the back
        self.tables, self.plain = (T, L, A, N), (T0, L0)
        (up, mid), side, over, square = HEAD[g]
        # A face fills and hollows with the rest, mostly from the cheek down.
        full = 0.085 * fat - 0.04 * thin + 0.03 * strong
        over = [(x * (1 + full * float(soft(165, 156, np.float64(y)))), y) for x, y in over]
        side = [(z, y - 0.9 * fat * float(soft(154.5, 151.5, np.float64(y)))) if z > 0 else (z, y) for z, y in side]
        self.head = (up, mid), square, outline(side, up, mid), outline(over + [(-x, y) for x, y in over[1:-1]], up, 0)
        self.seat, self.traps = seat, traps
        # The lines ride on the surface, or a stomach swells past one and leaves a dent.
        self.lines = []
        for pts, high, wide_ in LINES[g]:
            pts = np.array(pts, float)
            old, new = (L0, L) if pts[:, 1].max() < 75 else (T0, T)
            front = pts[:, 2] > np.interp(pts[:, 1], old[:, 0], (old[:, -2] + old[:, -1]) / 2)
            move = [np.interp(pts[:, 1], new[:, 0], new[:, i] - old[:, i]) for i in (-2, -1)]
            pts[:, 2] += np.where(front, *move) * (pts[:, 1] < 137)
            self.lines.append((pts, high, wide_))
        # Strength brings the lines out, and flesh buries them.
        self.show = np.clip(1 + (1.0 if her else 0.95) * strong - 0.5 * slight - 0.85 * fat + 0.35 * thin - 0.4 * max(v("belly"), 0), 0.05, 2.1)

    def carry(self, P, on):
        """Move the plain body's points out in proportion with the outlines, so each lands beside its place.
        Drawn all that way by the surface alone, they bunch up in the middle of a full stomach."""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        T, L, T0, L0 = (np.array(curve(t, np.clip(y, t[0, 0], t[-1, 0]))) for t in (*self.tables[:2], *self.plain))
        fit = lambda v, a, b, c, d: (c + d) / 2 + (v - (a + b) / 2) * (d - c) / (b - a)
        trunk = x * T[0] / T0[0], fit(z, T0[2], T0[1], T[2], T[1])
        leg = fit(x, L0[0], L0[1], L[0], L[1]), fit(z, L0[3], L0[2], L[3], L[2])
        up, free = soft(80, 94, y), (1 - on) * (1 - soft(134, 142, y)) * soft(9, 16, y)
        out = P.copy()
        out[:, 0] += np.sign(P[:, 0]) * free * (up * trunk[0] + (1 - up) * np.where(x < 0.01, x, leg[0]) - x)
        out[:, 2] += free * (up * trunk[1] + (1 - up) * leg[1] - z)
        return out

    def __call__(self, p, part=None):
        T, L, A, N = self.tables
        her = self.g == "female"
        p = p * [1, 1, 1]
        p[:, 0] = np.abs(p[:, 0])
        x, y, z = p.T
        # Trunk
        half, f, b = curve(T, y)
        m = (f + b) / 2
        raised = 0
        if not her:
            up = y - curve(PLATE[0], np.minimum(x, 19), 1.6)[0]
            raised = self.plate * soft(-2.8, 5.6, up) * (1 - soft(4, 24, up)) * soft(-2.2, 5.0, x) * soft(-5, 1, z - m)
        d = ring(x, z - m - raised, half, (f - b) / 2, 2.25 if her else 2.35)
        d = cap(cap(d, T[0, 0] - y, 7.5), y - T[-1, 0], 4)
        for a, c, ru, rv, full, k in self.muscles["trunk"]:
            d = melt(d, belly(p, a, c, ru, rv, full), k)
        # Seat
        d = melt(d, ball(p, self.seat[0], self.seat[1]), self.seat[2])
        # Legs
        i, o, f, b = curve(L, y, 1.0)
        cx, cz = (i + o) / 2, (f + b) / 2
        leg = cap(ring(x - cx, z - cz, (o - i) / 2, (f - b) / 2, 2.1), y - L[-1, 0], 7)
        for a, c, ru, rv, full, k in self.muscles["leg"]:
            leg = melt(leg, belly(p, a, c, ru, rv, full), k)
        d = melt(d, leg, 3.0)
        # Neck and the slope from it to the shoulder
        m, rx, rz = curve(N, y)
        d = melt(d, cap(cap(ring(x, z - m, rx, rz, 2.0), y - N[-1, 0], 4), N[0, 0] - y, 4), 2.2)
        d = melt(d, cone(p, *self.traps), 5.5)
        a, b, ra, rb = self.traps  # and in front of it, or a pit opens above the collarbone
        d = melt(d, cone(p, a + ([0.4, -3.2, 3.0] if her else [2.6, -4.0, 2.4]), b + ([0, -1.4, 1.8] if her else [0, -1.2, 2.2]), ra, rb * 0.9), 5.0 if her else 6.0)
        # Arm
        q = p - self.shoulder
        s, a, c = q @ ALONG, q @ OUT, q @ FORE
        ca, cb, ro, ri, rf, rb = curve(A, s)
        da, dc = a - ca, c - cb
        arm = cap(ring(da, dc, np.where(da > 0, ro, ri), np.where(dc > 0, rf, rb), 2.0), -s, 4.2 if her else 5.0)
        q = np.stack([s, a, c], 1)
        for e, o, ru, rv, full, k in self.muscles["arm"]:
            arm = melt(arm, belly(q, e, o, ru, rv, full), k)
        a, b, ra, rb = BRIDGE[self.g]
        out = np.array([self.shoulder[0] - SHOULDER[self.g][0], 0, 0])
        d = melt(d, cone(p, a, np.array(b) + out, ra, rb), 4.5)
        if part:
            return d, arm
        d = melt(d, arm, 4.2 if her else 4.4)
        if her:
            d = melt(d, *drop(p, *self.bust))
        # Head
        (up, mid), square, side, over = self.head
        q = np.stack([x, y - up, z - mid], 1)
        level = np.hypot(q[:, 0], q[:, 2]) + 1e-6
        lat = np.degrees(np.arctan2(q[:, 1], level))
        look = lambda t, at: np.interp(at, np.arange(-180, 180), t, period=360)
        fore = np.where(q[:, 2] > 0, look(side, lat), look(side, 180 - lat))
        h = np.linalg.norm(q, axis=1) - ((q[:, 0] / level / look(over, lat)) ** square + (np.abs(q[:, 2]) / level / fore) ** square) ** (-1 / square)
        d = melt(d, h, 1.2 + 2.8 * soft(3, -4, z))  # crisp under the jaw, flowing at the nape
        for pts, high, wide in self.lines:
            d = d - self.show * high * np.exp(-line(p, pts) / (wide * wide))
        return d


def slope(f, p, e=0.04):
    return np.stack([(f(p + e * a) - f(p - e * a)) / (2 * e) for a in np.eye(3)], 1)


class Net:
    """The mesh, drawn over a body."""

    def __init__(self, start, arm, quads, joints):
        self.n, self.start, self.joints = len(arm), start, joints
        self.arm = arm
        pairs = np.concatenate([quads[:, [a, b]] for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]).astype(int)
        pairs = np.unique(np.sort(pairs[pairs[:, 0] != pairs[:, 1]], 1), axis=0)
        self.a, self.b = np.concatenate([pairs, pairs[:, ::-1]]).T
        self.count = np.maximum(np.bincount(self.a, minlength=self.n), 1)

    def mean(self, f):
        return np.stack([np.bincount(self.a, f[self.b, k], self.n) for k in range(f.shape[1])], 1) / self.count[:, None]

    def joint(self, P, j):
        return P[self.n + self.joints.index(j)]

    def begin(self, g):
        """The library's figure with its limbs moved to where ours are, before it is drawn tight."""
        P = self.start[g].copy()
        n = self.n
        P[:, 1] -= P[:n, 1].min()
        P *= TALL / P[:n, 1].max()
        side = np.where(P[:, 0] < 0, -1.0, 1.0)
        X = np.abs(P[:, 0])
        J = lambda j: self.joint(P, j).copy()
        S, W, hip, knee, ankle = J("l-shoulder"), J("l-hand"), J("l-upper-leg"), J("l-knee"), J("l-ankle")
        on = np.concatenate([np.clip(self.arm.sum(1), 0, 1), [1.0 if j in ("l-shoulder", "l-elbow", "l-hand") else 0.0 for j in self.joints]])
        # Leg
        L = np.array(LEG[g])
        to = lambda y: [np.interp(y, L[:, 0], (L[:, 1] + L[:, 2]) / 2), np.interp(y, L[:, 0], (L[:, 3] + L[:, 4]) / 2)]
        k = to(KNEE[g])
        ys = [ankle[1], knee[1], hip[1] + 4]
        dx = np.interp(P[:, 1], ys, [ANKLE[g][0] - ankle[0], k[0] - knee[0], 0])
        dz = np.interp(P[:, 1], ys, [2.9 - ankle[2], k[1] - knee[2], 0])
        X = X + dx * (1 - on)
        P[:, 2] += dz * (1 - on)
        P[:, 1] += np.interp(P[:, 1], [0, ankle[1], knee[1], hip[1], hip[1] + 20], [0, 0, KNEE[g] - knee[1], HIP[g][1] - hip[1], 0]) * (1 - on)
        # Arm: turned to the way ours points, and as long.
        q = np.stack([X, P[:, 1], P[:, 2]], 1) - S
        u = (W - S) / np.linalg.norm(W - S)
        o = np.array([-u[1], u[0], 0]) / np.hypot(*u[:2])
        f = np.cross(u, o)
        reach = ARM[g][-1][0] / np.linalg.norm(W - S)
        s = q @ u
        s = np.where(s < 0, s, np.minimum(s, np.linalg.norm(W - S)) * reach + np.maximum(s - np.linalg.norm(W - S), 0))
        new = np.array(SHOULDER[g]) + s[:, None] * ALONG + (q @ o)[:, None] * OUT + (q @ f)[:, None] * FORE
        out = np.stack([X, P[:, 1], P[:, 2]], 1)
        out += (new - out) * on[:, None]
        out[:, 0] *= side
        return out

    def held(self, g):
        """How firmly each point is drawn to the surface: not at all on hands and feet."""
        P = self.begin(g)[: self.n]
        s = (np.abs(P) * [1, 0, 0] + P * [0, 1, 1] - SHOULDER[g]) @ ALONG
        end = ARM[g][-1][0]
        ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
        on = self.arm.sum(1) > 0.5
        return np.where(on, 1 - ease((s - end + 4.5) / 5), ease((P[:, 1] - 7.5) / 6))

    def draw(self, body, P, hold, rounds=14, relax=0):
        """Move the net on to the body along the shortest way."""
        P = P.copy()
        V = P[: self.n]

        def on_to(V):
            d, g = body(V), slope(body, V)
            step = d[:, None] * g / np.maximum((g * g).sum(1), 0.2)[:, None]
            size = np.linalg.norm(step, axis=1, keepdims=True)
            return V - step * np.minimum(1, 2.5 / np.maximum(size, 1e-9)) * hold[:, None]
        for _ in range(rounds):
            V = on_to(V)
        for _ in range(relax):  # even the net out along the surface
            g = slope(body, V)
            g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
            m = self.mean(V) - V
            V = V + 0.45 * (m - (m * g).sum(1, keepdims=True) * g) * hold[:, None]
            V = on_to(V)
        V = on_to(on_to(V))
        P[: self.n] = V
        return P

    def even(self, d, times):
        for _ in range(times):
            d[: self.n] += 0.5 * (self.mean(d[: self.n]) - d[: self.n])
        return d


def share(net, form):
    """How much each point goes with the (left, right) arm when it is lowered: all of it on the arm, none
    on the trunk, and an even change across the shoulder, or the chest is dragged into a fold."""
    out = np.zeros((net.n, 2))
    for g, P in form.items():
        V = P[: net.n]
        d, a = Body(g)(V, part=True)
        t = np.clip((d - a + 3.6) / 8.4, 0, 1)
        w = t * t * t * (t * (6 * t - 15) + 10)
        out[:, 0] += w * (V[:, 0] > 0) / 2
        out[:, 1] += w * (V[:, 0] < 0) / 2
    for _ in range(4):
        out += 0.5 * (net.mean(out) - out)
    out[out < 0.004] = 0
    out[out > 0.996] = 1
    return out


SLIDERS = ("shoulders", "ribs", "waist", "belly", "hips", "seat", "bust", "neck", "arms", "thighs", "calves")


def lengthen(P, on, name, v, g, net):
    """Longer or shorter in the leg, trunk or arm."""
    P = P.copy()
    if name == "legs":
        P[:, 1] += 0.055 * v * np.interp(P[:, 1], [6, 84], [0, 78]) * (1 - on) + 0.055 * v * 78 * on
    elif name == "torso":
        P[:, 1] += 0.055 * v * np.interp(P[:, 1], [90, 132], [0, 42]) * (1 - on) + 0.055 * v * 42 * on
    else:
        q = np.abs(P) * [1, 0, 0] + P * [0, 1, 1] - SHOULDER[g]
        s = np.clip(q @ ALONG, 0, ARM[g][-1][0])
        P += (0.06 * v * s * on)[:, None] * ALONG * np.stack([np.where(P[:, 0] < 0, -1, 1), np.ones(len(P)), np.ones(len(P))], 1)
    return P


def stand(P, on, g, net):
    """The finished build, a little longer in the leg, with ear, shoulder, hip and ankle in one upright line."""
    P = lengthen(P, on, "legs", LEGS[g], g, net)
    P[:, 2] += UPRIGHT * soft(12, 135, P[:, 1])
    return P


def plain(job):
    net, g = job
    return net.draw(Body(g), net.begin(g), net.held(g), relax=25)


def changed(job):
    """What one slider adds to a build."""
    net, form, on, g, s = job
    body = Body(g, **s)
    P = body.carry(form, on)
    P[:, 0] += np.where(P[:, 0] < 0, -1, 1) * (body.shoulder - SHOULDER[g])[0] * on
    hold = net.held(g)
    # Travel with the fine lines off: a hollow draws the points passing it together, which shows as a crease.
    show, body.show = body.show, 0
    P = form + net.even(net.draw(body, P, hold, rounds=9) - form, 2)
    body.show = show
    return net.draw(body, P, hold, rounds=2) - form


def make(start, arm, quads, joints, sliders=True):
    """Both builds and every slider, in metres: {'female', 'male'}, {name: difference}."""
    net = Net(start, arm, quads, joints)
    on = np.concatenate([np.clip(arm.sum(1), 0, 1), [1.0 if j in ("l-shoulder", "l-elbow", "l-hand") else 0.0 for j in joints]])
    with ProcessPoolExecutor(2) as pool:
        form = dict(zip(("female", "male"), pool.map(plain, [(net, "female"), (net, "male")])))
    arm = share(net, form)
    on[: net.n] = arm.sum(1)
    shapes, jobs = {}, []
    if not sliders:
        return {g: stand(P, on, g, net) / 100 for g, P in form.items()}, {}, arm
    for g in form:
        for k in SLIDERS:
            for end, v in (("incr", 1), ("decr", -1)):
                jobs.append((f"{k}-{end}-{g}", g, {k: v}))
        for m, mv in (("min", -1), ("average", 0), ("max", 1)):
            for w, wv in (("min", -1), ("average", 0), ("max", 1)):
                if mv or wv:
                    jobs.append((f"{g}-{m}-{w}", g, {"muscle": mv, "weight": wv}))
        for k in ("legs", "torso", "reach"):
            for end, v in (("incr", 1), ("decr", -1)):
                shapes[f"{k}-{end}-{g}"] = lengthen(form[g], on, k, v, g, net) - form[g]
    with ProcessPoolExecutor(12) as pool:
        for (name, g, s), d in zip(jobs, pool.map(changed, [(net, form[g], on, g, s) for _, g, s in jobs])):
            shapes[name] = d
    return {g: stand(P, on, g, net) / 100 for g, P in form.items()}, {k: d / 100 for k, d in shapes.items()}, arm
