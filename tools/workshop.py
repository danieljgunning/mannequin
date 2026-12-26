"""The workshop: tries clothes on for us, so that making and changing them is quick.

    python tools/workshop.py check denims
        Puts it on every body, in every pose, at both ends of Length and Looseness and with every pair of shoes, and looks for
        anything that pokes through. What it finds that wasn't there last time is pictured in workshop/. About a minute.
    python tools/workshop.py check denims --accept
        The same, and notes what it finds as being as it should (a hand resting on the cloth, say), in tools/spots.json.
    python tools/workshop.py compare denims photo.jpg --view back
        Lays it beside a photo at the same size, and says where it is wider or narrower. The garment in the photo is found by itself if
        the backdrop is plain. If there is more in the picture (hands, shoes, a shadow), trace round it, in the photo's own dots:
        --trace "210,80 560,84 600,900 210,900; 380,400 400,890 360,890", where what comes after a ; is cut out again.
        The view can be an angle too.
    python tools/workshop.py look denims
        Pictures from the front, side and back, and close up.

    --with '{"cut":{"high":0.3},"sew":{"yoke":null}}'   tries a change to its recipe (js/recipes.js) without touching the file
    --worn '{"length":1,"color":"#f2f2f0"}'             how it is worn, and --body, --pose and --also (more clothes) go with that

It needs Chrome, numpy and Pillow. Nothing is saved but the pictures, and your own browser isn't used.
"""
import argparse, base64, functools, http.server, io, json, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from chrome import Chrome

ROOT = Path(__file__).resolve().parent.parent
OUT, KNOWN = ROOT / "workshop", ROOT / "tools" / "spots.json"
FULL = [[a, 0.88, 4.7] for a in range(0, 360, 45)] + [[a, 0.12, 1.5, 0.35] for a in (20, 110, 200, 290)] + [[a, 1.35, 2.2, 0.2] for a in range(0, 360, 60)]
BODIES = {"usual": {}, "heavy": {"weight": 1}, "thin": {"weight": -1}, "curvy": {"hips": 1, "seat": 1, "thighs": 1}, "strong": {"muscle": 1}}
CUTS = {"short": {"length": 0}, "long": {"length": 1}, "close": {"fit": 0}, "loose": {"fit": 1}}
SIDES = {"front": 0, "side": 90, "back": 180}


def serve(change):
    """Our own server, on whatever port is free. A change being tried is added to the recipes as they go out."""
    class Handler(http.server.SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def do_GET(self):
            if change and self.path.split("?")[0] == "/js/recipes.js":
                lay = "const lay = (to, by) => { for (const k in by) { if (by[k] && to[k] && typeof by[k] === 'object' && !Array.isArray(by[k])) lay(to[k], by[k]); else to[k] = by[k]; } };"
                text = (ROOT / "js/recipes.js").read_text("utf-8") + f"\n{lay} lay(RECIPES, {json.dumps(change)});\n"
                body = text.encode(); self.send_response(200); self.send_header("Content-Type", "text/javascript"); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
            else:
                super().do_GET()

        def end_headers(self):
            self.send_header("Cache-Control", "no-store"); super().end_headers()

        def log_message(self, *a):
            pass

    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 128

        def handle_error(self, *a): # the browser hanging up is no matter
            pass
    s = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}/"


