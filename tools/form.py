"""The two mannequins, as recipes: which of the library's shapes make each one, and how much of each.

Every recipe is then settled on real tape measurements (gauge.py) by turning the matching knobs, so a change of
recipe keeps the figure's proportions. Measurements are cm on someone 172 cm tall.
"""
import numpy as np

from finish import Finish
from gauge import Gauge
from library import JOINTS
from sculpt import normals_of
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
            "bodyshapes/bodyshapes-elvs-fem-neat-hourglass": 0.4, cup("average", "max"): 1.15,
            "measure/measure-neck-height-incr": 0.2, "head/head-oval": 0.5, "chin/chin-prominent-decr": 0.3,
            "armslegs/*-upperleg-fat-incr": 0.12,
        },
        "aim": {"bust": 88.5, "waist": 62, "ankle": 19.5, "neck": 29.5, "upper arm": 24, "crotch": 81.5, "shoulders": 31.8, "calf": 33.8},
        "stance": dict(legs=(5.0, 9.4, 7.8), foot=8, neck=6),
        "crisp": dict(neck=1.3, trunk=0.5, limbs=0.2),
        "head": dict(taut=0.6, full=0.06),
        "bones": dict(collar=0.09, hollow=0.095, notch=0.07, cord=0.045),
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
        "waist": (({TAPE + "waist-circ-decr": 1}, "waist", 56.5), ({TAPE + "waist-circ-incr": 1, BODY + "scale-horiz-incr": 0.1}, "waist", 73)),
        "belly": (({"stomach/stomach-tone-incr": 1, "stomach/stomach-pregnant-decr": 0.5, TAPE + "waist-circ-decr": 0.35}, "belly", 78),
                  ({**only("belly", "female", full=1.0), "stomach/stomach-tone-decr": 0.5, "stomach/stomach-pregnant-incr": 0.08}, "belly", 91)),
        "hips": (({TAPE + "hips-circ-decr": 0.6, "hip/hip-scale-horiz-decr": 0.6, **only("hips", "female", slim=0.6)}, "hips", 88.5),
                 ({TAPE + "hips-circ-incr": 0.4, "hip/hip-scale-horiz-incr": 0.5, **only("hips", "female", full=0.8)}, "hips", 106)),
        "seat": (({"buttocks/buttocks-volume-decr": 1}, "seat", 19.2), ({"buttocks/buttocks-volume-incr": 1}, "seat", 23.3)),
        "bust": (({cup("average", "max"): -1.15, cup("min", "max"): 1}, "bust", 81), ({cup("max", "average"): 0.6, cup("average", "max"): -0.3}, "bust", 95)),
        "neck": (({TAPE + "neck-circ-decr": 1}, "neck", 27.4), ({TAPE + "neck-circ-incr": 1}, "neck", 33.5)),
        "arms": ((only("arm", "female", slim=0.5, thin=0.5), "upper arm", 20.8), ({**only("arm", "female", full=1, strong=0.3), ARM + "shoulder-muscle-incr": 0.15}, "upper arm", 30.5)),
        "thighs": ((only("thigh", "female", slim=0.7, thin=0.3), "thigh", 46), (only("thigh", "female", full=1, strong=0.1), "thigh", 60)),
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
# The last number brings the collarbones and hollows out on a lean body, and buries them on a full one.
def builds(g, *parts):
    return {build(g, m, w): k for m, w, k in parts}


