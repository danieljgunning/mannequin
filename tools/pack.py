"""Sculpts the two bodies and every slider (form.py) and writes them to assets/body.bin."""
import json
import struct
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

import form
from sculpt import normals_of, refine, shade

OUT = Path(__file__).resolve().parent.parent / "assets" / "body.bin"


def write(start, arm, quads, joints, lower, out=OUT, sliders=True):
    """`start` holds the library's two figures in our stance, mesh first and then one point per joint."""
    n = len(arm)
    bodies, shapes, arm = form.make(start, arm, quads, joints, sliders)
    fine = refine(quads, n)

    def light(g):
        """How open each point is to the light, for the soft shade in hollows."""
        P = fine(bodies[g][:n])
        w = fine(np.pad(arm, ((0, 0), (0, 1))))[:, :2]
        member = np.clip(w[:, 0], 0, 1) - np.clip(w[:, 1], 0, 1)
        J = {j: bodies[g][n + i] for i, j in enumerate(joints)}
        s = shade(P, fine.index, J["l-shoulder"], member, lower)
        # Shade under the jaw reads as a smudge on a blank face, so keep it light.
        calm = 0.85 * np.interp(P[:, 1], [J["neck"][1] - 0.02, J["neck"][1] + 0.02], [0, 1])
        return s + (1 - s) * calm
    with ThreadPoolExecutor(2) as pool:
        lights = dict(zip(bodies, pool.map(light, bodies)))

    blob, header = bytearray(), {"vertices": n, "joints": list(joints), "quads": len(quads), "shapes": []}

    def add(a):
        while len(blob) % 4:
            blob.append(0)
        at = len(blob)
        blob.extend(a.tobytes())
        return at
    header["base"] = add(bodies["female"].astype("<f4"))
    header["faces"] = add(quads.astype("<u2"))
    header["arm"] = add(np.round(arm * 255).astype("u1"))
    shapes = {"male": bodies["male"] - bodies["female"], **shapes}
    for name, d in shapes.items():
        ids = np.where(np.abs(d).max(1) > 5e-5)[0]
        q = max(np.abs(d).max() / 32767, 1e-9)
        header["shapes"].append({"name": name, "count": len(ids), "scale": q, "ids": add(ids.astype("<u2")), "delta": add(np.round(d[ids] / q).astype("<i2"))})
    for g, s in lights.items():
        header[f"shade-{g}"] = add(np.round(s * 255).astype("u1"))
    header["fine"] = len(lights["male"])
    head = json.dumps(header, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(struct.pack("<I", len(head)) + head + blob)
    print(f"{out.name}: {out.stat().st_size / 1e6:.2f} MB, {n} points, {len(quads)} quads, {len(shapes)} shapes")
