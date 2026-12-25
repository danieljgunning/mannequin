"""Turns the library's figure from its astride, arms-out pose to a relaxed stand. The turns are fixed and the
joints are averages of points, so it is all linear: one function suits the mesh and every shape."""
import numpy as np

from library import JOINTS

# The arms are left out to the side, which is how sleeves are cut; the page lowers them by this much.
LOWER = 0.56
# Joints ride with the bone that starts there, rather than with the skin round them.
RIDES = {"l-elbow": "lowerarm01.L", "l-hand": "wrist.L", "l-knee": "lowerleg01.L", "l-ankle": "foot.L", "l-foot-1": "foot.L", "l-toe-3-4": "toe3-1.L"}
# The bones the page poses with, each with its parent, and which of the library's bones each one gathers up. A bone that is
# not named goes with the nearest one above it. The left side stands for both.
BONES = {"root": None, "spine05": "root", "spine04": "spine05", "spine03": "spine04", "spine02": "spine03", "spine01": "spine02",
         "neck01": "spine01", "neck02": "neck01", "neck03": "neck02", "head": "neck03",
         "clavicle.L": "spine01", "upperarm01.L": "clavicle.L", "upperarm02.L": "upperarm01.L", "lowerarm01.L": "upperarm02.L",
         "lowerarm02.L": "lowerarm01.L", "wrist.L": "lowerarm02.L", "fingers1.L": "wrist.L", "fingers2.L": "fingers1.L",
         "fingers3.L": "fingers2.L", "thumb1.L": "wrist.L", "thumb2.L": "thumb1.L",
         "upperleg01.L": "root", "lowerleg01.L": "upperleg01.L", "foot.L": "lowerleg01.L"}
GATHER = {**{f"finger{f}-{k}": f"fingers{k}" for f in (2, 3, 4, 5) for k in (1, 2, 3)}, "finger1-1": "thumb1", "finger1-2": "thumb2"}
DEG, X, Y, Z = np.pi / 180, (1, 0, 0), (0, 1, 0), (0, 0, 1)


def unit(v):
    return np.asarray(v, float) / np.linalg.norm(v)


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


