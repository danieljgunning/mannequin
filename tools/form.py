"""The two mannequins, as recipes: which of the library's shapes make each one, and how much of each.

Every recipe is then settled on real tape measurements (gauge.py) by turning the matching knobs, so a change of
recipe keeps the figure's proportions. Measurements are cm on someone 172 cm tall.
"""
import numpy as np

from finish import Finish
from flesh import FAR, Flesh
from gauge import Gauge
from library import JOINTS
from sculpt import normals_of, refine
from stance import Stance

RACES = ("african", "asian", "caucasian")
BUILD = "macrodetails/universal-{g}-young-{m}muscle-{w}weight"
IDEAL = "macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions"
CUP = "breast/female-young-{m}muscle-{w}weight-{c}cup-{f}firmness"


def build(g, m, w):
    return BUILD.format(g=g, m=m, w=w)


def cup(c, f, m="average", w="average"):
    return CUP.format(c=c, f=f, m=m, w=w)


# One knob for each measurement. A star stands for the left and the right.
KNOBS = {
    "bust": "measure/measure-bust-circ", "waist": "measure/measure-waist-circ", "hips": "measure/measure-hips-circ",
    "thigh": "measure/measure-thigh-circ", "calf": "measure/measure-calf-circ", "ankle": "measure/measure-ankle-circ",
    "upper arm": "measure/measure-upperarm-circ", "neck": "measure/measure-neck-circ",
    "shoulders": "measure/measure-shoulder-dist", "crotch": "armslegs/upperlegs-height",
}

