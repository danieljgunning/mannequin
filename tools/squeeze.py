"""How body.bin is packed for the page, about a third of the size it would otherwise be to download.

The other scripts work on it unpacked: `load()` and `save()` do the packing, so they never see it. Nothing that shows is lost:
places are kept to a thousandth of a millimetre, and what each shape changes to a hundredth.

Every list is kept as whole numbers, each as its difference from the one before, small ones first whichever way they go, with
all the low bytes together and then all the high ones. That leaves long runs of the same few values, which is what the zip that
web servers put on files is good at. js/body.js undoes it. The two figures as they come are first and the shapes for the
sliders after, so the page can show either while the rest is on its way.
"""
import json
import struct
from pathlib import Path

import numpy as np

PLACE, MOVE, FAR, CLEAR = 1e-6, 1e-5, 1e-5, 1e-4  # metres to a step, and for how clear the crease is a share of 1


def put(out, a, size):
    """Adds a list of whole numbers, `size` bytes each. Returns where it is."""
    d = np.diff(np.asarray(a, dtype=np.int64).ravel(), prepend=0)
    z = (d << 1) ^ (d >> 63)
    if z.max(initial=0) >> (8 * size):
        raise ValueError("a number is too big for its place")
    at = len(out)
    for k in range(size):
        out.extend(((z >> (8 * k)) & 255).astype("u1").tobytes())
    return at


def take(b, at, n, size):
    z = sum(np.frombuffer(b, "u1", n, at + k * n).astype(np.int64) << (8 * k) for k in range(size))
    return np.cumsum((z >> 1) ^ -(z & 1))


def parts(raw):
    n = struct.unpack("<I", raw[:4])[0]
    return json.loads(raw[4:4 + n]), raw[4 + n:]


def join(h, blob):
    head = json.dumps(h, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    return struct.pack("<I", len(head)) + head + bytes(blob)


def pack(raw):
    h, b = parts(raw)
    get = lambda o, t, c: np.frombuffer(b, t, c, o)  # noqa: E731
    n, total, q, out = h["vertices"], h["vertices"] + len(h["joints"]), h["quads"], bytearray()
    s = {k: v for k, v in h.items() if k not in ("base", "faces", "arm", "shapes", "shade-female", "shade-male", "follows", "share", "crease")}
    s["packed"] = 1
    s["base"] = put(out, np.round(get(h["base"], "<f4", total * 3).reshape(-1, 3).T.astype(float) / PLACE), 3)
    s["faces"] = put(out, get(h["faces"], "<u2", q * 4).reshape(-1, 4).T, 3)
    s["arm"] = put(out, get(h["arm"], "u1", n * 2).reshape(-1, 2).T, 2)
    for k in ("shade-female", "shade-male"):
        s[k] = put(out, get(h[k], "u1", h["fine"]), 2)
    for k in ("follows", "share"):
        s[k] = put(out, get(h[k], "u1", n * 4).reshape(-1, 4).T, 2)
    c = h["crease"]
    m = c["count"]
    both = lambda o: np.round(get(o, "<f4", m * 2).reshape(-1, 2).T.astype(float) / [[FAR], [CLEAR]])  # noqa: E731
    s["crease"] = {"count": m, "far": c["far"], "ids": put(out, get(c["ids"], "<u2", m), 3), "base": put(out, both(c["base"]), 2), "shapes": {k: put(out, both(o), 2) for k, o in c["shapes"].items()}}
    for x in h["shapes"]:  # the first is him
        ids, move = get(x["ids"], "<u2", x["count"]), get(x["delta"], "<i2", x["count"] * 3).reshape(-1, 3).T * x["scale"] / MOVE
        s.setdefault("shapes", []).append({"name": x["name"], "count": x["count"], "ids": put(out, ids, 3), "move": put(out, np.round(move), 2)})
        s.setdefault("first", len(out))  # both can be drawn once this much has come
    s["bytes"] = len(out)
    return join(s, out)


def unpack(small):
    s, b = parts(small)
    n, total, q, out = s["vertices"], s["vertices"] + len(s["joints"]), s["quads"], bytearray()

    def add(a):
        while len(out) % 4:
            out.append(0)
        at = len(out)
        out.extend(a.tobytes())
        return at
    get = lambda o, rows, cols, size: take(b, o, rows * cols, size).reshape(cols, rows).T  # noqa: E731
    h = {k: v for k, v in s.items() if k not in ("packed", "first", "bytes")}
    h["base"] = add((get(s["base"], total, 3, 3) * PLACE).astype("<f4"))
    h["faces"] = add(get(s["faces"], q, 4, 3).astype("<u2"))
    h["arm"] = add(get(s["arm"], n, 2, 2).astype("u1"))
    h["shapes"] = [{"name": x["name"], "count": x["count"], "scale": MOVE, "ids": add(take(b, x["ids"], x["count"], 3).astype("<u2")), "delta": add(get(x["move"], x["count"], 3, 2).astype("<i2"))} for x in s["shapes"]]
    for k in ("shade-female", "shade-male"):
        h[k] = add(take(b, s[k], s["fine"], 2).astype("u1"))
    for k in ("follows", "share"):
        h[k] = add(get(s[k], n, 4, 2).astype("u1"))
    c, m = s["crease"], s["crease"]["count"]
    both = lambda o: add((get(o, m, 2, 2) * [FAR, CLEAR]).astype("<f4"))  # noqa: E731
    h["crease"] = {"count": m, "ids": add(take(b, c["ids"], m, 3).astype("<u2")), "far": c["far"], "base": both(c["base"]), "shapes": {k: both(o) for k, o in c["shapes"].items()}}
    return join(h, out)


def load(path):
    """The file as the scripts know it, however it is kept."""
    raw = Path(path).read_bytes()
    return unpack(raw) if parts(raw)[0].get("packed") else raw


def save(path, raw):
    Path(path).write_bytes(pack(raw))
