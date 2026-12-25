"""Builds assets/body.bin: the MakeHuman mesh as a net, drawn over the mannequins sculpted in form.py.

The MakeHuman assets are CC0 (public domain). Only needed when the set of shapes
changes. Source files come from github.com/makehumancommunity/makehuman, folder
makehuman/data. Put these in one folder: 3dobjs/base.obj, rigs/default_weights.mhw
(saved as weights.json), rigs/default.mhskel (saved as skel.json) and the .target files
named in SHAPES below, in a subfolder called t.

    python -I tools/build_body.py <source folder>
"""
import json
import sys
from pathlib import Path

import numpy as np

src = Path(sys.argv[1])
SCALE = 0.1  # decimetres to metres
sys.path.insert(0, str(Path(__file__).resolve().parent))

# --- Base mesh ---------------------------------------------------------------
verts, faces, group = [], {}, None
for line in (src / "base.obj").read_text().splitlines():
    if line.startswith("v "):
        verts.append([float(x) for x in line.split()[1:4]])
    elif line.startswith("g "):
        group = line.split()[1]
    elif line.startswith("f "):
        faces.setdefault(group, []).append([int(p.split("/")[0]) - 1 for p in line.split()[1:]])
verts = np.array(verts)

keep_faces = faces["body"]
used = sorted({v for f in keep_faces for v in f})
remap = {v: i for i, v in enumerate(used)}
quads = np.array([[remap[v] for v in (f if len(f) == 4 else f + [f[-1]])] for f in keep_faces], np.uint16)

JOINTS = ["neck", "head", "head-2", "pelvis", "spine-1", "spine-2", "spine-3", "spine-4", "l-clavicle", "l-shoulder",
          "l-elbow", "l-hand", "l-upper-leg", "l-knee", "l-ankle", "l-foot-1", "l-toe-3-4"]
joint_ids = [sorted({v for f in faces["joint-" + j] for v in f}) for j in JOINTS]


def pack(field):
    """Vertices we keep, followed by one averaged point per joint."""
    return np.vstack([field[used], [field[ids].mean(0) for ids in joint_ids]])


def target(name):
    d = np.zeros_like(verts)
    for line in (src / "t" / f"{name}.target").read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            i, x, y, z = line.split()
            d[int(i)] = float(x), float(y), float(z)
    return d


# --- Fill small chest, navel and groin detail with a smooth surface, so the figure is as
# plain as a shop mannequin. The fill is the smoothest patch that meets the skin
# around it (it minimises the bi-Laplacian), and being linear it also suits shapes.
near = [set() for _ in verts]
for f in faces["body"]:
    for a in f:
        near[a].update(b for b in f if b != a)


def grow(seed, rings):
    out = set(seed)
    for _ in range(rings):
        out |= {n for v in out for n in near[v]}
    return out


def patch(region):
    region = sorted(region)
    ring = sorted(grow(region, 2))
    where = {v: i for i, v in enumerate(ring)}
    lap = np.zeros((len(ring), len(ring)))
    inner = sorted(grow(region, 1))
    for v in inner:
        lap[where[v], where[v]] = -1
        for n in near[v]:
            if n in where:
                lap[where[v], where[n]] += 1 / len(near[v])
    lap = lap[[where[v] for v in inner]]
    free = [where[v] for v in region]
    fixed = [i for i in range(len(ring)) if i not in set(free)]
    solve = -np.linalg.pinv(lap[:, free]) @ lap[:, fixed]
    return region, [ring[i] for i in fixed], solve


body_ids = {v for f in faces["body"] for v in f}
spot = {int(i) for i in np.where(np.abs(target("nipple-size-decr")).sum(1) > 1e-5)[0]}
# Everything within a couple of centimetres of the tip.
tips = [max((v for v in spot if s * verts[v][0] > 0), key=lambda v: verts[v][2]) for s in (1, -1)]
chest = {v for v in body_ids for t in tips if np.linalg.norm(verts[v] - verts[t]) < 0.3}
groin = {v for v in body_ids if abs(verts[v][0]) < 0.42 and -0.95 < verts[v][1] < 0.35 and verts[v][2] > -0.55}


