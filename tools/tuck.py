"""Where her seat meets the thigh. The skin used to dive in there and the thigh swell out again below, which from the side left a
notch cut into her. Real skin doesn't go in behind the thigh: the seat rounds under and comes to rest on it. So the line of the
back of the thigh is carried on up to the seat, and whatever lies in behind that line is filled.

The build does this last to her finished body and her sliders (build_body.py). It can also be done to a finished file that has
not had it, without the MakeHuman model:

    python3 -I tools/tuck.py <body.bin without it> <new body.bin>

Every size is filled by what it needs, so one with no notch stays as it was. His body is not touched.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sculpt import refine  # noqa: E402
from squeeze import load  # noqa: E402

FOLD = (0.070, 0.785)  # a place on the fold on her usual body, across and up, by which it is found on every other
BELOW = 0.058  # the thigh is fullest this far beneath it, in metres on a figure 172 cm tall. The line starts there
LEAN = 0.02  # and goes on out by this much for its height


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def facing(P, quads):
    """Which way the skin faces at each point."""
    n = np.zeros_like(P)
    f = np.cross(P[quads[:, 2]] - P[quads[:, 0]], P[quads[:, 3]] - P[quads[:, 1]])
    for k in range(4):
        np.add.at(n, quads[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


class Tuck:
    def __init__(self, her, quads):
        self.quads, self.fine, x = quads, refine(quads, len(her)), np.abs(her[:, 0])
        self.at = np.where((np.hypot(x - FOLD[0], her[:, 1] - FOLD[1]) < 0.02) & (her[:, 2] < 0))[0]
        self.edges = np.unique(np.sort(np.vstack([quads[:, [k, (k + 1) % 4]] for k in range(4)]), axis=1), axis=0)

    def thigh(self, P, y):
        """How far back the thigh is at height y, by how far out from the middle."""
        a, b = P[self.edges[:, 0]], P[self.edges[:, 1]]
        on = (a[:, 1] - y) * (b[:, 1] - y) < 0
        a, b = a[on], b[on]
        q = a + (b - a) * ((y - a[:, 1]) / (b[:, 1] - a[:, 1]))[:, None]
        q = q[(q[:, 2] < 0.01) & (np.abs(q[:, 0]) < 0.2)]
        X = np.arange(0, 0.2, 0.0025)
        w = np.exp(-(((np.abs(q[:, 0]) - X[:, None]) / 0.007) ** 2)) * np.exp(-np.maximum(q[:, 2] - q[:, 2].min() - 0.03, 0) / 0.01) + 1e-12
        return X, (w * -q[:, 2]).sum(1) / w.sum(1)

    def __call__(self, P):
        # Measured on the skin as the page rounds it off, and more than once, or that would open the notch again.
        fold = P[self.at, 1].mean()
        X, thigh = self.thigh(self.fine(P)[:len(P)], fold - BELOW)
        out = P.copy()
        for _ in range(4):
            out[:, 2] -= self.fill(self.fine(out)[:len(P)], fold, X, thigh)
        return out

    def fill(self, P, fold, X, thigh):
        x, y, back, low = np.abs(P[:, 0]), P[:, 1], -P[:, 2], fold - BELOW
        line = np.interp(x, X, thigh) + LEAN * (y - low)
        d = line - back
        fill = np.maximum(d, 0)
        n = facing(P, self.quads)
        fill *= 1 - smooth(np.abs(n[:, 0]), 0.80, 0.97)  # not the inside of the leg
        fill *= smooth(y, low - 0.015, low + 0.02) * (1 - smooth(y, fold + 0.03, fold + 0.06)) * smooth(x, 0.008, 0.030) * (1 - smooth(x, 0.125, 0.150))
        return np.where(back > -0.01, np.minimum(fill, 0.02), 0)


def tucked(her, shapes, quads):
    """Her body and all her shapes, each a change from it. The last rows are joints, and stay."""
    n = quads.max() + 1
    do = Tuck(her[:n], quads)
    full = lambda P: np.vstack([do(P[:n]), P[n:]])  # noqa: E731
    new = full(her)
    return new, {k: full(her + d) - new if "female" in k else d for k, d in shapes.items()}


def patch(src, dst):
    import pack
    from stance import LOWER
    raw = load(src)
    at = 4 + struct.unpack("<I", raw[:4])[0]
    h = json.loads(raw[4:at])
    if h.get("tuck"):
        sys.exit("This file has had it already.")
    n, total = h["vertices"], h["vertices"] + len(h["joints"])
    get = lambda t, count, o: np.frombuffer(raw, t, count, at + o)  # noqa: E731
    her = get("<f4", total * 3, h["base"]).reshape(-1, 3).astype(float)
    quads, arm = get("<u2", h["quads"] * 4, h["faces"]).reshape(-1, 4).astype(int), get("u1", n * 2, h["arm"]).reshape(-1, 2) / 255
    shapes = {}
    for s in h["shapes"]:
        d = shapes[s["name"]] = np.zeros_like(her)
        d[get("<u2", s["count"], s["ids"])] = get("<i2", s["count"] * 3, s["delta"]).reshape(-1, 3) * s["scale"]
    him = her + shapes.pop("male")
    new, shapes = tucked(her, shapes, quads)
    c = h["crease"]
    ids, read = get("<u2", c["count"], c["ids"]), lambda o: get("<f4", c["count"] * 2, o).reshape(-1, 2).astype(float)
    creases = {"base": np.tile([c["far"], 0.0], (n, 1))}
    creases["base"][ids] = read(c["base"])
    for name, o in c["shapes"].items():
        if name != "male":
            creases[name] = creases["base"].copy()
            creases[name][ids] += read(o)
    bones = h["bones"], get("u1", n * 4, h["follows"]).reshape(-1, 4), get("u1", n * 4, h["share"]).reshape(-1, 4)
    lights = {"female": pack.light(new, arm, quads, h["joints"], LOWER), "male": get("u1", h["fine"], h["shade-male"]) / 255}
    pack.write({"female": new, "male": him}, lights, shapes, arm, quads, h["joints"], bones, creases, Path(dst))
    print(f"filled by up to {np.abs(new - her).max() * 1000:.1f} mm")


if __name__ == "__main__":
    patch(*sys.argv[1:3])