FIGURES = {
    "female": {
        "from": {
            build("female", "average", "min"): 0.5, build("female", "max", "average"): 0.15,
            "bodyshapes/bodyshapes-elvs-fem-neat-hourglass": 0.4,
            cup("min", "max"): 1,  # her bust is laid on afterwards
            "thigh|" + build("female", "average", "max"): 0.26, "hips|" + build("female", "average", "max"): 0.08,
            "measure/measure-neck-height-incr": 0.2, "head/head-oval": 0.5, "chin/chin-prominent-decr": 0.3,
            "armslegs/*-upperleg-fat-incr": 0.2,
        },
        "aim": {"waist": 63, "ankle": 19.5, "neck": 29.5, "upper arm": 24, "crotch": 81.5, "shoulders": 31.8, "calf": 33.8},
        "stance": dict(legs=(5.0, 9.4, 7.8), foot=8, neck=6),
        "crisp": dict(neck=0.0, trunk=0.5, limbs=0.2),
        "head": dict(taut=0.6, full=0.06),
        # The bust and the seat (flesh.py): how high each stands, its reach each way, how softly it runs out each way
        # (0 is a crease, 1 a long slope), how it turns outwards and dips, and how far its weight lets it down.
        # Under the seat: `full down` rounds it into the fold, `gather` draws the mesh in there, `keep` holds the fold sharp, and
        # `swell` is how far the thigh rounds out from the same line.
        "bust": dict(
            at=(0.67, 3.73), reach=(1.1, 1.15, 1.3, 1.1),
            small={"height": 0.32, "in": 0.66, "out": 0.76, "up": 0.95, "down": 0.66, "soft in": 0.5, "soft out": 0.9, "soft up": 1.2, "soft down": 0.6, "full": 1.05, "full in": 0.95, "turn": 18, "dip": 0, "sag": 0.05, "meet": 0.48, "touch": 0.24, "peak": 0.22, "rise": 0.0},
            middle={"height": 0.60, "in": 0.82, "out": 0.86, "up": 1.08, "down": 0.74, "soft in": 0.1, "soft out": 0.7, "soft up": 1.2, "soft down": 0.32, "full": 1.05, "full in": 0.85, "turn": 22, "dip": 2, "sag": 0.14, "meet": 0.8, "touch": 0.6, "peak": 0.46, "rise": 0.0},
            large={"height": 0.84, "in": 0.96, "out": 0.96, "up": 1.18, "down": 0.82, "soft in": 0.0, "soft out": 0.7, "soft up": 1.2, "soft down": 0.2, "full": 1.05, "full in": 0.75, "turn": 26, "dip": 4, "sag": 0.25, "meet": 0.8, "touch": 0.78, "peak": 0.62, "rise": 0.0},
        ),
        "seat": dict(
            at=(0.62, 0.27), reach=(1.0, 1.15, 2.0, 1.89), gap=0,
            small={"height": 0.4, "in": 0.89, "out": 1.1, "up": 1.52, "down": 1.418, "soft in": 0.0, "soft out": 0.45, "soft up": 3.2, "soft down": 0.0, "full": 2.2, "full in": 0.55, "meet": 0.35, "turn": 14, "dip": 0, "sag": 0.12, "rise": 0.0, "part": 0.08, "square": 0.1, "square in": -0.06, "line": 0.35, "full down": 1.65, "gather": 0.5, "swell": 0.063, "keep": 0.9},
            middle={"height": 0.59, "in": 0.93, "out": 1.17, "up": 1.62, "down": 1.547, "soft in": 0.0, "soft out": 0.41, "soft up": 3.2, "soft down": 0.0, "full": 2.2, "full in": 0.55, "meet": 0.35, "turn": 14, "dip": 0, "sag": 0.2, "rise": 0.0, "part": 0.12, "square": 0.1, "square in": -0.06, "line": 0.8, "full down": 1.65, "gather": 0.5, "swell": 0.112, "keep": 0.9},
            large={"height": 0.75, "in": 0.97, "out": 1.25, "up": 1.7, "down": 1.612, "soft in": 0.0, "soft out": 0.36, "soft up": 3.2, "soft down": 0, "full": 2.2, "full in": 0.55, "meet": 0.35, "turn": 14, "dip": 0, "sag": 0.28, "rise": 0.0, "part": 0.16, "square": 0.1, "square in": -0.06, "line": 1.0, "full down": 1.65, "gather": 0.5, "swell": 0.14, "keep": 0.9},
        ),
        # The outline from behind: (height, how far out), rounding out to just above the fold and tapering into the thigh.
        "line": dict(
            outer=((1.5, 0), (1.1, -0.05), (0.7, -0.05), (0.3, 0), (0.0, 0.05), (-0.35, 0.07), (-0.6, 0.05), (-0.9, 0.0), (-1.2, -0.07), (-1.6, -0.15), (-2.2, -0.16), (-3.0, -0.08), (-3.9, 0)),
            inner=((-0.35, 0), (-0.6, -0.08), (-1.2, -0.11), (-2.2, -0.11), (-3.0, -0.06), (-3.9, 0)),
        ),
        "bones": dict(collar=0.03, hollow=0.02, notch=0.025, cord=0.0),
    },
    "male": {
        "from": {
            build("male", "max", "average"): 0.65, build("male", "max", "min"): 0.4, IDEAL.format(g="male"): 0.32,
            "measure/measure-neck-height-incr": 0.2, "chin/chin-width-incr": 0.3,
        },
        "aim": {"bust": 100.5, "waist": 74, "ankle": 21.5, "neck": 36.5, "upper arm": 32.5, "crotch": 81.8, "shoulders": 40, "calf": 36.5},
        "stance": dict(legs=(4.2, 7.9, 6.5), foot=9, neck=5),
        "crisp": dict(neck=0.8, trunk=0.7, limbs=0.4),
        "head": dict(taut=0.8, full=0.06),
        "bones": dict(collar=0.085, hollow=0.085, notch=0.07, cord=0.04),
    },
}

# Both ends of every slider: the shapes that make it, the measurement it is judged by, and what that should read there.
# The figures above are the middle of each. Ends stay within what real, healthy people measure.
ARM, LEG = "armslegs/*-upperarm-", "armslegs/*-upperleg-"
FORE, SHIN = "armslegs/*-lowerarm-", "armslegs/*-lowerleg-"
TAPE, BODY = "measure/measure-", "torso/torso-"


