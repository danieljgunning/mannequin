"""Writes the finished bodies and every shape to assets/body.bin."""
import json
import struct
from pathlib import Path

import numpy as np

from sculpt import refine, shade

OUT = Path(__file__).resolve().parent.parent / "assets" / "body.bin"


def light(P, arm, quads, joints, lower):
    """How open each point is to the light, for the soft shade in hollows."""
    n = len(arm)
    fine = refine(quads, n)
    w = np.clip(fine(np.pad(arm, ((0, 0), (0, 1))))[:, :2], 0, 1)
    J = {j: P[n + i] for i, j in enumerate(joints)}
    Q = fine(P[:n])
    s = shade(Q, fine.index, J["l-shoulder"], w[:, 0] - w[:, 1], lower)
    # Shade under the jaw reads as a smudge on a blank face, so keep it light.
    calm = 0.85 * np.interp(Q[:, 1], [J["neck"][1] - 0.02, J["neck"][1] + 0.02], [0, 1])
    return s + (1 - s) * calm


def write(bodies, lights, shapes, arm, quads, joints, out=OUT):
    """Bodies and shapes hold the mesh first and then one point per joint, in metres."""
    blob, header = bytearray(), {"vertices": len(arm), "joints": list(joints), "quads": len(quads), "shapes": []}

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
    print(f"{out.name}: {out.stat().st_size / 1e6:.2f} MB, {len(arm)} points, {len(quads)} quads, {len(shapes)} shapes")
