"""Helpers for pack.py: the same smoothing the page does, and how much light reaches each point."""
import numpy as np


class refine:
    """One round of Catmull-Clark, in exactly the order js/body.js makes its points."""

    def __init__(self, quads, count):
        edge, ends, sides, of = {}, [], [], np.zeros_like(quads, dtype=np.int64)
        for f, q in enumerate(quads.astype(int).tolist()):
            for k in range(4):
                a, b = q[k], q[(k + 1) % 4]
                key = (a, b) if a < b else (b, a)
                e = edge.get(key)
                if e is None:
                    e = edge[key] = len(ends)
                    ends.append((a, b))
                    sides.append([f, -1])
                else:
                    sides[e][1] = f
                of[f, k] = e
        self.q, self.V = quads.astype(int), count
        self.ends, self.sides = np.array(ends), np.array(sides)
        E, F = len(ends), len(quads)
        self.valence = np.bincount(self.ends.ravel(), minlength=count)
        self.rim = np.zeros(count, bool)
        self.rim[self.ends[self.sides[:, 1] < 0].ravel()] = True
        tri = []
        for k in range(4):
            v, e, p, c = self.q[:, k], count + of[:, k], count + of[:, (k + 3) % 4], count + E + np.arange(F)
            tri += [np.stack([v, e, c], 1), np.stack([v, c, p], 1)]
        self.index = np.vstack(tri)

    def __call__(self, P):
        P = P[:self.V]
        face = P[self.q].mean(1)
        pair = P[self.ends].sum(1)
        two = self.sides[:, 1] >= 0
        mid = np.where(two[:, None], (pair + face[self.sides[:, 0]] + face[self.sides[:, 1]]) / 4, pair / 2)
        R, Q = np.zeros_like(P), np.zeros_like(P)
        for s in (0, 1):
            np.add.at(R, self.ends[:, s], pair)
        for k in range(4):
            np.add.at(Q, self.q[:, k], face)
        n = np.maximum(self.valence, 1)[:, None]
        old = np.where((self.rim | (self.valence == 0))[:, None], P, (Q / n + R / n + (n - 3) * P) / n)
        return np.vstack([old, mid, face])


def normals_of(P, tri):
    c = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    n = np.zeros_like(P)
    for k in range(3):
        np.add.at(n, tri[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def shade(P, tri, shoulder, member, lower, dirs=160):
    """How open to the light each point is, with the arms hanging. 1 is fully open."""
    # Hang the arms as js/body.js does.
    P = P.copy()
    for s in (1, -1):
        w = np.clip(member * s, 0, 1)
        i = w > 0
        c, n = np.cos(-lower * w[i]), np.sin(-lower * w[i])
        x, y = P[i, 0] * s - shoulder[0], P[i, 1] - shoulder[1]
        P[i, 0], P[i, 1] = (shoulder[0] + x * c - y * n) * s, shoulder[1] + x * n + y * c
    N = normals_of(P, tri)
    # Every point and the middle of every edge: closer together than the grid, so no gaps.
    edges = np.unique(np.sort(np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0)
    cloud = np.vstack([P, (P[edges[:, 0]] + P[edges[:, 1]]) / 2]).astype("f4")
    k = np.arange(dirs) + 0.5
    phi, th = np.arccos(1 - 2 * k / dirs), np.pi * (1 + 5 ** 0.5) * k
    D = np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], 1)
    cell, near = 0.006, 0.010
    lit, total = np.zeros(len(P)), np.zeros(len(P))
    for d in D:
        a = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0])
        a /= np.linalg.norm(a)
        b = np.cross(d, a)
        uv = lambda q: np.stack([(q @ a + 1.2) / cell, (q @ b + 1.2) / cell], 1).astype(int)
        size = int(2.4 * 2 / cell)
        grid = np.full(size * size, -9.0, "f4")
        c = uv(cloud)
        np.maximum.at(grid, c[:, 0] * size + c[:, 1], cloud @ d.astype("f4"))
        cos = N @ d
        i = np.where(cos > 0.02)[0]
        c = uv(P[i] + N[i] * 0.004)
        # Light from above counts for more than light from the floor.
        w = cos[i] * (0.75 + 0.25 * d[1])
        lit[i] += w * (grid[c[:, 0] * size + c[:, 1]] < P[i] @ d + near)
        total[i] += w
    s = lit / np.maximum(total, 1e-6)
    # Even out the grain.
    pairs = np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    for _ in range(3):
        n, c = s.copy(), np.ones(len(s))
        for x, y in ((0, 1), (1, 0)):
            np.add.at(n, pairs[:, x], s[pairs[:, y]])
            np.add.at(c, pairs[:, x], 1)
        s = n / c
    return np.clip(s, 0, 1)
