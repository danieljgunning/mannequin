"""The last touch to his figure: from the library's bodybuilder, hunched and bow-legged, to a well-made man standing easily.

The two figures share one mesh, point for point, so where hers is the better made (how she stands, the line of a leg, the
shape of a head) he is taken part of the way to it, and what makes him a man is then drawn on top. The build does this to
the finished bodies (build_body.py). It can also be done to a finished file that has not had it, without the MakeHuman model:

    python3 -I tools/him.py <body.bin without it> <new body.bin>

His sliders are changes from this body, so they all go with it, once the old lumps are taken out of them (`softener`). Metres, on a figure 172 cm tall.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from squeeze import load, save  # noqa: E402

# How far he is taken towards her, by height. Not the chest, which is his own.
LIKE = ((0, 0.45), (0.10, 0.50), (0.45, 0.55), (0.70, 0.45), (0.82, 0.24), (0.95, 0.20), (1.08, 0.18), (1.16, 0.0), (1.44, 0.0), (1.50, 0.55), (1.72, 0.65))
# Then, by height: how far forward (he stood with his upper back behind him and his head before him)
FORWARD = ((0, 0), (0.95, 0.0), (1.05, 0.006), (1.15, 0.024), (1.25, 0.032), (1.34, 0.022), (1.42, 0.004), (1.50, -0.004), (1.72, -0.004))
# how wide, from the middle for the trunk and head
WIDE = ((0.86, 1.0), (0.95, 0.995), (1.05, 1.04), (1.13, 1.04), (1.24, 1.02), (1.32, 0.975), (1.40, 0.965), (1.46, 1.10), (1.52, 1.08), (1.58, 1.045), (1.72, 1.03))
# how deep, from the middle of the trunk
DEEP = ((0.95, 1.0), (1.10, 1.02), (1.25, 0.90), (1.38, 0.93), (1.46, 1.0), (1.72, 0.98))
# and how thick a leg is, about its own bone.
LEG = ((0.04, 1.0), (0.12, 1.06), (0.32, 1.03), (0.48, 1.06), (0.66, 1.06), (0.80, 1.0))


def by(table, y):
    x, v = np.array(table).T
    t = np.interp(y, x, np.arange(len(x)))
    i = np.clip(t.astype(int), 0, len(x) - 2)
    t = t - i
    m = np.gradient(v, x)  # a smooth curve through them, so that no height shows as a ring
    h = x[i + 1] - x[i]
    return (1 + 2 * t) * (1 - t) ** 2 * v[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * v[i + 1] + t * t * (t - 1) * h * m[i + 1]


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def even(P, quads, much, times, back=-0.62):
    """Relax lumps where `much` is above zero, without the form shrinking, or by less if `back` is less."""
    n = len(much)
    e = np.vstack([quads[:, [k, (k + 1) % 4]] for k in range(4)])
    e = np.unique(np.sort(e, 1), axis=0)
    count = np.maximum(np.bincount(e.ravel(), minlength=n), 1)[:, None]
    P = P.copy()
    for t in range(times):
        for k in (0.60, back):
            near = np.zeros((n, 3))
            np.add.at(near, e[:, 0], P[e[:, 1]])
            np.add.at(near, e[:, 1], P[e[:, 0]])
            P[:n] += k * much[:, None] * (near / count - P[:n])
    return P


# With the arms down. How wide his trunk is made there: it ran out over the ribs and in again far above the waist, where a
# man's narrows evenly from the armpit down (measured from the owner's pictures, against the width of the shoulders).
RIBS = ((0.90, 1.0), (0.96, 0.985), (1.00, 0.97), (1.04, 0.975), (1.07, 0.998), (1.10, 1.045), (1.13, 1.045), (1.16, 0.995), (1.19, 0.935), (1.22, 0.92), (1.25, 0.94), (1.28, 0.975), (1.32, 1.0))
# And how far the front of it comes out: a man's chest is fullest high up, and his ribs fall away beneath it.
FRONT = ((1.02, 0.0), (1.10, -0.003), (1.17, -0.007), (1.21, -0.004), (1.26, 0.0), (1.32, 0.006), (1.36, 0.006), (1.42, 0.0))
# With little muscle the library gives him a barrel of ribs over a pinched waist: this much is taken off, across and in front.
LEAN = ((0.98, 0.0), (1.03, 0.022), (1.07, 0.0), (1.10, -0.05), (1.14, -0.085), (1.18, -0.075), (1.23, -0.035), (1.28, 0.0))
SINK = ((0.98, 0.0), (1.03, -0.007), (1.10, -0.013), (1.17, -0.022), (1.22, -0.017), (1.27, -0.004), (1.31, 0.0))
HANG = 0.56  # as in js/body.js


def hang(P, a, S, angle):
    """Lower the arms by `angle`, as the page does, or lift them again with it turned round."""
    k = np.where(P[:, 0] < 0, -1, 1)
    c, s = np.cos(angle * a), np.sin(angle * a)
    x, y = P[:, 0] * k - S[0], P[:, 1] - S[1]
    return np.stack([k * (S[0] + x * c + y * s), S[1] - x * s + y * c, P[:, 2]], 1)


def beneath(x):
    """The lower edge of his chest: up a little to the breastbone, and up into the armpit. The same as `edge` in js/skin.js."""
    return 1.208 + 5 * np.where(x > 0.08, x - 0.08, 0.8 * (0.08 - x)) ** 2 + 25 * np.maximum(x - 0.14, 0) ** 2


def plates(D):
    """The two plates of his chest, 0 to 1 at each point, with the arms down."""
    x, y = np.abs(D[:, 0]), D[:, 1]
    e = beneath(x)
    return smooth(D[:, 2], 0.02, 0.07) * smooth(y, e - 0.014, e + 0.034) * (1 - smooth(y, 1.27, 1.39)) * smooth(x, -0.010, 0.045) * (1 - smooth(x, 0.135, 0.185))


def him(M, F, quads, arm, names):
    """`arm` is how far each point belongs to an arm; the joints follow the points, in the order of `names`."""
    n = len(arm)
    J = {k: n + i for i, k in enumerate(names)}
    far = np.array([1.0 if k in ("l-elbow", "l-hand") else 0.5 if k == "l-shoulder" else 0.0 for k in names])
    a = np.concatenate([arm, far])
    S = M[J["l-shoulder"]]
    level = M[:, 1] * (1 - a) + S[1] * a  # an arm goes wherever its shoulder goes
    P = M + (F - M) * (by(LIKE, np.clip(level, 0, 1.72)) * (1 - a))[:, None]

    # Legs, each about the line from hip to knee to ankle.
    y, side = P[:, 1], np.sign(P[:, 0])
    line = np.array([P[J[k]] for k in ("l-ankle", "l-knee", "l-upper-leg")])
    cx, cz = np.interp(y, line[:, 1], line[:, 0]), np.interp(y, line[:, 1], line[:, 2])
    k = by(LEG, np.clip(y, 0.04, 0.80)) - 1
    k = np.where(y < 0.80, k, 0) * (1 - a)
    P[:, 0] += k * (P[:, 0] - side * cx)
    P[:, 2] += k * (P[:, 2] - cz)

    # Trunk and head.
    level = P[:, 1] * (1 - a) + S[1] * a
    t = np.clip(level, 0.86, 1.72)
    reach = np.minimum(np.abs(P[:, 0]), S[0] + 0.02)  # what lies out along an arm moves with the shoulder and isn't stretched
    P[:, 0] += side * reach * (by(WIDE, t) - 1)
    t = np.clip(level, 0.95, 1.72)
    P[:, 2] += (P[:, 2] - 0.02) * (by(DEEP, t) - 1) * (1 - a)
    P[:, 2] += by(FORWARD, np.clip(level, 0, 1.72))

    # The lumps at the waist, on the hip bones and down the spine.
    y, z = P[:n, 1], P[:n, 2]
    trunk = smooth(y, 0.84, 0.92) * (1 - smooth(y, 1.34, 1.42)) * (1 - smooth(arm, 0.0, 0.15))
    P = even(P, quads, trunk, 14)
    x, y = np.abs(P[:n, 0]), P[:n, 1]
    P = even(P, quads, 0.9 * trunk * smooth(x, 0.06, 0.10) * (1 - smooth(y, 1.02, 1.10)), 30, -0.5)  # the hip bones
    # The front of the chest is laid quite flat. Then it rises as two broad plates, not domes: even across, running up into the
    # shoulder, with a soft edge beneath that climbs a little to the outside. A dome here looks like a bust.
    y, z = P[:n, 1], P[:n, 2]
    front = smooth(z, 0.02, 0.07) * (1 - smooth(arm, 0.0, 0.25))
    # One plain surface is drawn through all of it, since the mesh is so fine at the nipples that relaxing it leaves them standing.
    x = np.abs(P[:n, 0])
    on = np.where((x < 0.150) & (y > 1.04) & (y < 1.42) & (front > 0.3))[0]
    terms = lambda x, y: np.stack([(x / 0.15) ** (2 * i) * ((y - 1.23) / 0.19) ** j for i in range(4) for j in range(5 - i)], 1)
    crowd = np.array([(np.hypot(P[on, 0] - P[v, 0], P[on, 1] - P[v, 1]) < 0.02).sum() for v in on])  # so that a dense spot has no more say
    w = 1 / np.sqrt(crowd)
    fit = np.linalg.lstsq(terms(x[on], y[on]) * w[:, None], z[on] * w, rcond=None)[0]
    k = smooth(y[on], 1.07, 1.14) * (1 - smooth(y[on], 1.31, 1.38)) * (1 - smooth(x[on], 0.115, 0.148))
    P[on, 2] += k * (terms(x[on], y[on]) @ fit - z[on])
    P = even(P, quads, 0.9 * front * smooth(y, 1.05, 1.12) * (1 - smooth(y, 1.34, 1.40)), 8, -0.3)
    # The same again lower down, or a dimple is left where the library has a navel.
    x, y, z = P[:n, 0], P[:n, 1], P[:n, 2]
    on = np.where((np.abs(x) < 0.075) & (y > 0.93) & (y < 1.13) & (z > 0.05) & (arm < 0.1))[0]
    terms = lambda x, y: np.stack([(x / 0.075) ** (2 * i) * ((y - 1.03) / 0.10) ** j for i in range(3) for j in range(4 - i)], 1)
    w = 1 / np.sqrt([(np.hypot(x[on] - x[v], y[on] - y[v]) < 0.015).sum() for v in on])
    fit = np.linalg.lstsq(terms(x[on], y[on]) * w[:, None], z[on] * w, rcond=None)[0]
    k = smooth(y[on], 0.94, 0.985) * (1 - smooth(y[on], 1.075, 1.12)) * (1 - smooth(np.abs(x[on]), 0.035, 0.072))
    P[on, 2] += k * (terms(x[on], y[on]) @ fit - z[on])
    # The rest is done with his arms down, which is how he is seen: made with them out, the armpit folds in on itself.
    S = P[J["l-shoulder"]].copy()
    D = hang(P, a, S, HANG)
    x, y = np.abs(D[:, 0]), np.clip(D[:, 1], 0.90, 1.32)
    D[:, 0] *= 1 + (by(RIBS, y) - 1) * (1 - smooth(a, 0.15, 0.6)) * smooth(x, 0.02, 0.09)
    x, y, z = np.abs(D[:n, 0]), D[:n, 1], D[:n, 2]
    D[:n, 2] += by(FRONT, np.clip(y, 1.02, 1.42)) * smooth(z, 0.02, 0.08) * (1 - smooth(x, 0.10, 0.17))
    # The shoulders are broad and round, widest a hand's breadth below the top.
    D[:n, 0] += np.sign(D[:n, 0]) * 0.010 * smooth(x, 0.17, 0.225) * np.exp(-((y - 1.315) / 0.060) ** 2)
    # The front of the shoulder comes forward to meet the chest, and the back of it to meet the back.
    x, y, z = np.abs(D[:n, 0]), D[:n, 1], D[:n, 2]
    D[:n, 2] += 0.016 * np.exp(-(((x - 0.178) / 0.034) ** 2 + ((y - 1.325) / 0.050) ** 2)) * smooth(z, 0.02, 0.05)
    # The chest runs into the arm over the armpit, as a fold with some thickness to it.
    D[:n, 2] += 0.010 * np.exp(-(((x - 0.158) / 0.026) ** 2 + ((y - 1.280) / 0.034) ** 2)) * smooth(z, 0.0, 0.04)
    # An arm is a little fuller, about its own middle.
    e, w = D[J["l-shoulder"]], D[J["l-elbow"]]
    t = np.clip((e[1] - y) / (e[1] - w[1]), 0, 1)
    k = 0.10 * smooth(arm, 0.7, 1.0) * smooth(t, 0.10, 0.35) * (1 - smooth(t, 0.75, 1.0)) * (y > w[1])
    D[:n, 0] += k * (D[:n, 0] - np.sign(D[:n, 0]) * (e[0] + (w[0] - e[0]) * t))
    D[:n, 2] += k * (z - (e[2] + (w[2] - e[2]) * t))
    # The armpits are eased, front and back, until chest, shoulder and arm run into each other.
    x, y = np.abs(D[:n, 0]), D[:n, 1]
    pit = np.exp(-(((x - 0.168) / 0.040) ** 2 + ((y - 1.300) / 0.062) ** 2) ** 2)
    D = even(D, quads, 0.9 * pit, 16, -0.35)
    inner = smooth(arm, 0.4, 0.8) * smooth(y, 1.12, 1.18) * (1 - smooth(y, 1.27, 1.31)) * (1 - smooth(x, 0.185, 0.21))
    D = even(D, quads, 0.9 * inner, 14, -0.5)  # and the inside of the arm, which was creased
    side = smooth(y, 1.02, 1.08) * (1 - smooth(y, 1.24, 1.29)) * smooth(x, 0.08, 0.12) * (1 - smooth(arm, 0.1, 0.4))
    D = even(D, quads, 0.9 * side, 14, -0.5)
    D[:n, 2] += 0.008 * plates(D[:n])
    P = hang(D, a, S, -HANG)

    # The slope from the neck to the shoulder is filled.
    x, y = np.abs(P[:n, 0]), P[:n, 1]
    P[:n, 1] += 0.011 * np.exp(-((x - 0.075) / 0.038) ** 2) * smooth(y, 1.36, 1.41) * (1 - smooth(y, 1.47, 1.53)) * (1 - smooth(arm, 0.2, 0.8))

    # A rounder seat.
    x, y, z = np.abs(P[:n, 0]) - 0.075, P[:n, 1] - 0.885, P[:n, 2]
    r = np.hypot(x / 0.10, y / np.where(y > 0, 0.12, 0.085))
    P[:n, 2] -= 0.006 * np.cos(np.pi / 2 * np.clip(r, 0, 1)) ** 2 * smooth(-z, -0.01, 0.04)
    P[:, 1] -= P[:n, 1].min()
    return P


def his(name):
    return name.startswith("male-") or name.endswith("-male")


def softener(P, arm, S):
    """For his sliders, each a change from his body `P`. They were made on the old one, so taking muscle away would leave the
    print of the old stomach and chest in him. Only the broad change is kept there: each point takes the average of all
    within a few centimetres, and a crowded spot, like the navel, has no more say than any other."""
    n = len(arm)
    y = P[:n, 1]
    much = 0.95 * smooth(y, 0.90, 0.98) * (1 - smooth(y, 1.32, 1.42)) * (1 - smooth(arm, 0.0, 0.15))
    on, near = np.where(much > 0)[0], np.where((y > 0.80) & (y < 1.50) & (arm < 0.3))[0]
    Q = P[near]
    apart = lambda A: ((A[:, None] - Q[None]) ** 2).sum(2)
    crowd = np.concatenate([np.exp(-apart(A) / 0.012 ** 2).sum(1) for A in np.array_split(Q, 8)])
    W = np.exp(-apart(P[on]) / 0.040 ** 2) / crowd
    W /= W.sum(1, keepdims=True)

    D = hang(P[:n], arm, S, HANG)
    flat = 0.014 * plates(D)
    trunk = 1 - smooth(arm, 0.15, 0.6)
    lean = D[:, 0] * by(LEAN, np.clip(D[:, 1], 0.98, 1.28)) * smooth(np.abs(D[:, 0]), 0.02, 0.09) * trunk
    sink = by(SINK, np.clip(D[:, 1], 0.98, 1.31)) * smooth(D[:, 2], 0.0, 0.08) * trunk

    def soften(d, name):
        out = d.copy()
        out[on] += much[on, None] * (W @ d[near] - d[on])
        if name.startswith("male-min"):
            out[:n, 0] += lean
            out[:n, 2] += sink - 0.5 * flat  # with little muscle his chest is flat, and not soft
        return np.where(np.abs(d).max(1, keepdims=True) > 5e-5, out, 0)
    return soften


def patch(src, dst):
    from check import read
    from library import JOINTS
    from pack import light
    from stance import LOWER
    raw = load(src)
    at = 4 + struct.unpack("<I", raw[:4])[0]
    h, F, quads, shapes = read(src)
    if h.get("him"):
        sys.exit("This file has had it already.")
    n, blob = h["vertices"], bytearray(raw[at:])
    arm = np.frombuffer(raw, "u1", n * 2, at + h["arm"]).reshape(-1, 2) / 255
    P = him(F + shapes["male"], F, quads, arm.max(1), h["joints"])
    d = P - F
    ids = np.where(np.abs(d).max(1) > 5e-5)[0]
    q = np.abs(d).max() / 32767
    s = next(s for s in h["shapes"] if s["name"] == "male")
    end = max(s["ids"] + s["count"] * 2, s["delta"] + s["count"] * 6)
    if s["ids"] + len(ids) * 2 > s["delta"] or s["delta"] + len(ids) * 6 > end + 3:
        sys.exit("His shape no longer fits its place in the file: rebuild instead.")
    s["count"], s["scale"] = len(ids), q
    lit = np.round(light(P, arm, quads, JOINTS, LOWER) * 255).astype("u1")
    for o, a in ((s["ids"], ids.astype("<u2")), (s["delta"], np.round(d[ids] / q).astype("<i2")), (h["shade-male"], lit)):
        blob[o:o + a.nbytes] = a.tobytes()
    soften = softener(P, arm.max(1), P[n + h["joints"].index("l-shoulder")])
    for s in h["shapes"]:
        if his(s["name"]):
            ids = np.frombuffer(raw, "<u2", s["count"], at + s["ids"])
            d = soften(shapes[s["name"]], s["name"])[ids]
            s["scale"] = q = max(np.abs(d).max() / 32767, 1e-9)
            a = np.round(d / q).astype("<i2")
            blob[s["delta"]:s["delta"] + a.nbytes] = a.tobytes()
    h["him"] = True
    head = json.dumps(h, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    save(dst, struct.pack("<I", len(head)) + head + blob)
    print(f"moved by up to {np.abs(P - F - shapes['male']).max() * 100:.1f} cm, {P[:n, 1].max() * 100:.1f} cm tall")


if __name__ == "__main__":
    patch(*sys.argv[1:3])