def only(area, g, **k):
    """The library's whole builds, but only in one area, which is how flesh and muscle really sit there."""
    names = {"full": ("average", "max"), "slim": ("average", "min"), "thin": ("min", "min"), "strong": ("max", "average"), "big": ("max", "max")}
    return {f"{area}|{build(g, *names[n])}": v for n, v in k.items()}


SLIDERS = {
    "female": {
        "shoulders": (({TAPE + "shoulder-dist-decr": 1, ARM + "shoulder-muscle-decr": 0.3}, "shoulders", 29.2),
                      ({TAPE + "shoulder-dist-incr": 1, ARM + "shoulder-muscle-incr": 0.35, BODY + "vshape-incr": 0.2}, "shoulders", 35)),
        "ribs": (({TAPE + "underbust-circ-decr": 1}, "ribs", 59.5), ({TAPE + "underbust-circ-incr": 1}, "ribs", 70)),
        "waist": (({TAPE + "waist-circ-decr": 1}, "waist", 57.5), ({TAPE + "waist-circ-incr": 1, BODY + "scale-horiz-incr": 0.1}, "waist", 74)),
        "belly": (({"stomach/stomach-tone-incr": 1, "stomach/stomach-pregnant-decr": 0.5, TAPE + "waist-circ-decr": 0.35}, "belly", 82),
                  ({**only("belly", "female", full=1.0), "stomach/stomach-tone-decr": 0.5, "stomach/stomach-pregnant-incr": 0.08}, "belly", 95)),
        "hips": (({TAPE + "hips-circ-decr": 0.6, "hip/hip-scale-horiz-decr": 0.6, **only("hips", "female", slim=0.6)}, "hips", 94),
                 ({TAPE + "hips-circ-incr": 0.4, "hip/hip-scale-horiz-incr": 0.5, **only("hips", "female", full=0.8)}, "hips", 109)),
        "neck": (({TAPE + "neck-circ-decr": 1}, "neck", 27.4), ({TAPE + "neck-circ-incr": 1}, "neck", 33.5)),
        "arms": ((only("arm", "female", slim=0.5, thin=0.5), "upper arm", 20.8), ({**only("arm", "female", full=1, strong=0.3), ARM + "shoulder-muscle-incr": 0.15}, "upper arm", 30.5)),
        "thighs": ((only("thigh", "female", slim=0.7, thin=0.3), "thigh", 50), (only("thigh", "female", full=1, strong=0.1), "thigh", 64)),
        "calves": ((only("calf", "female", slim=0.6, thin=0.4), "calf", 30), (only("calf", "female", full=0.8, strong=0.4, slim=-0.5), "calf", 36.6)),
    },
    "male": {
        "shoulders": (({TAPE + "shoulder-dist-decr": 1, ARM + "shoulder-muscle-decr": 0.5}, "shoulders", 36.5),
                      ({TAPE + "shoulder-dist-incr": 1, ARM + "shoulder-muscle-incr": 0.5, BODY + "vshape-incr": 0.3}, "shoulders", 43.8)),
        "ribs": (({TAPE + "underbust-circ-decr": 1}, "ribs", 74.5), ({TAPE + "underbust-circ-incr": 1}, "ribs", 87)),
        "waist": (({TAPE + "waist-circ-decr": 1}, "waist", 68.5), ({TAPE + "waist-circ-incr": 1, BODY + "scale-horiz-incr": 0.1}, "waist", 87)),
        "belly": (({"stomach/stomach-tone-incr": 1, "stomach/stomach-pregnant-decr": 0.5, TAPE + "waist-circ-decr": 0.3}, "belly", 79),
                  ({**only("belly", "male", full=1.0), "stomach/stomach-tone-decr": 0.5, "stomach/stomach-pregnant-incr": 0.15}, "belly", 95)),
        "hips": (({TAPE + "hips-circ-decr": 0.6, "hip/hip-scale-horiz-decr": 0.4, **only("hips", "male", slim=0.5)}, "hips", 87),
                 ({TAPE + "hips-circ-incr": 0.4, "hip/hip-scale-horiz-incr": 0.3, **only("hips", "male", full=0.8)}, "hips", 102)),
        "seat": (({"buttocks/buttocks-volume-decr": 1}, "seat", 17.8), ({"buttocks/buttocks-volume-incr": 1}, "seat", 21.8)),
        "bust": (({BODY + "muscle-pectoral-decr": 0.8, TAPE + "bust-circ-decr": 0.7}, "bust", 96), ({BODY + "muscle-pectoral-incr": 0.9, BODY + "muscle-dorsi-incr": 0.4, TAPE + "bust-circ-incr": 0.6}, "bust", 114)),
        "neck": (({TAPE + "neck-circ-decr": 1}, "neck", 33.5), ({TAPE + "neck-circ-incr": 1}, "neck", 41.5)),
        "arms": ((only("arm", "male", slim=0.4, thin=0.6), "upper arm", 27), ({**only("arm", "male", strong=0.8, big=0.3), ARM + "muscle-incr": 0.5, FORE + "muscle-incr": 0.5, ARM + "shoulder-muscle-incr": 0.35}, "upper arm", 40)),
        "thighs": ((only("thigh", "male", slim=0.6, thin=0.4), "thigh", 48), (only("thigh", "male", full=0.6, strong=0.5, big=0.2), "thigh", 59.5)),
        "calves": ((only("calf", "male", slim=0.4, thin=0.6), "calf", 32), ({**only("calf", "male", strong=0.4, big=0.4), SHIN + "muscle-incr": 0.4}, "calf", 42.5)),
    },
}
LENGTHS = {
    "legs": (({"armslegs/upperlegs-height-decr": 1, "armslegs/lowerlegs-height-decr": 1}, "crotch", -4.4), ({"armslegs/upperlegs-height-incr": 1, "armslegs/lowerlegs-height-incr": 1}, "crotch", 4.4)),
    "torso": (({BODY + "scale-vert-decr": 1}, "crotch", 3), ({BODY + "scale-vert-incr": 1}, "crotch", -3)),
    "reach": (({TAPE + "upperarm-length-decr": 1, TAPE + "lowerarm-length-decr": 1}, "arm length", -3.6), ({TAPE + "upperarm-length-incr": 1, TAPE + "lowerarm-length-incr": 1}, "arm length", 3.8)),
}
# The weight and muscle sliders: which of the library's builds each corner is made of, in place of the figure's own.
# The number after brings the collarbones and hollows out on a lean body, and buries them on a full one. For her, the sizes
# of the bust and the seat come last.
def builds(g, *parts):
    return {build(g, m, w): k for m, w, k in parts}


