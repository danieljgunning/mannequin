# Mannequin

A browser tool for planning a look in 3D: shape a mannequin, dress it, and place tattoos on its skin. For now she has a string bikini, or a ribbed boob tube and a flared skirt, and he has simple shorts. It is a static site in plain JavaScript modules, with no framework, build step, package manager, linter or tests.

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
- Both poses, switching between them with each figure's clothes on, and dressing him while already posed.
- Form at Female and at Male, plus extreme slider values. Form is a two-way button, so `look.body.form` is only ever 0 or 1. The clothes change with it: the bikini for her, the shorts for him.
- The bikini at both ends of Chest, Weight, Hips and Butt, from the front and back. It must stay the same size, and press in on the fuller builds. Switch from Female to Male and back too.
- The shorts, the boob tube and the skirt at both ends of Length and Looseness, then spin, wind, and pulling the cloth.
- Her rail: from the bikini to the tube and skirt and back, taking off one of the two, and Undo each time.
- A window 820px wide or less, where the layout switches to figure on top and controls below.
- A reload, to confirm the look is restored.

`window.mannequin` exposes `look`, `stage`, `man`, `bikini`, `wardrobe`, `tattoos` and `openTab` for poking around in the console.

## How it fits together

`look` (in `js/state.js`) is plain data describing the whole design, and everything on screen is derived from it. Controls change `look`, call the matching update, then `save()`. It is stored in localStorage under `mannequin.look.v2`.

| File | Job |
| --- | --- |
| `js/main.js` | Entry point. Builds the panels for each tab, handles the pointer, connects `look` to the 3D parts |
| `js/state.js` | Default look, save and load, upgrading older saved looks |
| `js/ui.js` | DOM helper `h()` and controls: `tape` (ruler slider), `chips`, `pair` (one button in two halves), `swatches`, `check`, `toast` |
| `js/stage.js` | Renderer, camera, views, lights, moods, floor and turntable, picture export |
| `js/body.js` | Loads `assets/body.bin`, blends slider shapes, subdivides, hangs the arms |
| `js/pose.js` | `POSES`, and `Poser`, which bends the finished figure into one of them |
| `js/figure.js` | The mannequin mesh, its measurements in cm and the tape measure |
| `js/skin.js` | Skin material, and the shared "tuck" shader code that stops layers poking through |
| `js/clothes.js` | `CATALOG` of garments, and `Wardrobe`, the page's side of the cloth worker. Also the shorts' drawcord |
| `js/tailoring.js` | The simulated clothes' shader (`MAKE`, one `cut` each): waistbands, seams, stitching, gathers, ribs, creases |
| `js/fabric.js` | Weave and knit textures generated in code |
| `js/bikini.js` | The bikini: its pattern, cut pieces, cords and fabric. Fitted to the body, not simulated |
| `js/cords.js` | Cords, bows and rings laid over the skin or cloth (`Trim`), and finding where a line meets a surface (`Surface`) |
| `js/tattoos.js` | Unrolls the skin round a point so artwork wraps instead of being projected |
| `js/flash.js` | Tattoo designs drawn in code, lettering, uploaded images |
| `js/cloth/worker.js` | Background thread that cuts garments and runs the simulation |
| `js/cloth/cut.js` | Measures the body and cuts each garment pattern |
| `js/cloth/mesher.js` | Turns a pattern's distance field into triangles |
| `js/cloth/solver.js` | Cloth physics (XPBD), collisions, layers, `FABRICS` |
| `tools/*.py` | Offline scripts that generate `assets/body.bin` |

**Worker messages.** The page sends `init`, `body`, `dress`, `undress`, `fabric`, `air`, `grab`, `drag`, `release` and `tick`, each handled by the entry of that name in `handlers` in `worker.js`. The worker replies with `cut`, `tuck` and `frame`, each handled by the `Wardrobe` method of that name.

