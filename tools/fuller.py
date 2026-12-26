"""The last touch to her seat: a little further out, and rounder seen from the side.

The build does this to her finished body (build_body.py). It can also be done to a finished file, without the MakeHuman
model, so long as that file has not had it yet:

    python3 -I tools/fuller.py <body.bin without it> <new body.bin>

Every slider is a change from her body, so all her sizes get it, and his body stays as it was.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from squeeze import load, save  # noqa: E402

OUT = 0.010  # how far the fullest place comes out, in metres on a figure 172 cm tall
AT = (0.080, 0.900)  # where that is: across and up
UP, DOWN, IN, SIDE = 0.135, 0.105, 0.150, 0.090  # how far it reaches. It is gone before the fold beneath, so that stays put


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fuller(P):
    x, y, z = np.abs(P[:, 0]) - AT[0], P[:, 1] - AT[1], P[:, 2]
    r = np.hypot(x / np.where(x > 0, SIDE, IN), y / np.where(y > 0, UP, DOWN))
    out = P.copy()
    out[:, 2] -= OUT * np.cos(np.pi / 2 * np.clip(r, 0, 1)) ** 2 * smooth(-z, -0.01, 0.04)
    return out


def patch(src, dst):
    raw = load(src)
    n = struct.unpack("<I", raw[:4])[0]
    h, blob = json.loads(raw[4:4 + n]), bytearray(raw[4 + n:])
    if h.get("fuller"):
        sys.exit("This file has had it already.")
    total = h["vertices"] + len(h["joints"])
    her = np.frombuffer(bytes(blob), "<f4", total * 3, h["base"]).reshape(-1, 3).astype(float)
    new = her.copy()
    new[:h["vertices"]] = fuller(her[:h["vertices"]])
    blob[h["base"]:h["base"] + total * 12] = new.astype("<f4").tobytes()
    # His body is kept as a change from hers, so that has to give back what she gained.
    s = next(s for s in h["shapes"] if s["name"] == "male")
    d = np.zeros_like(her)
    ids = np.frombuffer(bytes(blob), "<u2", s["count"], s["ids"])
    d[ids] = np.frombuffer(bytes(blob), "<i2", s["count"] * 3, s["delta"]).reshape(-1, 3) * s["scale"]
    d -= new - her
    ids = np.where(np.abs(d).max(1) > 5e-5)[0]
    if len(ids) != s["count"]:
        sys.exit("His shape no longer fits its place in the file: rebuild instead.")
    s["scale"] = q = np.abs(d).max() / 32767
    for key, a in (("ids", ids.astype("<u2")), ("delta", np.round(d[ids] / q).astype("<i2"))):
        blob[s[key]:s[key] + a.nbytes] = a.tobytes()
    h["fuller"] = True
    head = json.dumps(h, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    save(dst, struct.pack("<I", len(head)) + head + blob)
    print(f"out by up to {np.abs(new - her).max() * 1000:.1f} mm, {int((np.abs(new - her).max(1) > 5e-5).sum())} points moved")


if __name__ == "__main__":
    patch(*sys.argv[1:3])