CORNERS = {
    "female": {
        "min-average": (builds("female", ("min", "min", 0.18), ("average", "min", 0.28)), -0.1, (0, -0.1)),
        "max-average": ({**builds("female", ("max", "average", 0.75), ("max", "min", 0.15), ("average", "min", 0.2)), ARM + "muscle-incr": 0.35, ARM + "shoulder-muscle-incr": 0.35, LEG + "muscle-incr": 0.3, SHIN + "muscle-incr": 0.25}, 0.1, (-0.15, 0.1)),
        "average-min": ({**builds("female", ("average", "min", 0.95), ("max", "average", 0.1))}, 0.3, (-0.55, -0.45)),
        "average-max": ({**builds("female", ("average", "max", 1.05))}, -0.8, (0.45, 0.4)),
        "min-min": ({**builds("female", ("min", "min", 0.28), ("average", "min", 0.72))}, 0.25, (-0.6, -0.6)),
        "max-min": ({**builds("female", ("max", "min", 0.85), ("average", "min", 0.3)), ARM + "muscle-incr": 0.25, ARM + "shoulder-muscle-incr": 0.25}, 0.4, (-0.6, -0.3)),
        "min-max": ({**builds("female", ("average", "max", 0.6), ("min", "max", 0.32))}, -0.9, (0.4, 0.3)),
        "max-max": ({**builds("female", ("average", "max", 0.45), ("max", "max", 0.45), ("max", "average", 0.2))}, -0.7, (0.3, 0.4)),
    },
    "male": {
        "min-average": (builds("male", ("min", "average", 0.4), ("min", "min", 0.25), ("average", "min", 0.2)), -0.2),
        "max-average": ({**builds("male", ("max", "average", 1.2), ("max", "min", 0.2)), BODY + "muscle-pectoral-incr": 0.6, BODY + "muscle-dorsi-incr": 0.6, ARM + "muscle-incr": 0.6, ARM + "shoulder-muscle-incr": 0.6, FORE + "muscle-incr": 0.5, LEG + "muscle-incr": 0.6, SHIN + "muscle-incr": 0.2, TAPE + "neck-circ-incr": 0.5}, 0),
        "average-min": (builds("male", ("max", "min", 0.75), ("average", "min", 0.4)), 0.3),
        "average-max": (builds("male", ("max", "average", 0.3), ("average", "max", 1.05)), -0.8),
        "min-min": (builds("male", ("min", "min", 0.25), ("average", "min", 0.65), ("max", "min", 0.15)), 0.2),
        "max-min": ({**builds("male", ("max", "min", 1.1), ("max", "average", 0.3)), ARM + "muscle-incr": 0.4, ARM + "shoulder-muscle-incr": 0.4, BODY + "muscle-pectoral-incr": 0.3, LEG + "muscle-incr": 0.2}, 0.4),
        "min-max": (builds("male", ("average", "max", 0.65), ("min", "max", 0.33), ("min", "average", 0.1)), -0.9),
        "max-max": ({**builds("male", ("max", "average", 0.55), ("max", "max", 0.3), ("average", "max", 0.6)), ARM + "shoulder-muscle-incr": 0.4, BODY + "muscle-pectoral-incr": 0.3}, -0.7),
    },
}


