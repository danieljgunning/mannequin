"""Tape measurements of a figure in the library's own pose, in cm on someone 172 cm tall."""
import numpy as np

from library import JOINTS


def girth(p):
    """Round the outside of a cut, as a tape runs."""
    p = p[np.lexsort(p.T)]
    def half(p):
        h = []
        for q in p:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(q)
        return h
    h = np.array(half(p)[:-1] + half(p[::-1])[:-1])
    return np.linalg.norm(h - np.roll(h, 1, 0), axis=1).sum()


class Gauge:
    def __init__(self, lib, arm):
        self.lib = lib
        q = lib.quads.astype(int)
        self.edges = np.array(lib.used)[np.unique(np.sort(np.vstack([q[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)]
        self.trunk = arm.max(1) < 0.45
        self.left = arm[:, 0] > 0.6
        self.middle = [v for v in lib.used if abs(lib.verts[v][0]) < 0.02]

    def cut(self, P, at, along, keep):
        e = self.edges[keep[self.edges].all(1)]
        d = (P - at) @ along
        a, b = d[e[:, 0]], d[e[:, 1]]
        on = (a > 0) != (b > 0)
        e, t = e[on], (a[on] / (a[on] - b[on]))[:, None]
        p = P[e[:, 0]] * (1 - t) + P[e[:, 1]] * t
        u = np.cross(along, [0, 0, 1.0] if abs(along[2]) < 0.9 else [1.0, 0, 0])
        u /= np.linalg.norm(u)
        return np.stack([p @ u, p @ np.cross(along, u)], 1), p

    def __call__(self, P, names=None):
        lib, b, out = self.lib, np.array(self.lib.used), {}
        want = lambda *n: names is None or any(k in names for k in n)
        J = {j: P[i].mean(0) for j, i in zip(JOINTS, lib.joint_ids)}
        low, top = P[b][:, 1].min(), P[b][:, 1].max()
        tall = top - low
        k, up = 172 / tall, np.array([0, 1.0, 0])
        cut = lambda y, keep=self.trunk: self.cut(P, np.array([0, y, 0]), up, keep)
        ring = lambda y, keep=self.trunk: girth(cut(y, keep)[0]) * k
        wide = lambda y: np.ptp(cut(y)[1][:, 0]) * k
        levels = lambda a, c, n: np.linspace(low + a * tall, low + c * tall, n)
        side = self.trunk & (P[:, 0] > 0.02)
        crotch = P[[v for v in self.middle if P[v][1] > J["l-knee"][1] + 1]][:, 1].min()
        if want("crotch"):
            out["crotch"] = (crotch - low) * k
        if want("bust"):
            band = levels(0.70, 0.77, 10)
            y = band[int(np.argmax([cut(y)[1][:, 2].max() for y in band]))]
            out["bust"], out["bust at"] = ring(y), (y - low) * k
        if want("ribs"):
            out["ribs"] = min(ring(y) for y in levels(0.655, 0.70, 6))
        if want("waist"):
            out["waist"], y = min((ring(y), y) for y in levels(0.57, 0.67, 14))
            out["waist at"], out["waist wide"] = (y - low) * k, wide(y)
        if want("belly"):
            out["belly"] = ring(low + 0.575 * tall)
        if want("hips"):
            out["hips"], y = max((ring(y), y) for y in np.linspace(crotch + 0.05, low + 0.56 * tall, 12))
            out["hips at"], out["hips wide"] = (y - low) * k, wide(y)
        if want("seat"):
            c = cut(crotch + 0.55)[1]
            out["seat"] = np.ptp(c[:, 2]) * k
        if want("thigh"):
            out["thigh"] = ring(crotch - 0.25, side)
        if want("calf"):
            out["calf"] = max(ring(y, side) for y in levels(0.14, 0.24, 7))
        if want("ankle"):
            out["ankle"] = min(ring(y, side) for y in levels(0.04, 0.1, 7))
        def limb(a, c, t, keep):
            d = (c - a) / np.linalg.norm(c - a)
            return girth(self.cut(P, a + (c - a) * t, d, keep)[0]) * k
        if want("upper arm"):
            out["upper arm"] = max(limb(J["l-shoulder"], J["l-elbow"], t, self.left) for t in (0.5, 0.6, 0.7))
        if want("forearm"):
            out["forearm"] = max(limb(J["l-elbow"], J["l-hand"], t, self.left) for t in (0.1, 0.2, 0.3))
        if want("neck"):
            out["neck"] = min(limb(J["neck"], J["head"], t, self.trunk) for t in (0.3, 0.5, 0.7, 0.9))
        if want("shoulders"):
            out["shoulders"] = 2 * J["l-shoulder"][0] * k
        if want("arm length"):
            out["arm length"] = (np.linalg.norm(J["l-shoulder"] - J["l-elbow"]) + np.linalg.norm(J["l-elbow"] - J["l-hand"])) * k
        return out


def show(rows):
    keys = list(next(iter(rows.values())))
    print(" " * 11 + " ".join(f"{k:>10}" for k in rows))
    for key in keys:
        print(f"{key:>10} " + " ".join(f"{r[key]:10.1f}" for r in rows.values()))
