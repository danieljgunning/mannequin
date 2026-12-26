"""Makes assets/body.bin, the two mannequins and all their sliders, from MakeHuman's model (CC0).

    python3 -I tools/build_body.py <source folder> [--out file] [--plain]

Needs numpy, and a copy of the MakeHuman repository (github.com/makehumancommunity/makehuman) as the source folder.
Only these parts of it are read, all under makehuman/data: 3dobjs/base.obj, rigs/default.mhskel,
rigs/default_weights.mhw and targets/. Takes about 30 seconds.

    library.py  reads the model
    form.py     the recipes: what each figure and each end of every slider is made of
    flesh.py    her bust and seat, raised from the skin beneath them
    fuller.py   the last touch to her seat, on the finished body
    him.py      the last touch to his whole figure, and his sliders
    tuck.py     where her seat meets the thigh, on every size of her
    gauge.py    the tape measure the recipes are settled on
    finish.py   makes a figure plain: no nipples, navel or genitals, and a blank face
    stance.py   from the library's pose to a relaxed stand
    sculpt.py   the page's own smoothing, and the soft shade in hollows
    pack.py     writes the file
    squeeze.py  how it is packed, small and with her first, for the page to load
    check.py    looks over a finished file
"""
import argparse
import multiprocessing as mp
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402

import form  # noqa: E402
from fuller import fuller  # noqa: E402
import pack  # noqa: E402
from him import him, his, softener  # noqa: E402
from tuck import tucked  # noqa: E402
from gauge import show  # noqa: E402
from library import JOINTS, Library  # noqa: E402
from stance import LOWER  # noqa: E402


def part(job):
    """One figure's body and light, or its sliders. Apart, so that they can run side by side."""
    g, src, what = job
    lib = Library(src)
    maker = form.Maker(lib, g)
    P = maker.body()
    crease = maker.crease()
    # Soles on the floor, and 172 cm from there to the crown.
    n = len(lib.used)
    floor = P[:n, 1].min()
    k = 1.72 / (P[:n, 1].max() - floor)
    if what == "sliders":
        shapes = {name: k * d for name, d in maker.sliders().items()}
        return g, what, shapes, maker.corners, {n: c for n, c in maker.creases.items() if c is not None}
    P = (P - [0, floor, 0]) * k
    arm = maker.stance.arm()[lib.used]
    names, which, share = maker.stance.bones()
    bones = names, which[lib.used], share[lib.used]
    return g, what, P, pack.light(P, arm, lib.quads, JOINTS, LOWER), arm, lib.quads, maker.gauge(maker.round(maker.raw)), bones, crease


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--out", type=Path, default=pack.OUT)
    ap.add_argument("--plain", action="store_true", help="only the two bodies, no sliders, for a quick look")
    a = ap.parse_args()
    t = time.time()
    jobs = [(g, a.source, what) for what in ("body", "sliders")[:1 if a.plain else 2] for g in form.FIGURES]
    with ProcessPoolExecutor(4, mp_context=mp.get_context("spawn")) as pool:
        done = {r[:2]: r[2:] for r in pool.map(part, jobs)}
    body = {g: done[g, "body"] for g in form.FIGURES}
    shapes, creases = {}, {"base": body["female"][6]}
    for g in form.FIGURES:
        more, corners, lines = done.get((g, "sliders"), ({}, {}, {}))
        creases.update(lines)
        shapes.update(more)
        show({g: body[g][4], **corners})
    n = len(body["female"][2])
    body["female"][0][:n] = fuller(body["female"][0][:n])
    r, arm = body["male"], body["female"][2]
    P = him(r[0], body["female"][0], r[3], arm.max(1), JOINTS)
    body["male"] = (P, pack.light(P, arm, r[3], JOINTS, LOWER), *r[2:])
    soften = softener(P, arm.max(1), P[n + JOINTS.index("l-shoulder")])
    shapes = {name: soften(d, name) if his(name) else d for name, d in shapes.items()}
    her = body["female"]
    P, shapes = tucked(her[0], shapes, her[3])
    body["female"] = (P, pack.light(P, arm, her[3], JOINTS, LOWER), *her[2:])
    pack.write({g: r[0] for g, r in body.items()}, {g: r[1] for g, r in body.items()}, shapes, body["female"][2], body["female"][3], JOINTS, body["female"][5], creases, a.out)
    print(f"{time.time() - t:.0f} s")