def dome(region):
    """Like patch, but a thin plate over the flat view of the area, which cannot leave a point."""
    region = sorted(region)
    fixed = sorted(grow(region, 2) - set(region))
    nrm = np.linalg.svd(verts[fixed] - verts[fixed].mean(0))[2]
    uv = lambda ids: (verts[ids] - verts[fixed].mean(0)) @ nrm[:2].T
    phi = lambda a, b: (lambda r2: r2 * np.log(r2 + 1e-9))(((a[:, None] - b[None]) ** 2).sum(2))
    poly = lambda a: np.hstack([np.ones((len(a), 1)), a])
    F, R, n = uv(fixed), uv(region), len(fixed)
    A = np.block([[phi(F, F) + 1e-3 * np.eye(n), poly(F)], [poly(F).T, np.zeros((3, 3))]])
    return region, fixed, np.hstack([phi(R, F), poly(R)]) @ np.linalg.inv(A)[:, :n]




def swell(region):
    """Like dome, but carries the curve of the surroundings on over the top instead of flattening it."""
    region = sorted(region)
    fixed = sorted(grow(region, 3) - set(region))
    mid = verts[fixed].mean(0)
    nrm = np.linalg.svd(verts[fixed] - mid)[2]
    size = np.abs(verts[fixed] - mid).max()
    uv = lambda ids: (verts[ids] - mid) @ nrm[:2].T / size
    phi = lambda a, b: (lambda r2: -r2 * r2 * np.log(r2 + 1e-9))(((a[:, None] - b[None]) ** 2).sum(2))
    poly = lambda a: np.stack([np.ones(len(a)), a[:, 0], a[:, 1], a[:, 0] ** 2, a[:, 0] * a[:, 1], a[:, 1] ** 2], 1)
    F, R, n = uv(fixed), uv(region), len(fixed)
    A = np.block([[phi(F, F) + 3e-3 * np.eye(n), poly(F)], [poly(F).T, np.zeros((6, 6))]])
    return region, fixed, np.hstack([phi(R, F), poly(R)]) @ np.linalg.inv(A)[:, :n]


# The navel is the point on the middle of the stomach that lies furthest behind its surroundings.
mid = [v for v in body_ids if abs(verts[v][0]) < 0.12 and 0.4 < verts[v][1] < 2.2 and verts[v][2] > 0.4]
dent = max(mid, key=lambda v: np.mean([verts[n][2] for n in grow({v}, 5) - grow({v}, 4)]) - verts[v][2])
navel = {v for v in body_ids if np.hypot(*(verts[v][:2] - verts[dent][:2])) < 0.3 and verts[v][2] > 0.2}
PATCHES = [swell({v for v in chest if verts[v][0] > 0}), swell({v for v in chest if verts[v][0] < 0}), dome(navel), patch(groin)]


