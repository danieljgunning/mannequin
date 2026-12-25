"""Makes a figure as plain as a shop mannequin: no nipples, navel or genitals, and a blank face on a true skull and jaw."""
import numpy as np


class Finish:
    """Worked out on one figure, then used on it and on every change to it. Lengths are the library's decimetres."""

    def __init__(self, lib, person, wide=0.48, calmer=6.5, full=0.07, taut=0.85):
        self.lib, self.P, self.wide, self.calmer, self.full, self.taut = lib, person, wide, calmer, full, taut
        self.near = lib.near
        self.body = {v for f in lib.faces["body"] for v in f}
        self.steps = [*self.chest(), self.navel(), self.stray(), self.groin()]
        self.blank_head()

    # --- tools
    def grow(self, seed, rings):
        out = set(seed)
        for _ in range(rings):
            out |= {n for v in out for n in self.near[v]}
        return out

    def plate(self, region, bend=3, rings=3, stiff=3e-3):
        """New places for a patch of skin, carrying on the curve of what lies round it."""
        P, region = self.P, sorted(region)
        fixed = sorted(self.grow(region, rings) - set(region))
        mid = P[fixed].mean(0)
        axes = np.linalg.svd(P[fixed] - mid)[2]
        size = np.abs(P[fixed] - mid).max()
        # Spread the points of the patch evenly first, or the crowd at its middle would stay a crowd.
        where = {v: i for i, v in enumerate(region)}
        A, B = np.eye(len(region)), np.zeros((len(region), len(fixed)))
        at = {v: i for i, v in enumerate(fixed)}
        for v in region:
            for n in self.lib.ring[v]:
                if n in where:
                    A[where[v], where[n]] -= 1 / len(self.lib.ring[v])
                else:
                    B[where[v], at[n]] += 1 / len(self.lib.ring[v])
        even = np.linalg.solve(A, B)
        flat = lambda p: (p - mid) @ axes[:2].T / size
        F = flat(P[fixed])
        R = even @ F
        r2 = lambda a, b: ((a[:, None] - b[None]) ** 2).sum(2)
        phi = lambda a, b: -r2(a, b) ** 2 * np.log(r2(a, b) + 1e-9) if bend == 3 else r2(a, b) * np.log(r2(a, b) + 1e-9)
        poly = (lambda a: np.stack([np.ones(len(a)), a[:, 0], a[:, 1], a[:, 0] ** 2, a[:, 0] * a[:, 1], a[:, 1] ** 2], 1)) if bend == 3 else (lambda a: np.hstack([np.ones((len(a), 1)), a]))
        n, m = len(F), poly(F).shape[1]
        K = np.block([[phi(F, F) + stiff * np.eye(n), poly(F)], [poly(F).T, np.zeros((m, m))]])
        return region, fixed, np.hstack([phi(R, F), poly(R)]) @ np.linalg.inv(K)[:, :n]

    # --- places
    def chest(self):
        spot = np.where(np.abs(self.lib.target("breast/nipple-size-decr")).sum(1) > 1e-5)[0]
        out = []
        for s in (1, -1):
            side = [v for v in spot if v in self.body and s * self.P[v][0] > 0]
            tip = self.P[side].mean(0)
            out.append(self.plate({v for v in self.body if np.linalg.norm(self.P[v] - tip) < self.wide and s * self.P[v][0] > 0}))
        return out

    def navel(self):
        P = self.P
        mid = [v for v in self.body if abs(P[v][0]) < 0.12 and 0.4 < P[v][1] < 2.4 and P[v][2] > 0.4]
        dent = max(mid, key=lambda v: np.mean([P[n][2] for n in self.grow({v}, 5) - self.grow({v}, 4)]) - P[v][2])
        # Wide enough for the fullest belly, where it is deeper and spreads.
        return self.plate({v for v in self.body if np.hypot(*(P[v][:2] - P[dent][:2])) < 0.62 and P[v][2] > 0.2}, bend=2)

    def stray(self):
        """One point low on the stomach stands out from the skin round it in the library's own mesh."""
        P, V = self.P, self.lib.verts
        odd = min(self.body, key=lambda v: np.linalg.norm(V[v] - [0, 0.94, 1.43]))
        return self.plate({v for v in self.body if np.linalg.norm(P[v] - P[odd]) < 0.34}, bend=2)

    def groin(self):
        P, near = self.lib.verts, self.near
        region = sorted(v for v in self.body if abs(P[v][0]) < 0.42 and -0.95 < P[v][1] < 0.35 and P[v][2] > -0.55)
        ring = sorted(self.grow(region, 2))
        at = {v: i for i, v in enumerate(ring)}
        inner = sorted(self.grow(region, 1))
        L = np.zeros((len(inner), len(ring)))
        for i, v in enumerate(inner):
            L[i, at[v]] = -1
            for n in near[v]:
                if n in at:
                    L[i, at[n]] += 1 / len(near[v])
        free = [at[v] for v in region]
        fixed = [i for i in range(len(ring)) if i not in set(free)]
        return region, [ring[i] for i in fixed], -np.linalg.pinv(L[:, free]) @ L[:, fixed]

    def blank_head(self):
        P, V, near = self.P, self.lib.verts, self.near
        head = [v for v in self.body if V[v][1] > 5.95]
        face = {v for v in head if V[v][2] > 0.95 and 6.24 < V[v][1] < 7.72}
        ears = {v for v in head if abs(V[v][0]) > 0.6 and 6.72 < V[v][1] < 7.56 and -0.2 < V[v][2] < 0.8}
        region = self.grow(face | ears, 1)
        seen, todo = set(), [min(self.body, key=lambda v: V[v][1])]
        while todo:  # what this cuts off from the rest is the inside of the mouth, nose and eyes
            v = todo.pop()
            if v not in seen and v not in region:
                seen.add(v)
                todo += near[v]
        region = sorted(self.body - seen)
        inside = set(region)
        ring = sorted(self.grow(region, 2) - inside)
        # The middle of the head, taken from the figure itself: crowns sit at quite different heights.
        heart = np.array([0, P[head][:, 1].max() - 1.08, 0.5])
        way = lambda p: (p - heart) / np.linalg.norm(p - heart, axis=1, keepdims=True)
        far = lambda p: np.linalg.norm(p - heart, axis=1)
        # The planes of the real face, without what sits on them. Only the outermost skin counts.
        skin = np.array([v for v in region if P[v][2] > 0.2 and abs(V[v][0]) < 0.72])
        D, R = way(P[skin]), far(P[skin])
        close = D @ D.T > np.cos(np.radians(5))
        top = np.array([R[c].max() for c in close])
        x, y, z = np.abs(V[skin]).T[0], V[skin][:, 1], V[skin][:, 2]
        out = R > top - 0.035
        nose = (x < 0.24) & (y > 6.72) & (y < 7.36)
        eyes = (np.abs(y - 7.27) < 0.17) & (x > 0.1) & (x < 0.55)
        mouth = (x < 0.36) & (y > 6.42) & (y < 6.78)
        self.debug = skin, out, nose, eyes, mouth
        keep = out & ~nose & ~eyes & ~mouth
        real = skin[keep]
        skull = np.random.default_rng(1).permutation([v for v in head if v not in inside and v not in set(ring)])[:420]
        known = np.concatenate([ring, skull, real]).astype(int)
        loose = np.concatenate([np.full(len(ring), 1e-6), np.full(len(skull), 1e-3), np.full(len(real), 2e-2)])

        def fit(X, Y, loose):
            k = lambda a, b: np.linalg.norm(a[:, None] - b[None], axis=2) ** 3
            one = lambda a: np.hstack([np.ones((len(a), 1)), a])
            A = np.block([[k(X, X) + np.diag(loose), one(X)], [one(X).T, np.zeros((4, 4))]])
            return np.linalg.solve(A.T, np.hstack([k(Y, X), one(Y)]).T).T[:, :len(X)]
        # Spread the points evenly, then set each at the height of the surface.
        at = {v: i for i, v in enumerate(region)}
        A, B = np.zeros((len(region),) * 2), np.zeros((len(region), 3))
        for v in region:
            for q in near[v]:
                if q in at:
                    A[at[v], at[q]] = 1 / len(near[v])
                else:
                    B[at[v]] += way(P[[q]])[0] / len(near[v])
        d = np.linalg.solve(np.eye(len(region)) - A, B)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        # The mouth, nose and eyes were deep pockets, whose points would all crowd into a few specks. Leaning each
        # point towards its furthest neighbours opens them out again.
        go = np.array([(at[v], q) for v in region for q in self.lib.ring[v]])
        out = np.array([q not in at for q in go[:, 1]])
        spot = np.array([0 if o else at[q] for o, q in zip(out, go[:, 1])])
        rim = way(P[go[:, 1]])
        for _ in range(1500):
            far_ = np.where(out[:, None], rim, d[spot])
            w = (np.linalg.norm(far_ - d[go[:, 0]], axis=1) + 1e-5) ** 0.8
            new = np.stack([np.bincount(go[:, 0], w * far_[:, k], len(d)) for k in range(3)], 1) / np.bincount(go[:, 0], w, len(d))[:, None]
            d = d + 0.5 * (new - d)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
        self.head, self.outline = region, np.concatenate([ring, skull]).astype(int)
        self.egg = heart + d * (fit(way(P[known]), d, loose) @ far(P[known]))[:, None]
        # Then the whole head again as one calm surface, read off evenly in every direction. Its hollows (brow, temples,
        # before the ears) are filled most of the way to where a taut sheet over the face would lie, it gets a slight
        # fullness where the nose and lips were, and each direction is averaged with those just round it.
        everywhere = np.array(sorted(head))
        Q = P.copy()
        Q[region] = self.egg
        low = heart[1] - 0.95  # about the edge of the jaw

        def mask(q):
            t = np.clip((q[:, 1] - low + 0.55 * np.minimum(q[:, 2] - 0.4, 0.8)) / 0.45, 0, 1)
            return t * t * (3 - 2 * t)
        k = np.arange(6000) + 0.5
        polar, round_ = np.arccos(1 - 2 * k / 6000), np.pi * (1 + 5 ** 0.5) * k
        U = np.stack([np.cos(round_) * np.sin(polar), np.cos(polar), np.sin(round_) * np.sin(polar)], 1)
        some = np.random.default_rng(2).permutation(everywhere)[:1100]
        R = fit(way(Q[some]), U, np.full(len(some), 0.02)) @ far(Q[some])
        up = mask(heart + U * R[:, None])
        out = up > 0.6
        reach = (U[out] * R[out, None] @ U.T).max(0)
        dots = U @ U.T
        taut = np.where(dots > 0.05, reach / np.maximum(dots, 0.05), 9).min(1)
        x, y, z = (U * R[:, None]).T
        R += (np.maximum(taut, R) - R) * up * self.taut + self.full * np.exp(-(x / 0.45) ** 2 - ((y + 0.22) / 0.45) ** 2) * (z > 0)
        # Even spacing matters as much as the surface: rows that alternate wide and narrow show up as ripples.
        for loosen in (10, 4, 0):
            D = way(Q[everywhere])
            near_ = np.exp((D @ U.T - 1) / (1 - np.cos(np.radians(self.calmer))))
            calm = heart + D * (near_ @ R / near_.sum(1))[:, None]
            Q[everywhere] += (calm - Q[everywhere]) * mask(Q[everywhere])[:, None]
            for _ in range(loosen):
                Q[everywhere] += 0.5 * mask(Q[everywhere])[:, None] * (self.lib.around(Q) - Q)[everywhere]
        self.whole, self.calm = everywhere, Q[everywhere]
        n = len(self.outline)
        self.follow = fit(P[self.outline], self.egg, np.concatenate([np.full(len(ring), 1e-6), np.full(n - len(ring), 3e-2)]))

    def __call__(self, f, base=False):
        f = f.copy()
        for region, fixed, solve in self.steps:
            f[region] = solve @ f[fixed]
        if base:
            f[self.whole] = self.calm
        else:
            f[self.head] = self.follow @ f[self.outline]
        return f