class Stance:
    def __init__(self, lib, person, legs=(3.2, 6.4, 5.4), foot=7, neck=0, chest=0):
        """`person` is the figure to measure the bones on. Angles in degrees: legs in, feet out, neck and chest back."""
        self.lib, self.joints = lib, {k: np.array(v) for k, v in lib.skel["joints"].items()}
        bones = lib.skel["bones"]
        at = lambda b, end="head": person[self.joints[f"{b}____{end}"]].mean(0)
        way = lambda b: unit(at(b, "tail") - at(b))
        A = {}
        # Legs under the hips, feet a little turned out and flat.
        A["upperleg01.L"], A["upperleg02.L"] = turn(Z, -legs[0] * DEG), turn(Z, -legs[1] * DEG)
        A["lowerleg01.L"] = A["lowerleg02.L"] = turn(Z, -legs[2] * DEG)
        foot = turn(Y, foot * DEG)
        for b in bones:
            if b.endswith(".L") and b.startswith(("foot", "toe")):
                A[b] = foot
        # The neck comes back over the shoulders, and the head stays level on it.
        A["neck01"], A["neck02"], A["neck03"], A["head"] = turn(X, -0.6 * neck * DEG), turn(X, -neck * DEG), turn(X, -neck * DEG), np.eye(3)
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
        for b in bones:
            if b.endswith(".L") and b.startswith(("wrist", "metacarpal", "finger")):
                A[b] = hand
        lay = lambda b, d: A.__setitem__(b, swing(hand @ way(b), d) @ hand)
        for f, (splay, curl) in {2: (5, 14), 3: (0.5, 18), 4: (-4, 22), 5: (-9, 25)}.items():
            side = np.cos(splay * DEG) * a + np.sin(splay * DEG) * t
            for k, bend in ((1, curl), (2, curl * 2.15), (3, curl * 2.75)):
                lay(f"finger{f}-{k}.L", np.cos(bend * DEG) * side + np.sin(bend * DEG) * p)
        for k, d in ((1, 0.80 * a + 0.50 * t + 0.33 * p), (2, 0.93 * a + 0.26 * t + 0.26 * p), (3, 0.97 * a + 0.10 * t + 0.22 * p)):
            lay(f"finger1-{k}.L", d)
        for b in [b for b in A if b.startswith(("lowerarm", "wrist", "metacarpal", "finger"))]:
            A[b] = up @ A[b]
        flip = np.diag([-1.0, 1, 1])
        A.update({b[:-1] + "R": flip @ R @ flip for b, R in list(A.items())})
        self.turns, self.order, seen = A, [], set()

        def visit(b):
            if b not in seen:
                if bones[b]["parent"]:
                    visit(bones[b]["parent"])
                seen.add(b)
                self.order.append(b)
        for b in bones:
            visit(b)
        self.cover = np.zeros(len(lib.verts))
        self.skin = {}
        for b, pairs in lib.weights.items():
            if pairs:
                self.skin[b] = np.array([p[0] for p in pairs], int), np.array([p[1] for p in pairs])
                np.add.at(self.cover, self.skin[b][0], self.skin[b][1])

    def __call__(self, f):
        bones, move, new = self.lib.skel["bones"], {}, f * (self.cover == 0)[:, None]
        for b in self.order:
            up = bones[b]["parent"]
            Rp, tp = move[up] if up else (np.eye(3), np.zeros(3))
            h = f[self.joints[f"{b}____head"]].mean(0)
            R = self.turns.get(b, Rp)
            move[b] = (R, Rp @ h + tp - R @ h)
            if b in self.skin:
                i, w = self.skin[b]
                new[i] += (w / self.cover[i])[:, None] * (f[i] @ R.T + move[b][1])
        for j, b in RIDES.items():
            ids = self.lib.joint_ids[JOINTS.index(j)]
            R, t = move[b]
            new[ids] = f[ids] @ R.T + t
        return new

    def arm(self):
        """How much each point belongs to the (left, right) arm."""
        arm = np.zeros((len(self.lib.verts), 2))
        for side, s in ((0, ".L"), (1, ".R")):
            for bone, (i, w) in self.skin.items():
                if bone.endswith(s):
                    k = 1.0 if bone.startswith(("upperarm", "lowerarm", "wrist", "metacarpal", "finger")) else 0.35 if bone.startswith("shoulder") else 0
                    np.add.at(arm[:, side], i, k * w)
        return np.clip(arm, 0, 1)

    def bones(self):
        """The page's bones as (name, parent's place in the list), and each point's four strongest as places and shares."""
        both = [(b, up) for b, up in BONES.items()]
        flip = lambda b: b[:-1] + "R" if b and b.endswith(".L") else b
        both += [(flip(b), flip(up)) for b, up in BONES.items() if b.endswith(".L")]
        at = {b: i for i, (b, _) in enumerate(both)}
        share = np.zeros((len(self.lib.verts), len(both)))
        for bone, (i, w) in self.skin.items():
            b = bone
            while True:
                side = b[-2:] if b.endswith((".L", ".R")) else ""
                name = GATHER.get(b[:len(b) - len(side)], b[:len(b) - len(side)]) + side
                if name in at:
                    break
                b = self.lib.skel["bones"][b]["parent"]
            np.add.at(share[:, at[name]], i, w)
        share[self.cover == 0, 0] = 1
        top = np.argsort(-share, 1, kind="stable")[:, :4]
        w = np.take_along_axis(share, top, 1)
        return [(b, at[up] if up else -1) for b, up in both], top.astype("u1"), np.round(255 * w / w.sum(1, keepdims=True)).astype("u1")