**Simulated clothes are recut only when length or looseness changes.** When the body changes, the existing garment is refitted to it. Colour only touches the material.

**The boob tube and skirt.** The owner asked for these to be simple but nice, so they start as a matching set in sky blue, with the detail in the making. Both are cut by `round()` in `js/cloth/cut.js`, and on both the lengths round the body (`aLay.x`) run from the middle of the front or back, not from the side seam as on the shorts. The tube is held all over (`hold: 'all'`), so it stays up in a pose, and is drawn straight across between the two sides of the bust. Its ribs are the same in number at every height, so they spread where the knit stretches, and fade out before they are too fine to draw. The skirt is `open`: one tube round both legs. The inside of a thigh doesn't push on it, and `span()` in `js/cloth/solver.js` gives it a straight line from thigh to thigh to rest on, or it sinks in between the legs. Its flutes are shallower in front and behind, where deep ones tear the hem ragged. The longest tube stops just above the skirt's waistband, so the two never overlap.

**What can be worn together.** `on()` in `js/main.js` lists what is on. The bikini is `alone` in `CATALOG`, because it presses the skin and the rest need skin that isn't pressed, so `dress()` takes it off and sends the body afresh. Going from the bikini to either of the others puts both on.

**The bikini is real geometry.** Each `Piece` is the body's own triangles inside a pattern (`cup`, `brief`), made finer, trimmed along the outline and given a rolled edge. Its points remember their skin points, so `fit()` can lay it on a body that has changed a little, and `cut()` draws the pattern afresh for the new shape. The pleats, folds and bound edge are in the shader (`relief`). The design follows the owner's reference photos (triangle cups on a cord, halter neck, tied back, low V, a cord high over each hip, clear of the seat, and a small narrow back), without the gold rings, which the owner asked to have off, so keep to those. The top ends just under the visible curve of the bust (`beneath()`), not down on the ribs. The cups are small on purpose (`CUP`): the bust shows on both sides, and the hem curves round under it (`hem()`). Each sits on the outer slope of the breast, not square on the front of it, and its bottom edge is lifted off the underside (`out` and `up` in `CUP`; the owner asked for both). It is placed from the breast itself, not measured from the breastbone: `breast()` finds its middle (two thirds of the way out to where its side drops off) and the way it faces (how fast the skin round there falls away towards the arm), and `across()` measures round its curve, from the middle of the cup. From the front the outer corner of the cup should come close to the outline of the breast, and the inner edge stand nearly upright, with the strap running up beside the neck.

**How the bikini is made up.** The owner asked for it to look visually impressive, so the fabric and trim do that and the cut stays simple: shimmering satin (`swimFabric`), sunray pleats fanning from the point of each cup, folds draped from hip to hip on the brief, a smooth polished edge, twisted rope cords (`ropeSatin`) with a small bead on each free end, and a second strand low on each hip that is only for show and doesn't press. Each pattern's `fold()` says which pleat a point is in, and `Piece` hands that to the shader as `aFold`. Pleats too small to draw have to fade out (`fine`), or they turn to swirls at a distance, so check at full length as well as close up. A bead is `fat` on a cord's spots, and `aTwist` carries the twist.