# --- A blank head. Eyes, nose, mouth and ears, with the hollows behind them, are drawn
# out flat and laid on one smooth egg that carries on from the skull, jaw and neck.
def blank_head():
    """Which points to redraw, the plain outline they follow, their new places, and how they follow it."""
    c = np.array([0, 7.3, 0.5])  # the middle of the head
    on_head = [v for v in body_ids if verts[v][1] > 5.95]
    top = max(verts[v][1] for v in on_head)
    x, y, z = (lambda v: abs(verts[v][0])), (lambda v: verts[v][1]), (lambda v: verts[v][2])
    face = {v for v in on_head if z(v) > 0.95 and 6.24 < y(v) < 7.72}
    ears = {v for v in on_head if x(v) > 0.6 and 6.72 < y(v) < 7.56 and -0.2 < z(v) < 0.8}
    region = grow(face | ears, 1)
    # Whatever that cuts off from the rest of the body is the inside of the mouth, nose and eyes.
    seen, todo = set(), [min(body_ids, key=y)]
    while todo:
        v = todo.pop()
        if v not in seen and v not in region:
            seen.add(v)
            todo += near[v]
    region = sorted(body_ids - seen)
    inside = set(region)
    ring = sorted(grow(region, 2) - inside)
    out = lambda p: (p - c) / np.linalg.norm(p - c, axis=1, keepdims=True)
    # The plain shape of a head where the face was, from real proportions. For each distance below the
    # crown: half the width, and how far forward the front comes.
    down = np.array([0.45, 0.8, 1.1, 1.35, 1.6, 1.85, 2.05, 2.2, 2.3])
    width = np.array([0.61, 0.70, 0.73, 0.72, 0.665, 0.585, 0.485, 0.37, 0.24])
    front = np.array([1.27, 1.42, 1.475, 1.50, 1.515, 1.50, 1.455, 1.37, 1.24])
    form = []
    for d in np.arange(0.5, 2.31, 0.12):
        W, F = np.interp(d, down, width), np.interp(d, down, front)
        for a in np.linspace(-1.25, 1.25, 13):
            s, k = np.sin(a), np.cos(a)
            form.append([W * np.sign(s) * abs(s) ** 1.04, top - d, c[2] + (F - c[2]) * k ** 1.04])
    form = np.array(form)
    skull = [v for v in on_head if v not in inside]
    rng = np.random.default_rng(1)
    some = rng.permutation(skull)[:500]
    picked = sorted(set(ring) | set(some.tolist()))
    loose = np.where(np.isin(picked, ring), 1e-6, 3e-2)
    known = np.vstack([verts[picked], form])

    def fit(X, Y, loose=loose):  # a smooth surface through values at X, read at Y; linear in the values
        k = lambda a, b: np.linalg.norm(a[:, None] - b[None], axis=2) ** 3
        n, one = len(X), lambda a: np.hstack([np.ones((len(a), 1)), a])
        A = np.block([[k(X, X) + np.diag(loose), one(X)], [one(X).T, np.zeros((4, 4))]])
        return np.linalg.solve(A.T, np.hstack([k(Y, X), one(Y)]).T).T[:, :n]

    # Spread the points evenly over the egg, then set each at the height of the fitted surface.
    spot = {v: i for i, v in enumerate(region)}
    A, B = np.zeros((len(region),) * 2), np.zeros((len(region), 3))
    for v in region:
        for q in near[v]:
            if q in spot:
                A[spot[v], spot[q]] = 1 / len(near[v])
            else:
                B[spot[v]] += out(verts[[q]])[0] / len(near[v])
    A, B = A.astype("f4"), B.astype("f4")
    d = np.linalg.solve(np.eye(len(region), dtype="f4") - A, B)
    for _ in range(250):
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        d = A @ d + B
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    slack = np.concatenate([loose, np.full(len(form), 2e-2)])
    egg = c + d * (fit(out(known), d, slack) @ np.linalg.norm(known - c, axis=1))[:, None]
    return region, picked, egg, fit(verts[picked], egg)


HEAD, OUTLINE, EGG, FOLLOW = blank_head()


# Soften the seams of the new head and the hard edges at the nape and under the jaw.
EASE = np.zeros(len(verts))
for v in body_ids:
    EASE[v] = np.interp(verts[v][1], [5.5, 6.0], [0, 1])
ROWS = np.array([(v, n) for v in body_ids for n in near[v]])
COUNT = np.maximum(np.bincount(ROWS[:, 0], minlength=len(verts)), 1)


def soften(f, times, where=EASE):
    for _ in range(times):
        mean = np.stack([np.bincount(ROWS[:, 0], f[ROWS[:, 1], a], len(verts)) for a in range(3)], 1) / COUNT[:, None]
        f = f + (mean - f) * (0.5 * where)[:, None]
    return f


# The library's own chest and seat are smoothed right away here, detail and all, so the net starts plain.
BUST, SEAT, LAP = np.zeros(len(verts)), np.zeros(len(verts)), np.zeros(len(verts))
bust_y = verts[tips][:, 1].mean()
for v in body_ids:
    x, y, z = verts[v]
    BUST[v] = np.interp(abs(x), [1.25, 1.7], [1, 0]) * np.interp(abs(y - bust_y), [0.8, 1.4], [1, 0]) * np.interp(z, [0.2, 0.6], [0, 1])
    LAP[v] = np.interp(abs(x), [0.7, 1.4], [1, 0]) * np.interp(y, [-1.5, -0.8, 0.5, 1.2], [0, 1, 1, 0]) * np.interp(z, [-0.1, 0.3], [0, 1])
    SEAT[v] = np.interp(abs(x), [1.0, 1.7], [1, 0]) * np.interp(y, [-1.6, -0.8, 0.9, 1.8], [0, 1, 1, 0]) * np.interp(z, [-0.3, 0.2], [1, 0])