class Fitting:
    """A page with a figure in it to dress."""
    def __init__(self, url):
        self.chrome = Chrome(); self.page = self.chrome.page()
        self.page.go(url); self.page.until("document.body?.classList.contains('ready') && window.mannequin", 40)
        self.page.js((ROOT / "tools/spots.js").read_text("utf-8") + "; window.W = await workshop(); window.CATALOG = (await import('/js/clothes.js')).CATALOG", wait=20)

    def wear(self, look):
        """Put on a whole look, by way of a link, and wait for it to hang."""
        text = base64.urlsafe_b64encode(json.dumps(look).encode()).decode().rstrip("=")
        ms = self.page.js(f"location.hash = 'look=j{text}'; await new Promise((r) => setTimeout(r, 200)); return await W.settled()", wait=40)
        on = self.page.js("return Object.keys(mannequin.look.clothes)")
        if set(on) != set(look["clothes"]):
            raise SystemExit(f"Wanted {list(look['clothes'])} on, but it is wearing {on}.")
        if ms < 0: # the first one on a cold start can take its time
            ms = self.page.js("return await W.settled(15000)", wait=30)
        return ms >= 0

    def picture(self, view, at=None, half=70):
        u = self.page.js(f"return W.picture({json.dumps(view)}, {json.dumps(at)}, {half})", wait=20)
        return Image.open(io.BytesIO(base64.b64decode(u.split(",")[1]))).convert("RGB")

    def close(self):
        self.chrome.close()


def outfit(catalog, kind, worn={}, also=(), body={}, pose="stand", mood="studio"):
    his = catalog[kind]["his"]
    return {"rest": 5, "rail": 3, "body": {"form": int(his), **body}, "pose": pose, "mood": mood, "wind": 0, "tattoos": [], "clothes": {kind: {"color": None, **worn}, **{k: {"color": None} for k in also}}}


