# Mannequin

A browser tool for planning a look in 3D: shape a mannequin, dress it in simulated cloth, and place tattoos on its skin. It is a static site in plain JavaScript modules, with no framework, build step, package manager, linter or tests.

This folder is linked to GitHub (`origin`, branch `main`), and changes are meant to end up committed there.

## Run it

```bash
python3 serve.py
```

Then open http://localhost:8123 (pass another port as an argument if needed). `serve.py` sends `no-store`, so a refresh always picks up edits. Opening `index.html` directly from disk does not work, because modules, the worker and `body.bin` need HTTP.

The page needs an internet connection: three.js 0.188.0 comes from jsDelivr through the import map in `index.html`, and the fonts come from Google Fonts.

## Check a change

There are no automated tests, so check in the browser with the console open:

- All three tabs (Body, Clothes, Tattoos), in both Studio light and Spotlight.
- Form at Female and at Male, plus extreme slider values. Swimwear and clothing fit change with the build.
- Several garments on together, then spin, wind, and pulling the cloth.
- A window 820px wide or less, where the layout switches to figure on top and controls below.
- A reload, to confirm the look is restored.

`window.mannequin` exposes `look`, `stage`, `man`, `swim`, `wardrobe`, `tattoos` and `openTab` for poking around in the console.

## How it fits together

`look` (in `js/state.js`) is plain data describing the whole design, and everything on screen is derived from it. Controls change `look`, call the matching update, then `save()`. It is stored in localStorage under `mannequin.look.v2`.

| File | Job |
| --- | --- |
| `js/main.js` | Entry point. Builds the panels for each tab, handles the pointer, connects `look` to the 3D parts |
| `js/state.js` | Default look, save and load, upgrading older saved looks |
| `js/ui.js` | DOM helper `h()` and controls: `tape` (ruler slider), `chips`, `swatches`, `check`, `toast` |
| `js/stage.js` | Renderer, camera, views, lights, moods, floor and turntable, picture export |
| `js/body.js` | Loads `assets/body.bin`, blends slider shapes, subdivides, hangs the arms |
| `js/figure.js` | The mannequin mesh, its measurements in cm and the tape measure |
| `js/skin.js` | Skin material, and the shared "tuck" shader code that stops layers poking through |
| `js/clothes.js` | `CATALOG` of garments, and `Wardrobe`, the page's side of the cloth worker |
| `js/tailoring.js` | Cloth and shoe shaders: seams, stitching, pockets, wear, dye |
| `js/fabric.js` | Weave, knit and leather textures generated in code |
| `js/swim.js` | Swimwear. Fitted to the body's own points, not simulated |
| `js/tattoos.js` | Unrolls the skin round a point so artwork wraps instead of being projected |
| `js/flash.js` | Tattoo designs drawn in code, lettering, uploaded images |
| `js/cloth/worker.js` | Background thread that cuts garments and runs the simulation |
| `js/cloth/cut.js` | Measures the body and cuts each garment pattern |
| `js/cloth/mesher.js` | Turns a pattern's distance field into triangles |
| `js/cloth/solver.js` | Cloth physics (XPBD), collisions, layers, `FABRICS` |
| `js/cloth/shoe.js` | Builds the trainers round the foot. Not simulated |
| `tools/*.py` | Offline scripts that generate `assets/body.bin` |

**Worker messages.** The page sends `init`, `body`, `dress`, `undress`, `fabric`, `lift`, `air`, `grab`, `drag`, `release` and `tick`, each handled by the entry of that name in `handlers` in `worker.js`. The worker replies with `cut`, `tuck` and `frame`, each handled by the `Wardrobe` method of that name.

**Garments are recut only when kind, length or looseness changes.** When the body changes, the existing garment is refitted to it. Colour and finish only touch the material.

## Conventions the code relies on

- Units are metres, facing +z, soles at y = 0, +x on the viewer's right. `man.group` is scaled to reach the chosen height, so use `man.scale` to convert to real sizes.
- The body has three sets of points: `figure.rest` (default body, arms out, never changes), `body.positions` (current shape, arms out, used for cutting cloth) and `body.posed` (current shape, arms hanging, what is drawn).
- Tattoo positions are saved in rest-pose coordinates. Changing `BODY_DEFAULT` or a figure in `tools/form.py` moves the rest pose, so tattoos in saved looks shift. `carry()` in `js/state.js` moves them across from the first body to this one: after another change of body, raise `REST` and add a step for it.
- Rendering is on demand. After any visual change call `stage.invalidate()`, or nothing redraws.
- Skin, tattoos and swimwear share the body's geometry attributes. Before disposing a geometry that borrows them, detach every shared one (`position`, `normal`, `aTuck`), or the body's own buffers are deleted.
- `figure.onShape` and `figure.onTuck` hold a single callback each, and `Swim` owns both.
- Materials are three.js ones patched in `onBeforeCompile` by replacing `#include <...>` lines (and, for the floor in `stage.js`, an exact line of shader source). If three.js changes that text the patch silently does nothing, so recheck every material after a version bump.