**The bikini never grows or shrinks.** The owner wants one real size (`CUP`, `FRONT`, `BACK`, in metres, times `m.unit` to undo the figure's scaling), with the body changing round it. A fuller bust shows more and is pressed in; a smaller one is covered higher up, with the cup a little loose. `stretch()` finds how far up the cup reaches and how tight everything is, `squeeze()` works out how far the skin gives (in under the cloth and cords, out beside them), and how far the cups hold the weight up (`held`, under a centimetre, none at the cord), and `press()` moves the drawn body (`posed` and `normals`, never `positions`). `settle()` undoes it. `cut()` must start from unpressed skin. It takes about 55 ms, so during a drag it runs every few frames, with `fit()` in between. A cup presses nearly evenly all over (`even`), so its edge doesn't dig in, and only lightly (`CUPS`), or it flattens the front of the bust. Keep the groove broad: the skin's points are up to a centimetre apart, and a sharp one goes wavy.

**Poses bend the finished figure.** Everything is cut, fitted, pressed and measured on the plain standing body (`body.posed`). `Figure.tick()` then takes the skin into `look.pose` (`body.shown`), and `onBend` takes the bikini with it (the free cords are then pulled straight again by `Trim.ease()`, or twisting skin leaves them kinked), so a pose can't change the shape or the fit. Simulated clothes are the exception: they are simulated on `body.shown`, with `stood` telling the worker where the skin was. In a pose the spine and head turn by set angles, but feet and hands are given places to be and the limbs are worked out from those. `arms()` searches for a place that clears the body, so check it on a full tummy and bust, not just the usual build. It is written for the one pose there is, so a new pose needs its own arms. Each pose names the view it opens on, and `turn` in `VIEWS` turns the figure rather than the camera, so that the light falls on what is seen.

The solver still knows about layers and sleeves, which nothing uses yet.

**Smooth shading.** The owner wants no lines, glare or grain on the skin. `calm()` in `js/body.js` evens out which way the skin faces round the neck, collarbones and armpits (`calmed()` says where, and lightly between the two sides of the bust). In a pose, `unfold()` relaxes skin that has folded through itself there. The skin is soft rather than glossy (`skinMaterial`), and its light runs out gently before the edge of the shadow. `js/stage.js` replaces three.js's five random looks at the shadow with 32 even ones. Keep them closer together than about two points of the shadow map, or they show as stripes.

## Conventions the code relies on

- Units are metres, facing +z, soles at y = 0, +x on the viewer's right. `man.group` is scaled to reach the chosen height, so use `man.scale` to convert to real sizes.
- The body has four sets of points: `figure.rest` (default body, arms out, never changes), `body.positions` (current shape, arms out, used for cutting cloth), `body.posed` (current shape, arms hanging, what clothes are fitted to) and `body.shown` (in the chosen pose, what is drawn).
- Tattoo positions are saved in rest-pose coordinates. Changing `BODY_DEFAULT` or a figure in `tools/form.py` moves the rest pose, so tattoos in saved looks shift. `carry()` in `js/state.js` moves them across from the first body to this one: after another change of body, raise `REST` and add a step to `MOVED`.
- Rendering is on demand. After any visual change call `stage.invalidate()`, or nothing redraws.
- Skin and tattoos share the body's geometry attributes. Before disposing a geometry that borrows them, detach every shared one (`position`, `normal`, `aTuck`), or the body's own buffers are deleted.
- `figure.onShape` holds a single callback, and `Bikini` owns it.
- Change the body through `reform()` in `js/main.js`. It takes the bikini off before the body becomes his, as it can't be cut for him and the shorts need unpressed skin.
- `dye()` in `js/skin.js` lifts very dark colours a little, or black cloth shows no folds or weave.
- Materials are three.js ones patched in `onBeforeCompile` by replacing `#include <...>` lines (and, for the floor in `stage.js`, an exact line of shader source). If three.js changes that text the patch silently does nothing, so recheck every material after a version bump.

Values that must be kept in step:

- `HANG` in `js/body.js` and `LOWER` in `tools/stance.py` (same angle, opposite sign).
- `buildTopology` and `subdivide` in `js/body.js`, and `refine` in `tools/sculpt.py` (same point order).
- `SLIDERS` in `js/body.js` and in `tools/form.py`.
- The 820px breakpoint in `css/style.css` and `narrow` in `js/main.js`.
- `KINDS` and `ACROSS` in `js/fabric.js`.
- `across()` and `hem()` in `js/bikini.js`, and the shader's `across()` and `above()`.

## Common changes

**Add a garment**
1. `js/clothes.js`: an entry in `CATALOG`, keyed by kind. `his` says which build wears it, `first` that it is worn to start with, `alone` that nothing goes with it, `cloth: true` that it is simulated, and `layer` what it sits over. The rail in `js/main.js` lists whatever is there.
2. `js/cloth/cut.js`: a pattern in `PATTERNS` and point spacing in `SPACING`.
3. `js/tailoring.js`: how it is made up, as an entry in `MAKE` with a `cut` of its own.
4. For a new fabric: `FABRICS` in `js/cloth/solver.js` for how it moves, and `KINDS` and `ACROSS` in `js/fabric.js` for how it looks.

**Replace the clothes.** `look.rail` says which set a look was saved with. Raise `RAIL` in `js/state.js`, and `keep()` decides what older looks bring with them. Looks from before set 2 start with the new clothes, keeping their body and tattoos.

**Add a tattoo design.** Add it to `DESIGNS` in `js/flash.js`, drawn in black on a 512 x 512 canvas. Saved looks refer to designs by id, so don't rename existing ids.

**Add a body slider.** It needs a shape in `body.bin`, an entry in `BODY_DEFAULT` and `SLIDERS`, a label in `LEFT` or `RIGHT` in `js/main.js`, and a measurement under the same key in `Figure.measure()`. `ribs` already has shapes but no control or measurement.

**Change what is saved in `look`.** `loadLook()` merges saved data over the defaults. Give new fields a default and keep older looks loading.

## The body file

`assets/body.bin` is generated, so never edit it by hand. It holds a JSON header, then the base mesh (13,380 points), 73 shapes (the male form, weight and muscle builds, and both ends of every slider), baked shading, the crease under her seat, and the bones each point follows (`BONES` in `tools/stance.py`).

```bash
python3 -I tools/build_body.py <source folder>
```

This takes about 20 seconds. It needs numpy and a copy of the MakeHuman repository (CC0 model files), neither of which is in this repo. The docstring in `tools/build_body.py` lists the parts it reads and what each script does. `--plain --out <file>` builds only the two bodies, for a quick look, and `tools/check.py` looks over the result.

- The figures are MakeHuman's own anatomy, mixed by the recipes in `tools/form.py` and settled on real tape measurements (cm at 172 tall). To change a figure or a slider, edit its recipe or the measurement it aims for.
- Her bust and seat are ours, made by `tools/flesh.py` in place of the library's, whose seat is a flat shelf and whose bust slides down in balls as it grows. `bare()` lays the skin as if nothing were there, then each side is raised from it as a soft form on a base that hardly moves. One size from -1 to 1 sets everything (`"bust"` and `"seat"` in her part of `form.py`, each with a small, middle and large), so the sliders change how much there is, not where it sits. In `CORNERS`, the last pair on each of her builds is the size of the two at that weight and muscle.
- What the owner wants from their reference photos: a seat that is round and soft and tall: full from high up, just under the waist, fullest about half way down, then curving in under itself to a short clear fold (`line`) that is gone before the outside of the thigh, and not wide (hips have their own slider); a bust with a long slope from the collarbone, full low, the two sides close together, and round at the front (the owner found it too flat: `full` stays at about 1, as lower makes a plateau). As it grows it goes on facing outwards and never points straight ahead (`peak` slides the top of each side out over a base that stays put, and `turn` angles it; without `peak` the furthest forward point ends up beside the breastbone, which shows from above, so check from there too; the owner picked this width over a narrower one), while the inner sides lean in until there is only a narrow line between them (`in`, `full in`, and `touch`, which draws the coarse mesh in to the middle; `meet` stops the easing from opening it again). Neither should stand far out from the body, even with Weight, Hips and their own slider all at the top (`height` in the sizes), and the seat should curve all the way round to the hip, never flat at the back or the edges (`full` below 1 makes a plateau, and a low `soft up` a straight back with a shoulder under the cord: look at it square from the side), with the two sides resting close together and only a fine line between them (`full in`, `turn` and `part`), and each side about as tall as it is wide, or it looks squashed (`up` and `down` against `in` and `out`), and run into the thigh without a ridge. Judge every change from a full sweep of angles, not just the back and side: 180, 160, 145, 125, 105 and 90 degrees, on lean, full and muscular builds. After a change, check that the bikini cord still sits just under the bust (`marks` in `js/bikini.js`), and that `chest` and `hip` in `stretch()` are still measured against her usual sizes.
- Her outline from behind follows another of the owner's photos, and is drawn by `"line"` in her part of `form.py` (how far each height moves out, at the outside and the inside of the leg): it goes on widening from the waist to just above the fold, then tapers by about a fifth into the thigh, with the thighs nearly touching. The fold hangs a few centimetres below where the legs part and runs nearly level (`square` in the sizes fills the lower corners; much above 0.2 makes a hard shelf). The fold is exactly where the seat ends: the seat rounds down and tucks into it (`full down`), and the thigh swells out again from the same line (`swell`), with no flat slope between. `gather` draws the coarse mesh in there and `keep` stops the easing from blunting it. The edge beneath each side is a curve that climbs towards the middle (`square in`; much below -0.06 dents the inner side on full builds). After a change, check the thighs don't cross in either pose.
- The crease under her seat is a fine line, about half a centimetre wide, and the skin's points are a centimetre apart, so it is drawn and not modelled. `flesh.py` leaves roughly how far below it each point is (`self.line`), `crease()` in `form.py` moves it to the deepest place on the finished skin, `body.bin` holds that for every size and build, `drawCrease()` in `js/body.js` fits one smooth curve through it, `hollow()` lifts that into the dark of the hollow, and the shader in `js/skin.js` bends the light along that curve. From the owner's photo: it starts by the inner thigh, dips a little, runs nearly level, and is gone before the outside of the hip, about 15% darker than the skin beside it. The deepest place is on the thigh, a centimetre or so below where the shape and light make the fold appear, and the owner wants the line in that natural shadow, only adding detail to it: so `hollow()` looks for where the seat turns under most steeply and draws the line about half way between the two. Don't draw it from the points directly, or it goes jagged.
- The fold under her bust is drawn by the same shader code, and softer. It isn't in `body.bin`: `drawUnder()` in `js/body.js` looks for where the body bends in between bust and ribs, so it follows any change of shape and gets clearer the more there is to fold. It is only faint on a small bust, and he has none.
- `form.py` also sharpens fine relief and brings out the collarbones and neck, because the page's smoothing would blunt them. Hers are kept very faint: the owner circled the neck cords, collarbone ridges and armpit creases and wants them gone.
- `tools/finish.py` keeps the figures plain: no nipples, navel or genitals, and a blank face on a true skull and jaw. Keep it that way.
- Slider ends stay within what real, healthy people measure.

## Style

- **Look:** the page is greyscale, and the clothes supply all the colour. Keep new interface elements neutral, using the variables at the top of `css/style.css`, and check both moods.
- **Words:** plain, friendly British English in the interface and in comments ("Take it off", "Looseness", "Colour"). No jargon in anything the user reads.
- **Undo, not confirmation:** removing something happens at once and offers Undo in a toast.
- **Accessibility:** controls have labels, tabs work with arrow keys, focus survives a panel rebuild, and reduced motion is respected. Keep it that way.
- **Privacy:** the upload panel promises "Your image stays in this browser. Nothing is uploaded." Don't add anything that breaks that.
- **Code:** dense modules with short names, few dependencies, and comments that explain why. Match the file you are in, and don't reformat lines you aren't changing.
- **Line endings:** mixed. Most files use CRLF, and a few (such as `main.js`, `clothes.js`, `state.js`, `bikini.js`, `cords.js` and `index.html`) use LF. Keep each file's own, or the diff shows every line as changed. `git ls-files --eol` lists them.