def sheet(pictures, file, across=4):
    """Pictures side by side, each with a line under it."""
    w, h = max(p.width for p, _ in pictures), max(p.height for p, _ in pictures); across = min(across, len(pictures)); down = -(-len(pictures) // across)
    s = Image.new("RGB", (across * (w + 8), down * (h + 24)), "white"); d = ImageDraw.Draw(s)
    for i, (p, words) in enumerate(pictures):
        x, y = i % across * (w + 8), i // across * (h + 24); s.paste(p, (x, y)); d.text((x + 4, y + h + 4), words, fill="black")
    file.parent.mkdir(exist_ok=True); s.save(file); return file


def check(a, url, catalog):
    kind, his = a.kind, catalog[a.kind]["his"]
    shoes = [k for k, c in catalog.items() if c["his"] == his and c.get("shoe")]; socks = [] if his else ["socks"]; poses = ["stand", "shoulder"] + ([] if his else ["lean"])
    # Shoes and socks are only tried with what can reach them.
    feet = [(), *[(s, *socks) for s in shoes], *([("socks",)] if socks else [])] if catalog[kind].get("feet") or catalog[kind].get("shoe") else [()]
    if catalog[kind].get("shoe") or kind == "socks":
        feet = [(), *([("socks",)] if socks and kind != "socks" else [])]
    cases, n = [], 0
    for body in BODIES:
        for pose in poses:
            cases.append((f"{body}, {pose}", {}, feet[n % len(feet)], BODIES[body], pose)); n += 1
    if catalog[kind].get("cloth"):
        for cut in CUTS:
            for pose in ("stand", poses[-1]):
                cases.append((f"{cut}, {pose}", CUTS[cut], feet[n % len(feet)], {}, pose)); n += 1
    for f in feet:
        cases.append(("usual, stand", {}, f, {}, "stand"))
    cases = [c for c in {(c[0], c[2]): c for c in cases}.values() if a.only in c[0]]
    known = json.loads(KNOWN.read_text()) if KNOWN.exists() else {}; was, found, pictures, restless, lock, todo = known.get(kind, {}), {}, [], [], threading.Lock(), list(cases)

    def work(_):
        with lock:
            if not todo:
                return []
        fit = Fitting(url)
        try:
            while True:
                with lock:
                    if not todo:
                        break
                    name, worn, also, body, pose = todo.pop(0)
                rested = fit.wear(outfit(catalog, kind, {**worn, **a.worn}, also, {**body, **a.body}, pose)); name = f"{name}, {'+'.join(also) or 'nothing else'}"
                if not rested: # what it looks like on the way there says nothing
                    print("  Never came to rest, so not looked at:", name); restless.append(name); continue
                total = {}
                for view, what, size, x, y in fit.page.js(f"return W.spots({json.dumps(FULL)})", wait=25):
                    t = total.setdefault(what, [0, None]); t[0] += size; t[1] = t[1] if t[1] and t[1][1] >= size else (view, size, x, y)
                for what, (much, (view, size, x, y)) in total.items():
                    more = much > max(30, was.get(f"{name}: {what}", 0) * 1.5)
                    shot = fit.picture(FULL[view], [x, y]) if more else None
                    with lock:
                        found[f"{name}: {what}"] = much
                        if more:
                            pictures.append((much, shot, f"{name}: {what} ({much})"))
            return fit.page.problems()
        finally:
            fit.close()

    t = time.time()
    with ThreadPoolExecutor(3) as pool:
        problems = [p for r in pool.map(work, range(3)) for p in r]
    print(f"{catalog[kind]['name']}: {len(cases)} fittings in {time.time() - t:.0f} s.")
    problems = [p for p in problems if "glGetProgramiv" not in p[1]] # from swapping the materials for numbers here, not from the page
    for p in problems[:5]:
        print("  the page said:", *p)
    if a.accept:
        known[kind] = dict(sorted((k, v) for k, v in found.items() if v > 30)); KNOWN.write_text(json.dumps(known, indent=1) + "\n", newline="\n"); print(f"  Noted {len(known[kind])} places as being as they should.")
        return 0
    if pictures:
        pictures.sort(key=lambda p: -p[0])
        print(f"  {len(pictures)} to look at, worst first:"); [print("   ", words) for _, _, words in pictures[:12]]
        print("  Pictures:", sheet([(p, w) for _, p, w in pictures[:16]], OUT / f"{kind}-check.png"))
    else:
        print("  Nothing pokes through that wasn't there before.")
    return 1 if pictures or problems or restless else 0


def look(a, url, catalog):
    fit = Fitting(url)
    try:
        fit.wear(outfit(catalog, a.kind, a.worn, a.also, a.body, a.pose))
        c = catalog[a.kind]; close = 0.12 if c.get("shoe") or a.kind == "socks" else 1.6 if c.get("head") else 1.3 if c.get("layer") == 1 or a.kind in ("tube", "bikini") else 0.9
        shots = [(fit.picture([d, 0.88, 4.7]), n) for n, d in SIDES.items()] + [(fit.picture([d, close, 1.5, 0.05]), f"{n}, close") for n, d in SIDES.items()]
        print("Pictures:", sheet(shots, OUT / f"{a.kind}-look.png", 3)); [print("the page said:", *p) for p in fit.page.problems()[:5]]
    finally:
        fit.close()
    return 0


def found_in(photo, trace):
    """Where the garment is in a photo: inside the traced line, or else whatever isn't the backdrop, going in from the edge by its colour."""
    if trace:
        m = Image.new("1", photo.size); d = ImageDraw.Draw(m); [d.polygon(line, fill=int(i == 0)) for i, line in enumerate(trace)]; return np.asarray(m)
    p = np.asarray(photo, float); rim = np.concatenate([p[0], p[-1], p[:, 0], p[:, -1]]); plain = np.median(rim, 0)
    clear = np.abs(p - plain).max(2) <= max(14, np.percentile(np.abs(rim - plain).max(1), 70) * 1.5); m = Image.fromarray(np.pad(clear, 1, constant_values=True).astype("u1")).copy() # it can only be painted on if it is a copy
    ImageDraw.floodfill(m, (0, 0), 2); return np.asarray(m)[1:-1, 1:-1] != 2


def fitted(picture, mask, tall=1000):
    """Cut out to the garment's own box and brought to one height."""
    rows, cols = np.where(mask.sum(1) > 2)[0], np.where(mask.sum(0) > 2)[0]
    if not len(rows):
        raise SystemExit("The garment couldn't be found. Say where it is with --trace.")
    box = (int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1); wide = max(1, round((box[2] - box[0]) * tall / (box[3] - box[1])))
    return picture.crop(box).resize((wide, tall), Image.LANCZOS), np.asarray(Image.fromarray(mask).crop(box).resize((wide, tall))), box


def compare(a, url, catalog):
    photo = Image.open(a.photo).convert("RGB"); photo.thumbnail((1400, 1400)); size = Image.open(a.photo).size; k = photo.width / size[0]
    theirs = found_in(photo, [[(x * k, y * k) for x, y in line] for line in a.trace]); angle = SIDES.get(a.view); view = [float(a.view) if angle is None else angle, 0.88, 14, 0.0, 8]; fit = Fitting(url)
    try:
        fit.wear(outfit(catalog, a.kind, a.worn, a.also, a.body, a.pose)); ours = fit.picture(view); rows = fit.page.js(f"return W.outline({json.dumps(view)}, {json.dumps(a.kind)})", wait=20)
    finally:
        fit.close()
    mask = np.zeros((len(rows), ours.width), bool)
    for y, row in enumerate(rows):
        for x, n in zip(row[::2], row[1::2]):
            mask[y, x:x + n] = True
    (p, pm, _), (q, qm, _) = fitted(photo, theirs), fitted(ours, mask)
    # Both outlines on one another, about their middles: red is only in the photo, blue only in ours.
    wide = max(p.width, q.width); lay = lambda m: np.pad(m, ((0, 0), ((wide - m.shape[1]) // 2, wide - m.shape[1] - (wide - m.shape[1]) // 2))); P, Q = lay(pm), lay(qm)
    both = np.full((1000, wide, 3), 255, "u1"); both[P & Q] = (200, 200, 200); both[P & ~Q] = (220, 70, 60); both[Q & ~P] = (60, 110, 220)
    print(f"Outlines agree by {100 * (P & Q).sum() / (P | Q).sum():.0f}%. Widths, as a share of its height, photo and ours:")
    for y in range(25, 1000, 95):
        u, v = pm[y - 8:y + 8].sum(1).mean() / 1000, qm[y - 8:y + 8].sum(1).mean() / 1000
        print(f"  {y / 10:3.0f}% down  {u:.3f}  {v:.3f}  {'' if abs(u - v) < 0.012 else 'ours is wider' if v > u else 'ours is narrower'}")
    colour = lambda i, m: "#%02x%02x%02x" % tuple(int(c) for c in np.median(np.asarray(i)[m], 0)); print(f"Middling colour: photo {colour(p, pm)}, ours {colour(q, qm)}.")
    print("Picture:", sheet([(p, "photo"), (q, "ours"), (Image.fromarray(both), "red: only the photo, blue: only ours")], OUT / f"{a.kind}-compare.png", 3))
    return 0


def main():
    o = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); o.add_argument("what", choices=["check", "compare", "look"]); o.add_argument("kind"); o.add_argument("photo", nargs="?")
    o.add_argument("--with", dest="change", type=json.loads, default={}); o.add_argument("--worn", type=json.loads, default={}); o.add_argument("--body", type=json.loads, default={}); o.add_argument("--pose", default="stand")
    o.add_argument("--only", default="", help="check: just the fittings with this in their name"); o.add_argument("--also", type=lambda s: s.split(","), default=[]); o.add_argument("--view", default="front"); o.add_argument("--trace", default=[], type=lambda s: [[tuple(float(v) for v in q.split(",")) for q in line.split()] for line in s.split(";")]); o.add_argument("--accept", action="store_true"); a = o.parse_args()
    if a.what == "compare" and not a.photo:
        o.error("compare needs a photo")
    url = serve({a.kind: a.change} if a.change else None); fit = Fitting(url); catalog = fit.page.js("return Object.fromEntries(Object.entries(CATALOG).map(([k, c]) => [k, { ...c, his: Boolean(c.his) }]))"); fit.close()
    if a.kind not in catalog:
        o.error(f"there is no {a.kind}; there are {', '.join(catalog)}")
    sys.exit({"check": check, "compare": compare, "look": look}[a.what](a, url, catalog))


if __name__ == "__main__":
    main()
