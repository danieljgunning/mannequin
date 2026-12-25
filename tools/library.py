"""Reads the MakeHuman model (CC0): the mesh, its shapes, and how its skin follows its bones."""
import json
import pickle
from pathlib import Path

import numpy as np

JOINTS = ["neck", "head", "head-2", "pelvis", "spine-1", "spine-2", "spine-3", "spine-4", "l-clavicle", "l-shoulder",
          "l-elbow", "l-hand", "l-upper-leg", "l-knee", "l-ankle", "l-foot-1", "l-toe-3-4"]


class Library:
    def __init__(self, src):
        data = Path(src) / "makehuman" / "data"
        self.targets_at = data / "targets"
        verts, self.faces, group = [], {}, None
        for line in (data / "3dobjs" / "base.obj").read_text().splitlines():
            if line.startswith("v "):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("g "):
                group = line.split()[1]
            elif line.startswith("f "):
                self.faces.setdefault(group, []).append([int(p.split("/")[0]) - 1 for p in line.split()[1:]])
        self.verts = np.array(verts)
        body = self.faces["body"]
        self.used = sorted({v for f in body for v in f})
        self.at = {v: i for i, v in enumerate(self.used)}
        self.quads = np.array([[self.at[v] for v in (f if len(f) == 4 else f + [f[-1]])] for f in body], np.uint16)
        self.joint_ids = [sorted({v for f in self.faces["joint-" + j] for v in f}) for j in JOINTS]
        self.near = [set() for _ in verts]
        for f in body:
            for a in f:
                self.near[a].update(b for b in f if b != a)
        self.ring = [set() for _ in verts]  # along the edges only
        for f in body:
            for k in range(len(f)):
                self.ring[f[k]].add(f[k - 1])
                self.ring[f[k - 1]].add(f[k])
        self.skel = json.loads((data / "rigs" / "default.mhskel").read_text())
        self.weights = json.loads((data / "rigs" / "default_weights.mhw").read_text())["weights"]
        self.cache = {}

    def target(self, name):
        if name not in self.cache:
            d = np.zeros_like(self.verts)
            rows = [l for l in (self.targets_at / f"{name}.target").read_text().splitlines() if l.strip() and l[0] != "#"]
            if rows:
                t = np.array(" ".join(rows).split(), float).reshape(-1, 4)
                d[t[:, 0].astype(int)] = t[:, 1:]
            self.cache[name] = d
        return self.cache[name]

    def mix(self, recipe):
        """Shapes added together. A star in a name stands for the left and the right."""
        return sum(k * self.target(n.replace("*", s)) for n, k in recipe.items() for s in (("l", "r") if "*" in n else ("",)))

    def around(self, f):
        """The middle of each point's neighbours."""
        if not hasattr(self, "ends"):
            self.ends = np.array([(v, n) for v in self.used for n in self.ring[v]]).T
            self.count = np.bincount(self.ends[0], minlength=len(f))[:, None]
        a, b = self.ends
        mean = np.stack([np.bincount(a, f[b, k], len(f)) for k in range(3)], 1) / np.maximum(self.count, 1)
        return np.where(self.count > 0, mean, f)

    def pack(self, field):
        """The points we keep, followed by one averaged point per joint."""
        return np.vstack([field[self.used], [field[i].mean(0) for i in self.joint_ids]])