CORNERS = {
    "female": {
        "min-average": (builds("female", ("min", "min", 0.18), ("average", "min", 0.28)), -0.1),
        "max-average": ({**builds("female", ("max", "average", 0.75), ("max", "min", 0.15), ("average", "min", 0.2)), ARM + "muscle-incr": 0.35, ARM + "shoulder-muscle-incr": 0.35, LEG + "muscle-incr": 0.3, SHIN + "muscle-incr": 0.25}, 0.1),
        "average-min": ({**builds("female", ("average", "min", 0.95), ("max", "average", 0.1)), cup("min", "average"): 0.2}, 0.3),
        "average-max": ({**builds("female", ("average", "max", 1.05)), cup("max", "average"): 0.4}, -0.8),
        "min-min": ({**builds("female", ("min", "min", 0.28), ("average", "min", 0.72)), cup("min", "average"): 0.25}, 0.25),
        "max-min": ({**builds("female", ("max", "min", 0.85), ("average", "min", 0.3)), cup("min", "average"): 0.15, ARM + "muscle-incr": 0.25, ARM + "shoulder-muscle-incr": 0.25}, 0.4),
        "min-max": ({**builds("female", ("average", "max", 0.6), ("min", "max", 0.32)), cup("max", "average"): 0.3}, -0.9),
        "max-max": ({**builds("female", ("average", "max", 0.45), ("max", "max", 0.45), ("max", "average", 0.2)), cup("max", "average"): 0.3}, -0.7),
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
        "hips": ramp(y, knee + 0.8, hip - 0.2) * (1 - ramp(y, hip + 0.8, hip + 2.2)) * trunk,
    }


class Maker:
    """One figure: its shape before finishing, and the way from there to the mesh the page loads."""

    def __init__(self, lib, g):
        self.lib, self.g, self.spec, self.areas = lib, g, FIGURES[g], areas(lib)
        race = lib.verts + lib.mix({f"macrodetails/{r}-{g}-young": 1 / 3 for r in RACES})
        self.stance = Stance(lib, race, **self.spec["stance"])
        self.gauge = Gauge(lib, self.stance.arm())
        self.raw = race + lib.mix(self.spec["from"])
        self.turns = self.settle(self.raw, self.spec["aim"])
        self.raw = self.raw + self.turned(self.turns)
        self.sharp = self.edge()
        self.finish = Finish(lib, self.relief(), **self.spec["head"])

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
        read = lambda x: np.array([self.gauge(at(x), names)[n] for n in names])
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
        P, u, q = self.crisp(self.raw), np.array(self.lib.used), self.lib.quads.astype(int)
        J = {j: P[i].mean(0) for j, i in zip(JOINTS, self.lib.joint_ids)}
        N = np.zeros_like(P)
        N[u] = normals_of(P[u], np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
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

    def change(self, d, bones=0):
        """What a change to the raw figure does to the finished one."""
        return self.lib.pack(self.stance(self.finish(self.crisp(d) + bones * self.bones))) * 0.1

    def sized(self, recipe, name, aim, most=2.5):
        """As much of a recipe as brings a measurement to `aim`."""
        d, lo, k = self.mix(recipe), self.now[name], 0.5
        for _ in range(6):
            got = self.gauge(self.raw + k * d, [name])[name] - lo
            k = float(np.clip(k * (aim - lo) / got if abs(got) > 1e-3 else most, 0.02, most))
        if k == most:
            print(f"{self.g}: {name} cannot reach {aim} with {list(recipe)[0]}")
        return k * d

    def sliders(self):
        """Every shape the page can add, by the name js/body.js looks for."""
        g, out = self.g, {}
        self.now = self.gauge(self.raw)
        ends = {**SLIDERS[g], **{n: tuple((r, m, self.now[m] + by) for r, m, by in e) for n, e in LENGTHS.items()}}
        for name, both in ends.items():
            for way, (recipe, measure, aim) in zip(("decr", "incr"), both):
                out[f"{name}-{way}-{g}"] = self.change(self.sized(recipe, measure, aim))
        own = self.lib.mix({n: k for n, k in self.spec["from"].items() if "/universal-" in n})
        for name, (recipe, bones) in CORNERS[g].items():
            d = self.mix(recipe) - own
            out[f"{g}-{name}"] = self.change(d, bones)
            self.corners = {**getattr(self, "corners", {}), name: self.gauge(self.raw + d)}
        return out
