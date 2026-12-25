"""The bust and the seat, as soft forms resting on the body beneath, in place of the library's own.

First the skin is laid as it would be with nothing there, by carrying on the curve of what lies round the place. Then each
side is raised from it: a dome of a given height on a base that hardly moves, let down a little by its own weight. How it
meets the skin round it differs by direction: a long easy slope above, a soft crease beneath. One number, its size, sets all
of it, so a slider changes how much there is and not where it sits. Lengths are the library's decimetres.
"""
import numpy as np


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


FAR = 0.6  # how far from the crease it is still worth knowing the way to it


class Flesh:
    def __init__(self, lib, P, arm, at, reach, back=False, sizes=None, gap=0.05):
        """`at` is the middle of one side, across and up; `reach` how far the place goes: in, out, up, down."""
        self.back, self.sizes, self.lib = -1 if back else 1, sizes, lib
        used = np.array(lib.used)
        self.axis = np.array([0, 0, 0.35 if not back else 0.45])
        flat = self.flat(P)
        x, y = np.abs(flat[:, 0]), flat[:, 1]
        side = np.where(x < at[0], reach[0], reach[1])
        high = np.where(y > at[1], reach[2], reach[3])
        place = np.zeros(len(P), bool)
        place[used] = True
        facing = self.back * (P[:, 2] - self.axis[2]) > -0.6
        place &= (((x - at[0]) / side) ** 2 + ((y - at[1]) / high) ** 2 < 1) & (arm < 0.35) & facing
        if gap:
            place &= np.abs(P[:, 0]) > gap
        self.place = np.where(place)[0]
        ring = set(self.place.tolist())
        inside = set(ring)
        for _ in range(3):
            ring |= {n for v in ring for n in lib.near[v]}
        self.round = np.array(sorted(ring - inside))
        near = lambda y, x=at[0], w=0.35: [v for v in used if abs(abs(P[v][0]) - x) < w and abs(P[v][1] - y) < 0.16 and self.back * P[v][2] > 0 and arm[v] < 0.02]
        self.ends = [near(at[1] + reach[2]), near(at[1] - reach[3] - 0.1), near(at[1] - reach[3] - 0.1, 1.15, 0.22)] if back else None
        self.lay = None if back else self.sheet(flat)
        # The neighbours of each point, padded to the same number with itself at no weight.
        most = max(len(lib.ring[v]) for v in self.place)
        self.beside = np.array([sorted(lib.ring[v]) + [v] * (most - len(lib.ring[v])) for v in self.place])
        self.shares = np.array([[1 / len(lib.ring[v])] * len(lib.ring[v]) + [0] * (most - len(lib.ring[v])) for v in self.place])[:, :, None]
        self.at = at
        self.leg = np.where(np.isin(np.arange(len(P)), used) & (arm < 0.02) & (self.back * (P[:, 2] - self.axis[2]) > -0.3) & (P[:, 1] < at[1] - 1.2) & (P[:, 1] > at[1] - 3.2))[0]
        # The middle of each side, as shares of the points nearest it on the bare skin.
        W = flat[self.place] if back else self.lay @ flat[self.round]
        self.hub = []
        for s in (1, -1):
            d = np.linalg.norm(W - [s * at[0], at[1]], axis=1)
            k = np.exp(-(d / 0.18) ** 2)
            self.hub.append(k / k.sum())

    def flat(self, P):
        """Unrolled: how far round the body, and how high."""
        d = P - self.axis
        return np.stack([1.25 * np.arctan2(d[:, 0], self.back * d[:, 2]), P[:, 1]], 1)

    def sheet(self, flat):
        """The places of the points inside, as shares of those round them: evenly spread, on the smoothest skin that joins up."""
        inside, round_ = self.place, self.round
        at, on = {v: i for i, v in enumerate(inside)}, {v: i for i, v in enumerate(round_)}
        A, B = np.eye(len(inside)), np.zeros((len(inside), len(round_)))
        for v in inside:
            for n in self.lib.ring[v]:
                if n in at:
                    A[at[v], at[n]] -= 1 / len(self.lib.ring[v])
                else:
                    B[at[v], on[n]] += 1 / len(self.lib.ring[v])
        F = flat[round_]
        R = np.linalg.solve(A, B) @ F
        r2 = lambda a, b: ((a[:, None] - b[None]) ** 2).sum(2)
        phi = lambda a, b: r2(a, b) * np.log(r2(a, b) + 1e-9)
        one = lambda a: np.hstack([np.ones((len(a), 1)), a])
        n = len(F)
        K = np.block([[phi(F, F) + 2e-2 * np.eye(n), one(F)], [one(F).T, np.zeros((3, 3))]])
        return np.hstack([phi(R, F), one(R)]) @ np.linalg.inv(K)[:, :n]

    def bare(self, P):
        """The skin as it would be with nothing there."""
        if self.lay is not None:
            return self.lay @ P[self.round]
        # The library's seat is a shelf. It is taken off level, from the small of the back to the back of the thigh.
        (_, y1, z1), (_, y2, z2), (_, _, thigh) = (P[v].mean(0) for v in self.ends)
        W = P[self.place]
        u = np.clip((W[:, 1] - y2) / (y1 - y2), 0, 1)
        level = z2 + (z1 - z2) * u - 0.10 * 4 * u * (1 - u)
        level -= np.clip(z2 - thigh + 0.02, 0, 0.3) * (1 - smooth(u, 0.15, 0.6))  # flush with the thigh, or the leg steps back out below the seat
        level -= 0.20 * np.exp(-(W[:, 0] / 0.4) ** 2) * smooth(u, 0.35, 0.85)  # the base of the spine stands out a little
        d, k = W[:, 2] - level, 0.16
        W[:, 2] = level + np.where(d > k, d, np.where(d < -k, 0, (d + k) ** 2 / (4 * k)))
        return W

    def about(self, r, e, up, f):
        """For places `r` from the middle of one side: which way each lies, how to mix a setting by direction, and how far out
        it is, where 1 is the edge."""
        far = np.linalg.norm(r, axis=1)
        a, b = r @ e, r @ up
        l = np.maximum(np.hypot(a, b), 1e-9)
        a, b = a / l, b / l
        out_, in_, up_, down = np.clip(a, 0, 1) ** 2, np.clip(-a, 0, 1) ** 2, np.clip(b, 0, 1) ** 2, np.clip(-b, 0, 1) ** 2
        by = lambda k: out_ * f[k + " out"] + in_ * f[k + " in"] + up_ * f[k + " up"] + down * f[k + " down"]
        reach = 1 / np.sqrt(out_ / f["out"] ** 2 + in_ / f["in"] ** 2 + up_ / f["up"] ** 2 + down / f["down"] ** 2)
        # The lower corners: fuller than an oval on the outside, so the edge beneath runs across and not up and away, and less
        # full on the inside, where it climbs to the middle.
        reach = reach * (1 + 4 * down * (out_ * f.get("square", 0) + in_ * f.get("square in", 0)))
        return a, b, by, far / reach, reach

    def form(self, size):
        """What `sizes` says for a size between its ends, which are -1, 0 and 1."""
        a, b, c = (self.sizes[k] for k in ("small", "middle", "large"))
        return {k: np.interp(size, [-1, 0, 1], [a[k], b[k], c[k]]) + (max(abs(size) - 1, 0) * (c[k] - b[k] if size > 0 else a[k] - b[k])) for k in b}

    def __call__(self, P, size):
        """The skin with this laid on. `line` is left holding, for each point of the place, how far below the crease under
        the seat it is, and how clear the crease is there: too fine for the mesh, so the page draws it (js/skin.js)."""
        f, P0, P = self.form(size), P, P.copy()
        W = self.bare(P)
        out, rim, below = W.copy(), np.ones(len(W)), np.zeros(len(W))
        line = np.stack([np.full(len(W), FAR), np.zeros(len(W))], 1)
        for s, hub in zip((1, -1), self.hub):
            c = hub @ W + [0, f["rise"], 0]
            turn, dip = np.radians(f["turn"]), np.radians(f["dip"])
            n = np.array([s * np.sin(turn), 0, self.back * np.cos(turn)])  # straight out from the body here
            e = np.array([s * np.cos(turn), 0, -self.back * np.sin(turn)])  # away from the middle
            up = np.array([0, 1.0, 0])
            way = n * np.cos(dip) - up * np.sin(dip)
            # The mesh is coarse, so its rows are first drawn in towards where the seat will meet the thigh.
            for again in range(2 if f.get("gather") else 1):
                a, b, by, t, reach = self.about(W - c, e, up, f)
                # The top need not be over the middle: the rings of the dome slide out towards it as they climb, the edge stays.
                for _ in range(40 if f.get("peak") else 0):
                    a, b, by, u, reach = self.about(W - c - e * (f["peak"] * np.clip(1 - t, 0, 1))[:, None], e, up, f)
                    t = 0.5 * (t + u)
                near = np.clip(-b, 0, 1) ** 0.5 * (t < 1.6) * (s * W[:, 0] > 0)
                if not again and f.get("gather"):
                    d = (t - 1) * reach
                    W[:, 1] += f["gather"] * d * np.exp(-(d / 0.35) ** 2) * near
            in_, down = np.clip(-a, 0, 1) ** 2, np.clip(-b, 0, 1) ** 2
            soft = np.minimum(1, by("soft") * np.minimum(t, 1) ** 1.5)  # only towards the edge: the top of it is always round
            on = (t < 1) & (s * W[:, 0] > 0)
            q = np.pi / 2 * np.minimum(t, 1)
            # A dome meets the skin at a corner and a bell runs out into it. Each direction is some of both.
            spread = (1 - soft) * (np.sin(q) - np.minimum(t, 1))
            full = f["full"] + in_ * (f.get("full in", f["full"]) - f["full"])  # fuller towards the middle, where the two sides meet
            full = full + down * (f.get("full down", f["full"]) - f["full"])  # and rounder beneath, where it tucks in under itself
            high = (1 - soft) * np.maximum(np.cos(q), 0) ** full + soft * np.cos(q) ** 2
            move = (e * a[:, None] + up * b[:, None]) * (spread * reach)[:, None] + way * (f["height"] * high)[:, None]
            move -= up * (f["sag"] * high ** 1.5)[:, None]
            out[on] += move[on]
            near = on & (np.abs(W[:, 0]) < 0.5) & (self.back < 0)  # the two sides press together but never cross
            out[near, 0] = s * np.maximum(s * out[near, 0], 0.8 * s * W[near, 0])
            # The crease beneath: clearest near the middle, gone before it reaches the outside of the thigh.
            here = (s * W[:, 0] > 0) & (t < 1.6)
            across = s * (W[:, 0] - c[0]) / f["out"]
            line[here, 0] = np.clip((t - 0.97) * reach, -FAR, FAR)[here]
            line[here, 1] = (f.get("line", 0) * smooth(down, 0.15, 0.55) * smooth(np.abs(W[:, 0]), 0.08, 0.4) * (1 - smooth(across, 0.7, 1.15)) * (1 - smooth(np.abs(line[:, 0]), 0.35, FAR)))[here]
            below[here] = np.maximum(below[here], smooth(t, 1.0, 1.3)[here])
            rim[on] = smooth(t[on], 0.55, 0.95) * (1 - f.get("keep", 0.6) * down[on]) * (1 - f.get("meet", 0) * in_[on])
        P[self.place] = out
        self.line = line
        # Where it runs out into the rest, the two are eased together.
        for _ in range(6):
            P[self.place] += 0.5 * rim[:, None] * ((P[self.beside] * self.shares).sum(1) - P[self.place])
        if self.back < 0:  # and the top of the thigh runs on from under the seat without a ridge
            leg = rim * smooth(self.at[1] - W[:, 1], 0.6, 1.0) * (below if f.get("keep") else 1)
            for _ in range(22):
                P[self.place] += 0.5 * leg[:, None] * ((P[self.beside] * self.shares).sum(1) - P[self.place])
        if f.get("swell"):  # the thigh rounds out from the same line, and settles back into the leg
            for s, hub in zip((1, -1), self.hub):
                c, on = hub @ self.bare(P0) + [0, f["rise"], 0], self.leg[s * P[self.leg, 0] > 0]
                turn, up = np.radians(f["turn"]), np.array([0, 1.0, 0])
                e = np.array([s * np.cos(turn), 0, -self.back * np.sin(turn)])
                a, b, _, t, reach = self.about(P[on] - c, e, up, f)
                d = np.clip((t - 1) * reach, 0, None) / 0.45
                x = np.abs(P[on, 0])
                P[on, 2] += self.back * f["swell"] * d * np.exp(1 - d) * smooth(-b, 0.3, 0.7) * smooth(x, 0.05, 0.4) * (1 - smooth(x, 1.0, 1.6))
        if f.get("touch"):  # the inner sides lean in until they rest against each other: the mesh is coarse, so its columns are drawn in
            x, y = P[self.place, 0], P[self.place, 1] - self.at[1] - f["rise"] + 0.1
            P[self.place, 0] = x * (1 - f["touch"] * np.exp(-(x / 0.32) ** 2) * np.exp(-(np.abs(y) / 0.62) ** 3))
        if f.get("part"):  # the two sides rest against each other, with a narrow line between them
            x, y = np.abs(P[self.place, 0]), P[self.place, 1] - self.at[1]
            P[self.place, 2] -= self.back * f["part"] * np.exp(-(x / 0.14) ** 2) * (1 - smooth(y, 0.05, 0.65)) * smooth(y, -0.75, -0.4)
        return P