# The mesh is far denser at the tips of the chest than round them, so averaging neighbours stalls
# there and leaves a point. Average over a fixed distance instead, each point counted by the
# area it stands for.
INNER = np.array([v for v in body_ids if BUST[v] > 0])
OUTER = np.array([v for v in body_ids if abs(verts[v][0]) < 2.1 and abs(verts[v][1] - bust_y) < 2.3 and verts[v][2] > -0.1])
AREA = np.array([np.mean([np.sum((verts[v] - verts[n]) ** 2) for n in near[v]]) for v in OUTER])
KERNEL = []
for wide in (0.42, 0.30):
    apart = ((verts[INNER][:, None] - verts[OUTER][None]) ** 2 * [1, 1, 0.35]).sum(2)
    k = np.exp(-apart / (2 * wide ** 2)) * AREA
    KERNEL.append(k / k.sum(1, keepdims=True))


def tailor(f):
    f = f.copy()
    for k in KERNEL:
        f[INNER] += (k @ f[OUTER] - f[INNER]) * BUST[INNER][:, None]
    return soften(soften(f, 26, SEAT), 30, LAP)


def smooth(field):
    f = field.copy()
    for region, fixed, solve in PATCHES:
        f[region] = solve @ f[fixed]
    f[HEAD] = EGG if field is verts else FOLLOW @ f[OUTLINE]
    f = tailor(f)
    return soften(f, 3 if field is verts else 14)


# --- Shapes ------------------------------------------------------------------
def mean(*names):
    return sum(target(n) for n in names) / len(names)


SHAPES = {g: mean(*[f"{r}-{g}-young" for r in ("african", "asian", "caucasian")]) for g in ("female", "male")}
SHAPES["female"] = SHAPES["female"] + 0.15 * target("universal-female-young-maxmuscle-averageweight")
SHAPES["male"] = SHAPES["male"] + 0.52 * target("universal-male-young-maxmuscle-averageweight")

# --- The stance ---------------------------------------------------------------
# The library stands astride with its arms out and its fingers spread. Turn each bone to a
# relaxed stand instead. The turns are fixed and the joints are averages of points, so the whole
# thing is linear: the same function suits the mesh and every shape.
# The arms are left out to the side, which is how sleeves are cut; the page lowers them by LOWER.
LOWER = 0.56
skel = json.loads((src / "skel.json").read_text())
weights = json.loads((src / "weights.json").read_text())["weights"]
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def turn(axis, angle):
    x, y, z = unit(axis)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * K + (1 - np.cos(angle)) * K @ K


def swing(a, b):
    """The shortest turn that takes direction a to direction b."""
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    return np.eye(3) if np.linalg.norm(c) < 1e-9 else turn(c, np.arctan2(np.linalg.norm(c), a @ b))


def frame(a, t):
    a = unit(a)
    t = unit(np.asarray(t) - a * (np.asarray(t) @ a))
    return np.stack([a, t, np.cross(a, t)], 1)