Values that must be kept in step:

- `HANG` in `js/body.js` and `LOWER` in `tools/stance.py` (same angle, opposite sign).
- `buildTopology` and `subdivide` in `js/body.js`, and `refine` in `tools/sculpt.py` (same point order).
- `SLIDERS` in `js/body.js` and in `tools/form.py`.
- `rows` in `js/cloth/shoe.js` and the `uEyes[6]` array and loop in `js/tailoring.js`.
- The 820px breakpoint in `css/style.css` and `narrow` in `js/main.js`.
- Form above 0.5 means the masculine swimwear, in both `js/swim.js` and `clothesSheet` in `js/main.js`.

## Common changes

**Add a garment**
1. `js/clothes.js`: an entry in `CATALOG`. `slot` decides what it replaces, `layer` what it sits over. A new slot also goes in `SLOTS`, and in the slot list in `clothesSheet`.
2. `js/main.js`: a first colour in `FIRST`, and the kind in `RACK`.
3. `js/cloth/cut.js`: a pattern in `PATTERNS`, point spacing in `SPACING`, and `SLEEVED` if it has sleeves.
4. `js/tailoring.js`: a `SETUPS` entry pointing at `CUT`, `UV` and `DYE` code, and `setupOf` if one kind can be made up in different ways.
5. For a new fabric: `FABRICS` in `js/cloth/solver.js` for how it moves, and `KINDS` and `ACROSS` in `js/fabric.js` for how it looks.

**Remove or rename a garment.** Map the old kind to a replacement in `NOW` in `js/state.js`, so saved looks still open.

**Add a tattoo design.** Add it to `DESIGNS` in `js/flash.js`, drawn in black on a 512 x 512 canvas. Saved looks refer to designs by id, so don't rename existing ids.

**Add a body slider.** It needs a shape in `body.bin`, an entry in `BODY_DEFAULT` and `SLIDERS`, a label in `LEFT` or `RIGHT` in `js/main.js`, and a measurement under the same key in `Figure.measure()`. `ribs` already has shapes but no control or measurement.

**Change what is saved in `look`.** `loadLook()` merges saved data over the defaults. Give new fields a default and keep older looks loading.

## The body file

`assets/body.bin` is generated, so never edit it by hand. It holds a JSON header, then the base mesh (13,380 points), 73 shapes (the male form, weight and muscle builds, and both ends of every slider) and baked shading.

```bash
python3 -I tools/build_body.py <source folder>
```

This takes about 20 seconds. It needs numpy and a copy of the MakeHuman repository (CC0 model files), neither of which is in this repo. The docstring in `tools/build_body.py` lists the parts it reads and what each script does. `--plain --out <file>` builds only the two bodies, for a quick look, and `tools/check.py` looks over the result.

- The figures are MakeHuman's own anatomy, mixed by the recipes in `tools/form.py` and settled on real tape measurements (cm at 172 tall). To change a figure or a slider, edit its recipe or the measurement it aims for.
- `form.py` also sharpens fine relief and brings out the collarbones and neck, because the page's smoothing would blunt them.
- `tools/finish.py` keeps the figures plain: no nipples, navel or genitals, and a blank face on a true skull and jaw. Keep it that way.
- Slider ends stay within what real, healthy people measure.

## Style

- **Look:** the page is greyscale, and the clothes supply all the colour. Keep new interface elements neutral, using the variables at the top of `css/style.css`, and check both moods.
- **Words:** plain, friendly British English in the interface and in comments ("Take it off", "Looseness", "Colour"). No jargon in anything the user reads.
- **Undo, not confirmation:** removing something happens at once and offers Undo in a toast.
- **Accessibility:** controls have labels, tabs work with arrow keys, focus survives a panel rebuild, and reduced motion is respected. Keep it that way.
- **Privacy:** the upload panel promises "Your image stays in this browser. Nothing is uploaded." Don't add anything that breaks that.
- **Code:** dense modules with short names, few dependencies, and comments that explain why. Match the file you are in, and don't reformat lines you aren't changing.
- **Line endings:** mixed. Most files use CRLF, and a few (such as `main.js`, `clothes.js`, `state.js`, `swim.js` and `index.html`) use LF. Keep each file's own, or the diff shows every line as changed. `git ls-files --eol` lists them.
