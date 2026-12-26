"""Looks over a finished body.bin: folds in the skin, and whether left matches right.

    python3 -I tools/check.py assets/body.bin
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from squeeze import load  # noqa: E402


def read(path):
    raw = load(path)
    n = struct.unpack("<I", raw[:4])[0]
    h, at = json.loads(raw[4:4 + n]), 4 + n
    get = lambda o, t, c: np.frombuffer(raw, t, c, at + o)
    total = h["vertices"] + len(h["joints"])
    base = get(h["base"], "<f4", total * 3).reshape(-1, 3).astype(float)
    quads = get(h["faces"], "<u2", h["quads"] * 4).reshape(-1, 4).astype(int)
    shapes = {}
    for s in h["shapes"]:
        d = np.zeros_like(base)
        d[get(s["ids"], "<u2", s["count"])] = get(s["delta"], "<i2", s["count"] * 3).reshape(-1, 3) * s["scale"]
        shapes[s["name"]] = d
    return h, base, quads, shapes


def folds(P, quads):
    """Faces turned over against the faces beside them."""
    tri = P[quads]
    n = np.cross(tri[:, 2] - tri[:, 0], tri[:, 3] - tri[:, 1])
    size = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.maximum(size, 1e-12)
    v = np.zeros_like(P)
    for k in range(4):
        np.add.at(v, quads[:, k], n)
    for _ in range(2):
        f = v[quads].sum(1)
        v = np.zeros_like(P)
        for k in range(4):
            np.add.at(v, quads[:, k], f)
    f = v[quads].sum(1)
    return np.where((f * n).sum(1) < 0)[0]


if __name__ == "__main__":
    h, base, quads, shapes = read(sys.argv[1])
    for g, P in (("female", base), ("male", base + shapes["male"])):
        bad = folds(P, quads)
        where = P[quads[bad]].mean(1)
        head = where[:, 1] > P[h["vertices"] + 1, 1]
        print(g, "folded faces:", len(bad), "on the head:", int(head.sum()))
        for p in where[:14]:
            print("   ", (p * 100).round(1).tolist())
        body = P[:h["vertices"]]
        gap = np.concatenate([np.sqrt(((c[:, None] * [-1, 1, 1] - body[None]) ** 2).sum(2).min(1)) for c in np.array_split(body.astype("f4"), 40)])
        print(f"   left against right: at worst {gap.max() * 1000:.2f} mm apart, usually {np.median(gap) * 1000:.3f}")