def stance():
    person = verts + (mean_of("female") + mean_of("male")) / 2
    at = lambda b, end="head": person[skel["joints"][f"{b}____{end}"]].mean(0)
    way = lambda b: unit(at(b, "tail") - at(b))
    deg, Z, Y = np.pi / 180, (0, 0, 1), (0, 1, 0)
    A = {}
    # Legs under the hips, feet a little turned out and flat.
    A["upperleg01.L"], A["upperleg02.L"] = turn(Z, -3.2 * deg), turn(Z, -6.4 * deg)
    A["lowerleg01.L"] = A["lowerleg02.L"] = turn(Z, -5.4 * deg)
    foot = turn(Y, 7 * deg)
    for b in skel["bones"]:
        if b.endswith(".L") and b.startswith(("foot", "toe")):
            A[b] = foot
    # Arms, worked out as they will hang and then lifted back out.
    down, up = turn(Z, -LOWER), turn(Z, LOWER)
    fore = np.array([0.05, -0.965, 0.255])
    hang = swing(down @ way("lowerarm01.L"), fore) @ down
    long, thumb = unit([0.0, -0.975, 0.2]), [-0.30, 0.1, 0.95]
    hand = frame(long, thumb) @ frame(at("finger3-1.L") - at("wrist.L"), at("finger2-1.L") - at("finger5-1.L")).T
    twist = hand @ hang.T
    tau = 2 * np.arctan2(unit(fore) @ np.array([twist[2, 1] - twist[1, 2], twist[0, 2] - twist[2, 0], twist[1, 0] - twist[0, 1]]) / 2, (1 + np.trace(twist)) / 2)
    A["lowerarm01.L"], A["lowerarm02.L"] = turn(fore, 0.3 * tau) @ hang, turn(fore, 0.72 * tau) @ hang
    a, t, p = frame(long, thumb).T
    for b in skel["bones"]:
        if b.endswith(".L") and b.startswith(("wrist", "metacarpal", "finger")):
            A[b] = hand
    lay = lambda b, d: A.__setitem__(b, swing(hand @ way(b), d) @ hand)
    for f, (splay, curl) in {2: (5, 14), 3: (0.5, 18), 4: (-4, 22), 5: (-9, 25)}.items():
        side = np.cos(splay * deg) * a + np.sin(splay * deg) * t
        for k, bend in ((1, curl), (2, curl * 2.15), (3, curl * 2.75)):
            lay(f"finger{f}-{k}.L", np.cos(bend * deg) * side + np.sin(bend * deg) * p)
    for k, d in ((1, 0.80 * a + 0.50 * t + 0.33 * p), (2, 0.93 * a + 0.26 * t + 0.26 * p), (3, 0.97 * a + 0.10 * t + 0.22 * p)):
        lay(f"finger1-{k}.L", d)
    for b in [b for b in A if b.startswith(("lowerarm", "wrist", "metacarpal", "finger"))]:
        A[b] = up @ A[b]
    flip = np.diag([-1.0, 1, 1])
    A.update({b[:-1] + "R": flip @ R @ flip for b, R in list(A.items())})
    return A


def mean_of(g):
    return sum(target(f"{r}-{g}-young") for r in ("african", "asian", "caucasian")) / 3


TURNS = stance()
order, seen_bones = [], set()
def visit(b):
    if b not in seen_bones:
        if skel["bones"][b]["parent"]:
            visit(skel["bones"][b]["parent"])
        seen_bones.add(b)
        order.append(b)
for b in skel["bones"]:
    visit(b)
cover = np.zeros(len(verts))
for pairs in weights.values():
    for i, w in pairs:
        cover[int(i)] += w
# Joints ride with the bone that starts there, rather than with the skin round them.
RIDES = {"l-elbow": "lowerarm01.L", "l-hand": "wrist.L", "l-knee": "lowerleg01.L", "l-ankle": "foot.L", "l-foot-1": "foot.L", "l-toe-3-4": "toe3-1.L"}


def stand(f):
    move, new = {}, f * (cover == 0)[:, None]
    for b in order:
        up = skel["bones"][b]["parent"]
        Rp, tp = move[up] if up else (np.eye(3), np.zeros(3))
        h = f[skel["joints"][f"{b}____head"]].mean(0)
        R = TURNS.get(b, Rp)
        move[b] = (R, Rp @ h + tp - R @ h)
        if b in weights and weights[b]:
            i, w = np.array([p[0] for p in weights[b]], int), np.array([p[1] for p in weights[b]])
            new[i] += (w / cover[i])[:, None] * (f[i] @ R.T + move[b][1])
    for j, b in RIDES.items():
        ids = joint_ids[JOINTS.index(j)]
        R, t = move[b]
        new[ids] = f[ids] @ R.T + t
    return new


# --- How much each point belongs to the (left, right) arm --------------------
arm = np.zeros((len(verts), 2))
for side, s in ((0, ".L"), (1, ".R")):
    for bone, pairs in weights.items():
        if not bone.endswith(s):
            continue
        k = 1.0 if bone.startswith(("upperarm", "lowerarm", "wrist", "metacarpal", "finger")) else 0.35 if bone.startswith("shoulder") else 0
        if k:
            for i, w in pairs:
                arm[int(i), side] += k * w
arm = np.clip(arm, 0, 1)

# --- The mannequins themselves --------------------------------------------------
# All of the above only lays out the net: a blank figure with tidy hands and feet, standing as ours do.
# The bodies and sliders are sculpted in form.py.
if __name__ == "__main__":
    from pack import write
    plain = pack(stand(smooth(verts)))
    start = {g: (plain + pack(stand(smooth(SHAPES[g])))) * SCALE for g in SHAPES}
    write(start, arm[used], quads, JOINTS, LOWER)