def knob(name, turn):
    return {KNOBS[name] + ("-incr" if turn > 0 else "-decr"): abs(turn)}


def areas(lib):
    """Soft-edged parts of the body, for `only`."""
    J = {j: lib.verts[i].mean(0) for j, i in zip(JOINTS, lib.joint_ids)}
    x, y, z = lib.verts.T
    x = np.abs(x)

    def ramp(v, a, b):
        t = np.clip((v - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)
    knee, ankle, hip = J["l-knee"][1], J["l-ankle"][1], J["l-upper-leg"][1]
    shoulder, hand = J["l-shoulder"], J["l-hand"]
    out = (hand - shoulder) / np.linalg.norm(hand - shoulder)
    along = (np.stack([x, y, z], 1) - shoulder) @ out / np.linalg.norm(hand - shoulder)
    trunk = 1 - ramp(x, shoulder[0] - 0.1, shoulder[0] + 0.5) * (y > hip)
    return {
        "thigh": ramp(y, knee - 0.5, knee + 1.6) * (1 - ramp(y, hip - 0.9, hip + 0.9)) * trunk,
        "calf": ramp(y, ankle + 0.1, ankle + 1.3) * (1 - ramp(y, knee - 1.0, knee + 0.5)),
        "arm": ramp(along, -0.05, 0.25) * (1 - ramp(along, 0.8, 1.0)) * (y > hip) * ramp(x, shoulder[0] - 0.2, shoulder[0] + 0.4),
        "belly": ramp(y, hip - 0.5, hip + 0.7) * (1 - ramp(y, hip + 2.0, hip + 3.6)) * (0.35 + 0.65 * ramp(z, -0.6, 0.5)) * trunk,
        "rear": ramp(y, hip - 1.3, hip - 0.7) * (1 - ramp(y, hip + 0.5, hip + 1.6)) * (1 - ramp(z, -0.7, 0.1)) * (1 - ramp(x, 1.0, 1.7)),
        "hips": ramp(y, knee + 0.8, hip - 0.2) * (1 - ramp(y, hip + 0.8, hip + 2.2)) * trunk,
    }


class Maker:
    """One figure: its shape before finishing, and the way from there to the mesh the page loads."""

    def __init__(self, lib, g):
        self.lib, self.g, self.spec, self.areas = lib, g, FIGURES[g], areas(lib)
        race = lib.verts + lib.mix({f"macrodetails/{r}-{g}-young": 1 / 3 for r in RACES})
        self.stance = Stance(lib, race, **self.spec["stance"])
        self.gauge = Gauge(lib, self.stance.arm())
        self.raw = self.lined(race + self.mix(self.spec["from"]))
        self.flesh = {n: Flesh(lib, self.raw, self.stance.arm().max(1), k["at"], k["reach"], back=n == "seat", gap=k.get("gap", 0.05), sizes=k) for n, k in self.spec.items() if n in ("bust", "seat")}
        self.turns = self.settle(self.raw, self.spec["aim"])
        self.raw = self.raw + self.turned(self.turns)
        self.sharp = self.edge()
        self.smooth = refine(lib.quads, len(lib.used))
        self.finish = Finish(lib, self.relief(), **self.spec["head"], flesh=bool(self.flesh))

    def lined(self, P):
        """With the outline of the hips and thighs drawn as the recipe says: how far each height moves out, at the outside
        and at the inside of the leg. Across the leg between them it is some of both."""
        if "line" not in self.spec:
            return P
        P, u = P.copy(), np.array(self.lib.used)
        x, y, arm = np.abs(P[u, 0]), P[u, 1], self.stance.arm().max(1)[u]
        outer, inner = (np.interp(y, *np.array(sorted(self.spec["line"][k])).T) for k in ("outer", "inner"))
        body = arm < 0.02
        levels = np.arange(-7, 3, 0.25)
        edge = lambda pick: np.interp(y, levels, [pick(x[body & (np.abs(y - l) < 0.3)]) for l in levels])
        near, far = edge(np.min), edge(np.max)
        t = np.clip((x - near) / (far - near), 0, 1)
        t = t * t * (3 - 2 * t)
        move = (outer * t + inner * (1 - t)) * (1 - np.clip(arm / 0.02, 0, 1))
        P[u, 0] = np.sign(P[u, 0]) * np.maximum(x + move, np.minimum(x, 0.03))
        return P

    def outward(self, P):
        u, q = np.array(self.lib.used), self.lib.quads.astype(int)
        N = np.zeros_like(P)
        N[u] = normals_of(P[u], np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
        return N

    def round(self, P, bust=0, seat=0):
        """With her bust and seat laid on, each of a size from -1 to 1."""
        for n, k in (("seat", seat), ("bust", bust)):
            if n in self.flesh:
                P = self.flesh[n](P, k)
        self.laid = P
        return P

    def mix(self, recipe):
        """Like the library's own, and `area|shape` is that shape in one area only."""
        d = self.lib.mix({n: k for n, k in recipe.items() if "|" not in n}) + np.zeros_like(self.lib.verts)
        for n, k in recipe.items():
            if "|" in n:
                area, shape = n.split("|")
                d += k * self.areas[area][:, None] * self.lib.target(shape)
        return d

    def turned(self, turns):
        return sum(self.lib.mix(knob(n, k)) for n, k in turns.items() if abs(k) > 1e-6)

    def settle(self, P, aim, most=1.6):
        """How far to turn each knob for the figure to measure what it should."""
        names, x = list(aim), np.zeros(len(aim))
        at = lambda x: P + (self.turned(dict(zip(names, x))) if np.any(x) else 0)
        read = lambda x: np.array([self.gauge(self.round(at(x)), names)[n] for n in names])
        for _ in range(4):
            now = read(x)
            J = np.stack([(read(x + d) - now) / 0.1 for d in 0.1 * np.eye(len(x))], 1)
            step = np.linalg.lstsq(np.vstack([J, 0.6 * np.eye(len(x))]), np.concatenate([[aim[n] for n in names] - now, 0 * x]), rcond=None)[0]
            x = np.clip(x + step, -most, most)
        return dict(zip(names, x))

    def edge(self):
        """How much to sharpen each point. Smoothing the mesh on the page would otherwise blunt collarbones and muscles."""
        x, y, z = self.lib.verts.T
        k, arm = self.spec["crisp"], self.stance.arm().max(1)
        ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
        neck = ramp(y, 4.1, 4.7) * (1 - ramp(y, 6.1, 6.5))
        trunk = ramp(y, -0.2, 0.8) * (1 - ramp(y, 4.1, 4.7))
        limbs = np.maximum((1 - ramp(y, -1.6, -0.6)) * ramp(y, -7.4, -6.8), 0)
        body = (neck * k["neck"] + trunk * k["trunk"] + limbs * k["limbs"])
        # The other way in the small of the back, where the library has a crease.
        crease = np.exp(-(x / 0.45) ** 2 - ((y - 0.8) / 0.6) ** 2) * (z < 0)
        if self.g == "female":  # nothing to sharpen on the bust and seat
            bust, seat = np.exp(-((np.abs(x) - 0.75) ** 2 + (y - 3.8) ** 2) / 0.8) * (z > 0), np.exp(-((y + 0.1) / 1.0) ** 4) * (z < 0.2)
            body = body * (1 - np.maximum(bust, seat))
        return body * (1 - arm) * (1 - crease) - 0.95 * crease + k["limbs"] * arm * ramp(-np.abs(x), -6.2, -5.4)

    def crisp(self, f):
        """Lifts fine relief without swelling the form: what a gentle, size-keeping smooth takes away is put back twice."""
        soft = f
        for _ in range(8):
            for step in (0.5, -0.53):
                soft = soft + step * (self.lib.around(soft) - soft)
        return f + self.sharp[:, None] * (f - soft)

    def relief(self):
        """The sharpened figure, with the collarbones, the hollows round them and the cords of the neck brought out."""
        P = self.plain = self.round(self.crisp(self.raw))
        J = {j: P[i].mean(0) for j, i in zip(JOINTS, self.lib.joint_ids)}
        N = self.outward(P)
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        k, inner, outer = self.spec["bones"], J["l-clavicle"], J["l-shoulder"]
        bump = lambda d, wide: np.exp(-(d / wide) ** 2)
        # Along the bone: 0 at the breastbone, 1 at the point of the shoulder. It rises and bows gently on the way.
        t = (x - 0.17) / (0.97 * outer[0] - 0.17)
        along = inner[1] + 0.14 + (outer[1] + 0.36 - inner[1] - 0.14) * t.clip(0, 1) + 0.05 * np.sin(2 * np.pi * t.clip(0, 1))
        ends = bump(np.minimum(t, 0) * 6, 1) * bump(np.maximum(t - 0.95, 0) * 5, 1)
        front = np.clip((N[:, 2] + 0.05) / 0.35, 0, 1) * (z > 0.1) * (y > inner[1] - 1.2) * (y < J["head"][1])
        up = y - along
        d = k["collar"] * bump(up, 0.13) * ends * (1 - 0.35 * bump(t - 0.62, 0.25))
        d -= k["hollow"] * bump(up - 0.25, 0.15) * bump(t - 0.36, 0.3) + 0.3 * k["hollow"] * bump(up + 0.27, 0.16) * bump(t - 0.5, 0.35)
        d -= k["notch"] * bump(x, 0.13) * bump(y - inner[1] - 0.27, 0.15)
        # The cord from behind the jaw down to the breastbone.
        h = np.clip((y - inner[1] - 0.2) / (J["head"][1] - 0.25 - inner[1] - 0.2), 0, 1)
        d += k["cord"] * bump(x - (0.13 + 0.42 * h ** 0.8), 0.1) * np.sin(np.pi * np.clip(h * 0.95 + 0.05, 0, 1)) ** 0.7 * (h > 0)
        self.bones = N * (d * front)[:, None]
        return P + self.bones

    def body(self):
        return self.lib.pack(self.stance(self.finish(self.relief(), True))) * 0.1

    def crease(self):
        """The crease under the seat as it was last laid: how far below it each point is, and how clear it is there. It runs
        where the seat ends and the thigh begins, so it is looked for on the skin itself: the deepest place, column by column."""
        if "seat" not in self.flesh:
            return None
        seat, used = self.flesh["seat"], np.array(self.lib.used)
        near = used[(np.abs(self.laid[used, 0]) < 1.9) & (np.abs(self.laid[used, 1] - seat.at[1] + 1.6) < 1.0)]
        L = np.zeros((len(self.lib.verts), 2))
        L[:, 0] = FAR
        L[seat.place] = seat.line
        fine = self.smooth(self.laid[used])
        fine = fine[(fine[:, 2] < seat.axis[2] - 0.2) & (fine[:, 0] > 0.15) & (fine[:, 0] < 1.7)]
        clear = L[used, 1] > 0.02
        ys, found = np.arange(-0.35, 0.36, 0.02), []
        for x in np.arange(0.35, 1.36, 0.1):
            of = used[clear & (np.abs(self.laid[used, 0] - x) < 0.15) & (np.abs(L[used, 0]) < 0.3)]
            if len(of) < 2:
                continue
            about = np.mean(self.laid[of, 1] + L[of, 0])
            level = lambda y: np.array([(w := np.exp(-((fine[:, 1] - v) / 0.05) ** 2 - ((fine[:, 0] - x) / 0.08) ** 2)) @ fine[:, 2] / w.sum() for v in y])
            deep = level(about + ys) - (level(about + ys + 0.2) + level(about + ys - 0.2)) / 2
            found.append((x, about + ys[deep.argmax()], max(deep.max(), 0.01)))
        x, y, w = np.array(found).T
        run = np.polynomial.Polynomial.fit(x, y, 3, w=w, domain=[0, 1.7], window=[0, 1.7])
        L[near, 0] = np.clip(run(np.clip(np.abs(self.laid[near, 0]), 0.3, 1.4)) - self.laid[near, 1], -FAR, FAR)
        return self.lib.pack(L)[:len(used)] * [0.1, 1]

    def change(self, d, bones=0, **size):
        """What a change to the raw figure does to the finished one."""
        return self.lib.pack(self.stance(self.finish(self.round(self.crisp(self.raw + d), **size) - self.plain + bones * self.bones))) * 0.1

    def sized(self, recipe, name, aim, most=2.5):
        """As much of a recipe as brings a measurement to `aim`."""
        d, lo, k = self.mix(recipe), self.now[name], 0.5
        for _ in range(6):
            got = self.gauge(self.round(self.raw + k * d), [name])[name] - lo
            k = float(np.clip(k * (aim - lo) / got if abs(got) > 1e-3 else most, 0.02, most))
        if k == most:
            print(f"{self.g}: {name} cannot reach {aim} with {list(recipe)[0]}")
        return k * d

    def sliders(self):
        """Every shape the page can add, by the name js/body.js looks for."""
        g, out, self.creases = self.g, {}, {}
        self.now = self.gauge(self.round(self.raw))
        ends = {**SLIDERS[g], **{n: tuple((r, m, self.now[m] + by) for r, m, by in e) for n, e in LENGTHS.items()}}
        for name in self.flesh:
            for way, k in (("decr", -1), ("incr", 1)):
                out[f"{name}-{way}-{g}"] = self.change(0 * self.raw, **{name: k})
                self.creases[f"{name}-{way}-{g}"] = self.crease() if name == "seat" else None
                self.corners = {**getattr(self, "corners", {}), f"{name} {k}": self.gauge(self.round(self.raw, **{name: k}))}
        for name, both in ends.items():
            for way, (recipe, measure, aim) in zip(("decr", "incr"), both):
                out[f"{name}-{way}-{g}"] = self.change(self.sized(recipe, measure, aim))
        own = self.lib.mix({n: k for n, k in self.spec["from"].items() if "/universal-" in n and "|" not in n})
        for name, (recipe, bones, *size) in CORNERS[g].items():
            size = dict(zip(("bust", "seat"), size[0])) if size else {}
            d = self.mix(recipe) - own
            out[f"{g}-{name}"] = self.change(d, bones, **size)
            self.creases[f"{g}-{name}"] = self.crease()
            self.corners = {**getattr(self, "corners", {}), name: self.gauge(self.round(self.raw + d, **size))}
        return out
