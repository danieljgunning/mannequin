// How simulated clothes are made up: waistbands, seams, stitching, gathers, ribs and soft creases, worked out for every
// pixel from where it lies on the pattern, over the cloth from fabric.js. Each garment has a `cut` of its own.
import * as THREE from 'three';
import { SINK, sinkBehindCloth, tuck } from './skin.js';
import { ACROSS, MIST, fabric, mistiness, bleached, crested, sprayed, washed } from './fabric.js';
import { FROM, HALF, MIDDLE as FRONT, SIDE as ACROSS_, TANKS, TOP } from './tank.js';
import { AT, FRONT as EDGE, LEAN, OVER, SHIRTS } from './shirt-ways.js';
import { ARMHOLE, MIDDLE, NECK, PANELS, SIZE as PICTURE, TALL } from './panels.js';
import { SIDE, SPAN } from './wash.js';
import { THREAD, denim, trousers } from './sewing.js';
import { RECIPES } from './recipes.js';
import { sewnShorts } from './cutoffs.js';

/** How deep the waistband is, in metres. */
export const BAND = 0.036;

// `w` is the size of a pixel on the cloth, so lines fade out instead of sparkling far away.
const TOOLS = `
  float gStitch, gSeam;
  ${MIST}
  float line(float d, float half_, float w) { return clamp((half_ + .5 * w - abs(d)) / w, 0., 1.) * min(1., max(2. * half_ / w, .36)); }
  float bump(float d, float wide) { float t = clamp(abs(d) / wide, 0., 1.); return sqrt(1. - t * t); }
  float over(float d, float w) { return smoothstep(-.0005 - .5 * w, .0005 + .5 * w, d); } // 1 where d is above zero
  /** A row of stitches at distance d, running along t. Returns its height. */
  float sew(float d, float t, float w, float on) {
    float f = abs(fract(t / .0028) - .5), dash = mix(smoothstep(.47, .36, f), .82, smoothstep(.0005, .0014, w));
    gStitch = max(gStitch, line(d, .00030, w) * dash * on);
    return on * smoothstep(.0014, .0005, w) * (.00026 * bump(d, .0005) * smoothstep(.5, .3, f) - .00024 * bump(d, .0016));
  }
  /** Two edges joined: a fine groove, with the cloth drawn up a little on either side. */
  float seam(float d, float t, float w, float on) {
    gSeam = max(gSeam, line(d, .0004, w) * on);
    return on * smoothstep(.0018, .0006, w) * (.00050 * exp(-abs(d) / .007) * mist(vec2(t * 170., 1.)) - .0006 * bump(d, .0011));
  }
`;

const SHORTS = `
  // r is the place on the pattern, i how far from the edges, l how far round from the side seam.
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0., high = r.y > uCrotch - .012;
    float band = over(${BAND.toFixed(4)} - down, w), body = 1. - band, which = (r.x > 0. ? 0. : 17.) + (front ? 0. : 31.);
    // Elastic in the waistband, held by three rows of stitching, gathers the cloth above and below them.
    float rows = max(max(bump(down - .0105, .0030), bump(down - .0195, .0030)), bump(down - .0285, .0030)), g = mist(vec2(s * 190. + which, 3. + down * 26.));
    h += band * (.0006 + .0032 * g * (1. - .60 * rows) * smoothstep(0., .004, down));
    h += sew(down - .0105, s, w, 1.) + sew(down - .0195, s, w, 1.) + sew(down - .0285, s, w, 1.) + .5 * seam(down - ${BAND.toFixed(4)}, s, w, 1.);
    float below = max(down - ${BAND.toFixed(4)}, 0.);
    h += body * (.0036 * mist(vec2(s * 120. + which, 8. + below * 18.)) * exp(-below / .024) + .0095 * mist(vec2(s * 46. + which, 5. + below * 8.)) * exp(-below / .080)) * smoothstep(-.001, .011, below);
    // Creases: long soft ones down the leg, and shorter ones pulled across from between the legs.
    h += body * .0085 * mist(vec2(s * 24. + which + 1.3 * mist(vec2(r.y * 13., which)), r.y * 5.)) * smoothstep(.02, .12, below);
    vec2 o = vec2(abs(r.x) - .012, r.y - uCrotch - .004); float away = length(o);
    h += body * .0019 * mist(vec2(atan(o.y, o.x) * 4.6 + which, away * 9.)) * smoothstep(.006, .035, away) * exp(-away / .055);
    // Sides, middle, inside leg, and a hem turned up twice.
    h += seam(l.y, r.y, w, step(s, .06) * body) + sew(l.y + .0024, r.y, w, step(s, .06) * body);
    h += seam(r.x, r.y, w, high ? body : 0.) + sew(r.x - .0024, r.y, w, high ? body : 0.) + seam(l.y, r.y, w, step(.09, s) * (high ? 0. : 1.));
    float turn = over(.0225 - low, w);
    h += sew(low - .0205, s, w, 1.) + turn * (.0007 + .0006 * mist(vec2(s * 130. + which, low * 40.)));
    return h;
  }`;

// His skinny jeans: the same thick sewing, put together as in the owner's photo, with all the wear and dirt on them from wash.js.
const SKINNY = `${THREAD}
  uniform sampler2D uWash; uniform float uFloor; float gDirt, gGrime, gGold, gFray, gFluff, gCream;
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gWear = gHide = gMetal = gDip = gDirt = gGrime = gGold = gFray = gFluff = 0.;
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0., high = r.y > uCrotch - .012, left = r.x > 0.; const float B = .031;
    float band = over(B - down, w), body = 1. - band, below = max(down - B, 0.), which = (left ? 0. : 17.) + (front ? 0. : 31.), seat = high ? body : 0., rise = max(r.y + down - uCrotch, .05), across = max(l.w, .05);
    // Where this is in the photo, which has the wear.
    float v = r.y > uCrotch ? mix(${((SPAN[1] - SPAN[0]) / (SPAN[2] - SPAN[0])).toFixed(4)}, 0., (r.y - uCrotch) / rise) : mix(${((SPAN[1] - SPAN[0]) / (SPAN[2] - SPAN[0])).toFixed(4)}, 1., (uCrotch - r.y) / max(uFloor > -1. ? uCrotch - uFloor : uCrotch - r.y + low, .05));
    float u = clamp(s / across, .004, .996) * .25 + (left ? .25 : 0.) + (front ? 0. : .5);
    vec4 worn = textureLod(uWash, vec2(u, clamp(v, .001, .999)), max(0., log2(w / .0011)));
    float loop = min(abs(abs(r.x) - (front ? .062 : .085)), front ? 1. : abs(r.x)), tab = over(.0052 - loop, w) * over(.047 - down, w) * over(down + .001, w), bare = 1. - tab;
    float mid = body * bare * over(r.y - uCrotch + .050, w), run = r.y + (front ? r.z : -r.z);
    // The band, thin, with a row along each edge. Its buttons are hidden, so all that shows is the end of it, lapped over.
    h += band * .0011 + seam(down - B, s, w, 1.) * .8 + top(down - .0026, s, w, bare) + top(down - B + .0026, s, w, bare);
    h += tab * .0016 + top(loop - .0034, down, w, tab) + tack(vec2(loop, down - .0452), .0048, w, tab) + tack(vec2(loop, down - .0022), .0048, w, tab); gDip = max(gDip, .5 * bump(loop - .0064, .0022) * over(.047 - down, w)); gGold = max(gGold, tab * over(.0035 - min(abs(down - .0452), abs(down - .0022)), w));
    if (front) {
      // The fly: his left side laps over the right, its edge rubbed pale. The double row curves in to land on that edge at a gold
      // bar tack, and from there down the two sides are felled together, right under the crotch.
      float x = r.x, end = rise * .60; h += band * (.0008 * over(x, w) + seam(x, down, w, 1.)); gWear += .75 * exp(-abs(x - .0010) / .0012) * over(end - below, w) * (.35 + mist(vec2(run * 170., 2.)));
      vec2 e_ = vec2(.033, .044), q_ = vec2(x, max(below - end + e_.y, 0.)) / e_; float k_ = length(q_), turn_ = atan(q_.y, max(q_.x, 1e-4));
      float d = q_.y > 0. ? (k_ - 1.) * k_ / max(length(q_ / e_), 1e-3) : x - e_.x, t = q_.y > 0. ? end - e_.y + turn_ * .038 : below, on = seat * over(x - .0024, w), felled = mid * over(below - end + .0015, w);
      vec2 b_ = vec2(x - .0056, below - end);
      h += top(d, t, w, on) + top(d + .0062, t, w, on) + tack(b_, .0060, w, mid); gGold = max(gGold, mid * over(.0070 - length(b_), w));
      h += mid * .0013 * over(x, w) * exp(-max(x, 0.) / .012) * smoothstep(uCrotch - .050, uCrotch, r.y) + seam(x, run, w, mid) + top(x - .0024, run, w, felled) + top(x - .0088, run, w, felled); gDip = max(gDip, mid * .55 * exp(min(x, 0.) / .0018) * over(-x, w));
      // The buttons behind it have rubbed through as faint rings.
      { vec2 p = vec2(x - .0135, (fract((below - .006) / .034) - .5) * .034); float ring = length(p), at = seat * over(.074 - below, w) * over(end - .012 - below, w) * over(below - .006, w); h += at * .0009 * smoothstep(.0105, .0065, ring); gWear += at * .22 * exp(-pow((ring - .0082) / .0014, 2.)) * mist(vec2(atan(p.y, p.x) * 2., below * 90.) + 7.); }
      // The pockets drop straight down by the loops, then turn and run level to the side, and are frayed pale along the edge.
      vec2 e = vec2(.58 * across, .058), q = max(vec2(s, below) / e, 1e-3), c3 = q * q * q; float k = sqrt(sqrt(c3.x * q.x + c3.y * q.y)), g = (k - 1.) * k * k * k / max(length(c3 / e), 1e-3), along_ = (below * .8 + (e.x - s)), in_ = over(-g, w) * seat;
      h += seat * (.0017 * over(g, w) * exp(-max(g, 0.) / .015)) + top(g - .0024, along_, w, seat) + top(g - .0084, along_, w, seat); gDip = max(gDip, seat * .75 * exp(-max(-g, 0.) / .0035) * over(-g, w));
      gWear += seat * (1.1 * smoothstep(.30, .65, mist(vec2(along_ * 55. + which, 1.))) * exp(-abs(g - .0004) / .0014) + .10 * exp(-max(g, 0.) / .010) * over(g, w));
      if (!left) { // a coin pocket inside his right one, sloping down to a pale rivet
        vec2 p = vec2(s - .030, below - .021 - .10 * (s - .030)); float cin = in_ * over(p.x, w) * over(p.y, w), row = in_ * over(p.x, w); h += cin * .0010 + top(p.y - .0024, s, w, row) + top(p.y - .0080, s, w, row) + top(p.x - .0022, below, w, cin); gDip = max(gDip, row * .4 * bump(p.y, .0016)); gWear += .25 * row * exp(-abs(p.y - .0006) / .0011);
        h += in_ * stud(vec2(s - e.x * .80, p.y - .0060), .0050, w) + in_ * stud(p - vec2(.0060, .0052), .0036, w);
      }
      h += body * (stud(vec2(s - .022, below - .0650), .0040, w) + stud(vec2(s - e.x - .0055, below - .0060), .0036, w));
    } else {
      // A yoke, deepest in the middle, over two plain patch pockets that come to a point.
      float y = below - mix(.026, .056, clamp(s / across, 0., 1.)); h += fell(y, s, w, seat);
      float m = abs(r.x) * (1. + 7. * r.x * r.x), patch_ = body * over(.26 - below, w); vec2 p = vec2(m - .084, below - .118); float half_ = .062 - .07 * (p.y + .07), d = max(max(abs(p.x) - half_, -.064 - p.y), (p.y + abs(p.x) * .38 - .080) * .93), in_ = over(-d, w) * patch_, t = abs(p.x) > half_ - .012 ? p.y : p.x;
      h += in_ * .0016 + top(d + .0026, t, w, in_) + top(d + .0084, t, w, in_) + top(p.y + .064 - .0130, p.x, w, in_); gDip = max(gDip, patch_ * .7 * exp(-max(d, 0.) / .0030) * over(d, w)); gWear += .30 * patch_ * exp(-max(-d, 0.) / .0022) * over(-d, w);
      h += fell(r.x, run, w, mid);
    }
    // The side seam comes round to the front a little, with one row beside it that ends at a level one across the back of the hip. The inside one is felled.
    float side = l.y - ${SIDE.toFixed(3)} * across, near_ = step(s, .055) * body; h += seam(side, r.y, w, near_) + top(side - .0026, r.y, w, near_ * over(.215 - below, w)) + top(below - .118, s, w, near_ * over(-side, w) * over(.030 - s, w));
    gWear += near_ * .34 * exp(-abs(side - .0012) / .0014) * smoothstep(.10, .30, below) * (.25 + mist(vec2(r.y * 60., which)));
    h += fell(l.y - .007, r.y, w, step(.09, s) * (high ? 0. : 1.));
    // The hem, turned up twice and held by one gold row. It twists as it is sewn, and has frayed along the bottom.
    float turn = over(.0150 - low, w), rope = mist(vec2((s + low * 1.1) * 95. + which, low * 30.)); h += turn * (.0010 + .0012 * rope) + top(low - .0125, s, w, 1.); gGold = max(gGold, over(.0022 - abs(low - .0125), w)); gSeam = max(gSeam, .6 * line(low - .0152, .0005, w));
    gWear += turn * .42 * (rope - .42); gGrime += turn * .30; { // The fringe: here and there the edge has gone, all but the pale threads across it.
      float torn = .0010 + .0044 * smoothstep(.42, .80, mist(vec2(s * 34. + which, 9.))) * (.5 + .5 * mist(vec2(s * 210. + which, 3.))), strand = mist(vec2(s * 1250. + 3. * mist(vec2(s * 140., low * 420.) + which), low * 90.)), clear = smoothstep(.0009, .0004, w);
      gFluff = over(torn + .0008 - low, w); gFray = low < torn * (.55 + .45 * mist(vec2(s * 800. + which, 5.))) && strand > mix(.0, .42, clear) ? -1. : 1.;
    }
    // Creases that the photo's own leave out: shallow ones stacked behind the knee and above the feet.
    float knee = exp(-pow((r.y - uCrotch * .60) / .070, 2.)), foot = smoothstep(.24, .03, low) * smoothstep(.014, .035, low), stack = mist(vec2(s * 9. + which, r.y * 58. + 2.2 * mist(vec2(s * 13. + which, r.y * 7.))));
    h += body * (.0052 * (worn.a - .5) * 2. + .0045 * mist(vec2(s * 17. + which + 1.4 * mist(vec2(r.y * 9., which)), r.y * 4.)) * smoothstep(.03, .14, below) + .0065 * stack * (.7 * foot + (front ? .15 : .8) * knee));
    // The weave itself is the worn cloth in fabric.js. Over it, whole bands of thicker yarn show, more upright than across.
    float slub = mist(vec2(s * 420. + which, r.y * 22.)) - .5, weft = mist(vec2(s * 30. + which, r.y * 520.)) - .5;
    gStitch *= 1. - gMetal; gCream = clamp((worn.a - .5) * 3., 0., 1.); gWear += 1.2 * worn.r + slub * (.05 + .22 * worn.r) + weft * (.02 + .18 * worn.r) + .08 * (mist(vec2(s * 90. + which, r.y * 30.)) - .5); gDirt += worn.g * (1. + .35 * (mist(vec2(s * 160., r.y * 70.) + which) - .5)); gGrime += worn.b;
    return h;
  }`;

// On these two, l.x runs from the middle of the front or back, and the side seams are at l.w.
const SKIRT = `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0.; float which = front ? 0. : 31., side = l.w - abs(s), below = max(down - .030, 0.), body = over(down - .030, w);
    // A flat, faced waistband, a dart to each side of the middle, and a seam at the sides and down the back.
    h += (1. - body) * .0007 + .8 * seam(down - .030, s, w, 1.);
    h += .8 * seam(abs(s) - .068 + below * .10, r.y, w, body * (1. - smoothstep(front ? .055 : .075, front ? .085 : .105, below)));
    h += .8 * seam(l.y, r.y, w, step(side, .06) * body) + .8 * seam(r.x, r.y, w, front ? 0. : body);
    // It falls in long soft folds that open towards the hem.
    h += body * .0050 * mist(vec2(s * 26. + which + .8 * mist(vec2(r.y * 9., which)), r.y * 2.5)) * smoothstep(.05, .20, below);
    float turn = over(.018 - low, w); h += turn * .0004 + .4 * seam(low - .018, s, w, .5);
    return h;
  }`;

const TUBE = `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, edge = min(down, low), h = 0.;
    // Fine ribs from top to bottom. There are as many at every height, so they spread where the knit is stretched most.
    float wide = max(l.w, .05) / 41.5, q = abs(fract(s / wide) - .5) * 2., clear = 1. - smoothstep(.14, .42, w / wide), rib = 1. - q * q * q;
    h += .00125 * rib * clear; gSeam = max(gSeam, .55 * smoothstep(.45, 1., q) * clear);
    // Both edges are turned in and held by two rows of stitching.
    float turn = over(.0135 - edge, w); h += .0006 * turn + sew(edge - .0110, s, w, 1.) + sew(edge - .0135, s, w, 1.);
    // Drawn in a little at the sides.
    h += .0016 * mist(vec2(r.y * 75., r.x > 0. ? 3. : 9.)) * exp(-(l.w - abs(s)) / .030);
    return h;
  }`;
// A hoodie: heavy, napped sweatshirt cloth in one even colour, so what is seen of it is all relief. l.x runs from the middle of the front or back, and l.z is half at the seam a sleeve is set in along, which hangs down off the shoulder.
const DYED = `
  float gMetal, gDip;
  /** Two pieces joined and pressed open, with one row of stitching beside it. */
  float join(float d, float t, float w, float on) {
    gDip = max(gDip, on * .5 * line(d, .00035, w));
    return on * (.0011 * exp(-pow((d - .0035) / .0032, 2.)) - .0010 * bump(d, .0014) * smoothstep(.003, .0008, w) + .0007 * mist(vec2(t * 85., 5.)) * exp(-abs(d) / .010)) + sew(d - .0075, t, w, on);
  }
  /** The nap: soft cotton, a little uneven from one stitch to the next. */
  float nap(vec2 p, float w) { return .00016 * mist(p * vec2(760., 760.)) * smoothstep(.0008, .0003, w) + .00016 * mist(p * vec2(330., 330.) + 7.) * smoothstep(.0020, .0007, w); }
  /** Fine ribbing, as many ribs at every height, going by n of them. */
  float ribs(float q, float wide, float w) { float k = abs(fract(q) - .5) * 2.; return (1. - k * k) * (1. - smoothstep(.07, .20, w / wide)); }`;
const DYE = `
        // One even colour all over, but for the hollows, the thread and the zip.
        base *= 1. - .55 * clamp(gDip, 0., 1.); base = mix(base, base * .80, .55 * clamp(gStitch, 0., 1.)); base = mix(base, vec3(.20, .145, .10), clamp(gMetal, 0., 1.));`;
const HOODIE = `${DYED}
  uniform vec3 uFrom, uAlong, uZip; uniform vec2 uBand;
  vec3 onArm(vec3 r, vec4 i) { return vec3(dot(vec3(abs(r.x), r.y, r.z) - uFrom, uAlong), atan(i.y, i.x), length(i.xy)); } // how far down the arm, how far round it from the top, and how far out
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gMetal = gDip = 0.;
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0.; float set = (l.z - .5) / 8., arm = over(set, w), body = 1. - arm, high = smoothstep(uFrom.y - .10, uFrom.y - .06, r.y), which = arm > .5 ? (r.x > 0. ? 0. : 17.) : l.y + .012 * high > 0. ? 40. : 71.;
    vec3 a = onArm(r, i); float turn = abs(a.y), deep = mix(uBand.x, uBand.y, arm), in_ = over(deep - low, w), cloth = 1. - in_, side = l.w - abs(s);
    // The bands: close, deep ribbing, with the cloth gathered on to it in one thick seam.
    float around = arm > .5 ? a.y * .5 / PI * 74. : s / max(l.w, .05) * 118.; h += in_ * .00055 * ribs(around, .0036, w); gDip = max(gDip, in_ * .22 * (1. - ribs(around, .0036, w)) * (1. - smoothstep(.0007, .0020, w)));
    float t = arm > .5 ? a.y * .065 : s; h += join(low - deep, t, w, .5) + cloth * .0036 * mist(vec2(t * 62. + which, 3.)) * exp(-max(low - deep, 0.) / .024) * smoothstep(0., .022, low - deep);
    h += .0009 * over(.004 - low, w);
    // Seams: round the armholes, along the shoulders, and down the sides and under the arms.
    float near = step(abs(set), .055), run = r.y + r.z; h += join(-set, run, w, near * cloth);
    h += join(l.y + .012, abs(s), w, high * body * step(abs(l.y), .06)) + cloth * seam(l.y, r.y, w, (1. - high) * body * step(side, .08) * .45);
    h += cloth * arm * seam((PI - turn) * a.z, a.x, w, step(2.4, turn) * .45);
    // The neck, where the hood is sewn on.
    h += body * (sew(down - .0070, s, w, 1.) + .0008 * exp(-down / .006));
    // The zip: brass gone dark, between two folded edges, each held by a row of stitching close by and another further out.
    if (front && arm < .5) {
      float x = abs(s), on = over(uZip.x + .004 - r.y, w), tape = on * over(.0066 - x, w), k = r.y / .0034 + (s > 0. ? .5 : 0.), f = abs(fract(k) - .5), tooth = over((.27 - f) * .0034, w) * over(.0043 - x, w) * over(x - .0002 + .0011, w);
      tooth = mix(tooth, .55 * over(.0043 - x, w), smoothstep(.0009, .0022, w)); gMetal = max(gMetal, on * tooth); gDip = max(gDip, tape * (1. - tooth) * mix(.55, .95, over(.0046 - x, w)));
      h += on * (.0013 * tooth * bump(x, .0056) + .0019 * over(x - .0066, w) * exp(-max(x - .0066, 0.) / .010)) + sew(x - .0125, r.y, w, on) + sew(x - .0235, r.y, w, on);
      h += on * .0016 * mist(vec2(r.y * 55. + (s > 0. ? 0. : 9.), x * 30.)) * exp(-pow((x - .018) / .016, 2.));
    }
    // Soft, round creases: across the crook of the elbow and above the cuffs on the sleeves, and long ones in the body, drawn from under the arms.
    float bent = exp(-pow((a.x / uZip.z - .52) / .16, 2.)), above = exp(-max(low - uBand.y, 0.) / .09), ways = r.x > 0. ? 0. : 17., fold = mist(vec2(cos(a.y) * 1.7 + ways, a.x * 23. + 2.2 * sin(a.y) + 1.8 * mist(vec2(cos(a.y) + ways, a.x * 8.)))), drape = mist(vec2(s * 15. + which + 1.6 * mist(vec2(r.y * 8., which)), r.y * 5.));
    float loose_ = cloth * smoothstep(0., .035, low - deep); // running out before the bands
    h += loose_ * (arm * .0095 * fold * (.35 + .65 * max(bent, above)) + body * .0078 * drape * smoothstep(.09, .17, length(r.xz)));
    return h + cloth * nap(arm > .5 ? vec2(a.y * .065, a.x) : vec2(s, r.y), w);
  }`;
// Its hood, two layers thick. l is how far across from the seam down the middle, how far in from the edge, which layer, and how far up from the neck.
const HOOD = `${DYED}
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gMetal = gDip = 0.;
    float s = l.x, edge = l.y, up = l.w, h = 0.; bool in_ = l.z > .5; float which = (s > 0. ? 0. : 17.) + (in_ ? 31. : 0.);
    float hem = over(.0235 - edge, w); h += hem * .0008 + sew(edge - .0215, r.y + s, w, 1.) + .0006 * hem * mist(vec2((r.y + s) * 70., edge * 30.));
    h += join(s, edge, w, 1.) + sew(s + .0075, edge, w, 1.); h += join(up - .001, s, w, in_ ? 0. : 1.);
    float fold = mist(vec2(s * 13. + which + 1.5 * mist(vec2(edge * 9., which)), up * 11.)); h += .0055 * fold * smoothstep(0., .05, edge);
    return h + nap(vec2(s, edge), w);
  }`;
const ROUND = 'vec2((l.y > 0. ? 1. : -1.) * l.x, r.y)';
const FLEECE = { yarn: 'fleece', deep: .00034, loose: .0008, uneven: .02, tint: .42, light: { roughness: 0.92, sheenRoughness: 0.42, specularIntensity: 0.14 }, tone: DYE };
/** How each garment is made up, of what cloth, how uneven that hangs, and how it takes the light. */
const MAKE = {
  shorts: { cut: SHORTS, yarn: 'plain', loose: .0008, uneven: .12, tint: .45, light: {}, thread: `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y)` },
  skinny: { cut: SKINNY, yarn: 'worn', deep: .00020, loose: .0007, uneven: 0, tint: 0, light: { roughness: 0.90, sheenRoughness: 0.85, specularIntensity: 0.14 }, sizes: ({ floor }) => ({ uWash: { value: washed() }, uFloor: { value: floor } }), thread: `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y)`, tone: `
        // The dye rubs off to near white, dirt lies over that, and grime darkens the lot. These are the colours the photo was measured in.
        if (gFray < 0.) discard; float shade = base.g / max(diffuseColor.g, 1e-4), n = (textureGrad(uYarn, t, tx * .5, ty * .5).g - .40) * 3.2, plain_ = 1. - max(gFluff, gMetal), blot = (yarn.a - .5) * 2.; n *= plain_;
        float rub = clamp(gWear + .10 * blot * plain_, 0., 1.); base = mix(diffuseColor.rgb, mix(vec3(.40, .50, .50), vec3(.55, .53, .40), gCream), clamp(rub + n * (.07 + .22 * rub) + .095 * max(n, 0.) * max(n, 0.), 0., .95));
        gDirt *= 1. - .22 * n + .30 * blot; gGrime *= (1. - .25 * n - .20 * blot) * (1. - .7 * gCream); gDirt *= 1. - .5 * gCream; shade *= max(1. + .24 * n, .35) * (1. - .30 * yarn.b * near);
        base = mix(base, vec3(.158, .155, .098), clamp(gDirt, 0., .95)); base = mix(base, vec3(.011, .015, .015), clamp(gGrime, 0., .85)) * shade * (1. - .60 * gDip);
        base = mix(base, mix(vec3(.21, .16, .062), vec3(.42, .20, .035), clamp(gGold, 0., 1.)), .88 * clamp(gStitch, 0., 1.)); base = mix(base, vec3(.30, .36, .27), gMetal); base = mix(base, vec3(.47, .43, .33) * (.7 + .6 * yarn.r), .85 * gFluff);` },
  skirt: { cut: SKIRT, yarn: 'crepe', deep: .00014, loose: .0007, uneven: .04, tint: .16, thread: ROUND, light: { roughness: 0.62, sheenRoughness: 0.45, specularIntensity: 0.45 } },
  tube: { cut: TUBE, yarn: 'swim', loose: .0002, uneven: .04, tint: .12, thread: ROUND, light: { roughness: 0.74, sheenRoughness: 0.5 } },
  hoodie: { ...FLEECE, cut: HOODIE, thread: `l.z > .5 ? vec2(onArm(r, i).y * .065, onArm(r, i).x) : vec2(l.x, r.y)`, sizes: ({ zip, low, arm, band, cuff }) => ({ uBand: { value: new THREE.Vector2(band, cuff) }, uFrom: { value: new THREE.Vector3(...arm.from) }, uAlong: { value: new THREE.Vector3(...arm.u) }, uZip: { value: new THREE.Vector3(zip, low, arm.len) } }) },
  hood: { ...FLEECE, cut: HOOD, thread: 'l.xy' },
};
MAKE.crop = MAKE.hoodie;

// Her tank top: smooth jersey, bound round the neck and arms, with two rows of stitching close together beside the binding and along the hem.
// The drawing is bleached into it, so it is only colour, and the knit goes on through it. l.z is how far down the cloth is from the neckline.
const TANK = `
  uniform sampler2D uDrawn; uniform vec3 uPale, uDeep; uniform float uDot;
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0., side = l.w - abs(s);
    float bound = over(.0095 - down, w), t = abs(s) + r.y; h += bound * (.0009 * bump(down - .0046, .0056) + .00030 * mist(vec2(t * 160., down * 60.))) + .8 * seam(down - .0098, t, w, 1.) + sew(down - .0114, t, w, 1.) + sew(down - .0134, t, w, 1.);
    h += .0004 * over(.0190 - low, w) + sew(low - .0165, s, w, 1.) + sew(low - .0190, s, w, 1.);
    h += .8 * seam(l.y, r.y, w, step(side, .05) * over(down - .0098, w));
    // Pulled snug: faint creases drawn in towards the waist at the sides.
    h += .0011 * mist(vec2(r.y * 60. + 7. * abs(s), r.x > 0. ? 3. : 9.)) * exp(-side / .035) * smoothstep(.02, .06, down);
    return h;
  }`;
MAKE.tank = { cut: TANK, yarn: 'swim', deep: .00012, loose: .0003, uneven: .05, tint: .16, thread: ROUND, light: { roughness: 0.82, sheenRoughness: 0.5, specularIntensity: 0.22 },
  sizes: ({ half }) => ({ uDrawn: { value: bleached() }, uPale: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uDot: { value: half * 0.93 / HALF } }), tone: `
        if (vLay.y > 0.) {
          vec2 p = (vec2(vLay.x, vLay.z) / uDot + vec2(${(FRONT - FROM[0]).toFixed(1)}, ${(TOP - FROM[1]).toFixed(1)})) / ${ACROSS_.toFixed(1)}, px_ = vec2(lx.x, lx.z) / uDot / ${ACROSS_.toFixed(1)}, py_ = vec2(ly.x, ly.z) / uDot / ${ACROSS_.toFixed(1)};
          if (all(greaterThan(p, vec2(0.))) && all(lessThan(p, vec2(1.)))) {
            vec3 drawn = textureGrad(uDrawn, p, px_, py_).rgb; float patchy = mist(uv * vec2(240., 190.)), on_ = clamp(drawn.r * (.80 + .34 * patchy + .30 * (yarn.r - .5) * near), 0., 1.);
            base = mix(base, uDeep * .55 + base * .45, .42 * drawn.b * (1. - drawn.r)); base = mix(base, mix(uPale, uDeep, clamp(drawn.g * 1.1 + .45 * (patchy - .5), 0., 1.)) * (1. + .16 * (yarn.g - .5) * near), on_);
          }
        }
        base = mix(base, base * .62, .75 * clamp(gStitch, 0., 1.));` };

// His long shirt: thin cotton, crinkled along the thread, dyed in clouds of three colours. The design is printed, flocked and stitched on to it (crest.js), so the
// last two stand up from the cloth. l.x runs from the front edge, or from the middle where it is buttoned, and l.w is how far down the cloth is from the neckline.
const CLOUDS = `
  uniform vec3 uCool, uWarm;
  /** The dye: clouds of it with soft edges, blotted and worn paler here and there. p is in metres, and each piece of cloth took it on its own. */
  vec3 clouds(vec3 base, vec2 p, float w) {
    vec2 q = p + .035 * vec2(mist(p * 21.), mist(p * 21. + 40.)); float a = .62 * mist(q * vec2(17., 12.)) + .38 * mist(q * 47. + 9.), b = .6 * mist(q * vec2(15., 9.) + 70.) + .4 * mist(q * 52. + 31.), c = .5 * mist(q * 38. + 5.) + .3 * mist(q * 90. + 3.) + .2 * mist(p * 260.);
    base = mix(base, uWarm, smoothstep(.32, .72, a)); base = mix(base, uCool, .9 * smoothstep(.38, .76, b)); return base * (.62 + .66 * c) * (.84 + .28 * mist(q * 5. + 17.));
  }
  float crinkle(vec2 p, float w) { float n = mist(vec2(p.x * 210. + 3. * mist(p * 30.), p.y * 17.)) + .6 * mist(vec2(p.x * 420. + 2. * mist(p * 60. + 9.), p.y * 34.)); return n * (1. - smoothstep(.0012, .0035, w)); }`;
const onCrest = (s, down) => `(vec2(${(EDGE[0] - AT[0]).toFixed(1)}, ${(EDGE[1] - AT[1]).toFixed(1)}) + vec2(${s} - ${LEAN} * ${down}, ${down}) / uDot) / vec2(${OVER.map((v) => v.toFixed(1)).join()})`;
const SHIRT = `${CLOUDS}
  uniform vec3 uFrom, uAlong, uZip; uniform vec2 uBand; uniform float uDot, uOpen; uniform sampler2D uCrest; uniform vec3 uInk, uPrint, uFlock, uGold; float gDip, gGloss;
  vec3 onArm(vec3 r, vec4 i) { return vec3(dot(vec3(abs(r.x), r.y, r.z) - uFrom, uAlong), atan(i.y, i.x), length(i.xy)); }
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gDip = 0.;
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0.; float set = (l.z - .5) / 8., arm = over(set, w), body = 1. - arm, high = smoothstep(uFrom.y - .10, uFrom.y - .06, r.y), which = arm > .5 ? (r.x > 0. ? 0. : 17.) : l.y + .012 * high > 0. ? 40. : 71.;
    vec3 a = onArm(r, i); float turn = abs(a.y), t = arm > .5 ? a.y * .065 : s, run = r.y + r.z, cuffs = arm * (1. - uBand.x), near = step(abs(set), .055);
    // Cuffs: two layers, stitched all round, with the sleeve gathered into them.
    float in_ = cuffs * over(uBand.y - low, w), cloth = 1. - in_; h += in_ * .0011 + cuffs * (seam(low - uBand.y, t, w, .45) + sew(low - uBand.y + .0030, t, w, 1.) + sew(low - .0040, t, w, 1.)) + cuffs * cloth * .0030 * mist(vec2(t * 95. + which, 3.)) * exp(-max(low - uBand.y, 0.) / .030);
    h += body * (.0006 * over(.0080 - low, w) + sew(low - .0070, s, w, 1.));
    // Seams, each pressed over and stitched down again: the armholes, the shoulders, the sides, and the yoke across the back.
    h += (seam(set, run, w, near) + sew(-set - .0065, run, w, near) + .0005 * near * body * over(.0065 + set, w));
    float top_ = l.y - .022; h += body * high * step(abs(top_), .06) * (seam(top_, abs(s), w, 1.) + sew(top_ + .0050, abs(s), w, 1.)) + cloth * body * (1. - high) * (seam(l.y, r.y, w, step(.12, abs(s))) + sew(l.y + .0055, r.y, w, step(.12, abs(s))));
    h += cloth * arm * (seam((PI - turn) * a.z, a.x, w, step(2.4, turn)));
    if (!front && arm < .5) { float yoke = r.y - uFrom.y + .035; h += seam(yoke, s, w, 1.) + sew(yoke - .0050, s, w, 1.); float box = over(-yoke, w) * exp(yoke / .11); h += box * (.0022 * bump(abs(s) - .012, .010) - .0016 * bump(s, .009)); }
    h += body * sew(down - .0040, s, w, 1.);
    if (front && arm < .5) {
      // The front edges: buttoned, his left lies over his right. Open, each has its own band.
      float x = uOpen > .5 ? abs(s) - .0160 : s, on = over(.0165 - abs(x), w), left = s > 0. || uOpen < .5 ? 1. : 0.; h += on * .0008 + sew(x - .0125, r.y, w, 1.) + sew(x + .0125, r.y, w, 1.);
      if (uOpen < .5) { gDip = max(gDip, .75 * bump(s + .0172, .0016)); h += -.0010 * smoothstep(-.0160, -.0175, s) * exp((s + .0175) / .012); h += .0012 * mist(vec2(r.y * 48., s * 30.)) * exp(-pow((abs(s) - .022) / .016, 2.)); }
      vec2 p = ${onCrest('s', 'l.w')}; if (all(greaterThan(p, vec2(0.))) && all(lessThan(p, vec2(1.)))) { vec4 d = textureLod(uCrest, p, max(0., log2(w / uDot * 4.))); h += .00055 * d.b + .00075 * d.a; }
    }
    // Creases: the crinkle of the cloth itself, along the sleeves most of all, and soft folds in the body and round the elbow.
    float bent = exp(-pow((a.x / uZip.z - .52) / .16, 2.)), fold = mist(vec2(cos(a.y) * 1.7 + which, a.x * 23. + 2.2 * sin(a.y) + 1.8 * mist(vec2(cos(a.y) + which, a.x * 8.)))), drape = mist(vec2(s * 17. + which + 1.6 * mist(vec2(r.y * 8., which)), r.y * 4.));
    h += cloth * (arm * (.0065 * fold * (.3 + .7 * bent) + .0042 * mist(vec2(a.y * 5.5 + which + mist(vec2(a.x * 9., which)), a.x * 5.))) + body * .0062 * drape * smoothstep(.09, .17, length(r.xz)));
    return h + (.00065 + .00045 * arm) * cloth * crinkle(arm > .5 ? vec2(a.y * .065, a.x) : vec2(s, r.y - .85 * abs(l.y) * smoothstep(uFrom.y - .10, uFrom.y - .04, r.y)), w);
  }`;
const SHIRTED = `
        { float arm_ = step(.5, vLay.z); vec2 q = arm_ > .5 ? uv + (vRest.x > 0. ? vec2(3.1, 7.) : vec2(9.3, 2.)) : uv + (vLay.y > 0. ? vec2(vLay.x > (uOpen > .5 ? 0. : -.0168) ? .6 : 0., 0.) : vec2(5., 1.)); float weave_ = 1. + .30 * (yarn.g - .5) * near;
        base = clouds(diffuseColor.rgb, q, w) * weave_; base *= 1. - .40 * clamp(gSeam, 0., 1.); gGloss = 0.;
        if (vLay.y > 0. && arm_ < .5) {
          vec2 p = ${onCrest('vLay.x', 'vLay.w')}, px_ = ${onCrest('(vLay.x + lx.x)', '(vLay.w + lx.w)')} - p, py_ = ${onCrest('(vLay.x + ly.x)', '(vLay.w + ly.w)')} - p;
          if (all(greaterThan(p, vec2(0.))) && all(lessThan(p, vec2(1.)))) {
            vec4 d = textureGrad(uCrest, p, px_, py_); float wear_ = clamp(.55 + .75 * mist(uv * 190.) * (.5 + mist(uv * 34. + 8.)) - .35 * yarn.b * near, 0., 1.); // the print has washed out in places, and the thread shows through it
            base = mix(base, uInk, .88 * d.r * wear_); base = mix(base, uPrint, .80 * d.g * wear_);
            base = mix(base, uFlock * (.75 + .6 * mist(uv * 2100.) * near + .15), clamp(d.b * 1.05, 0., 1.)); float twine = .5 + .5 * sin((uv.x + uv.y * .55) * 9200.); base = mix(base, uGold * mix(1., .55 + .62 * twine, near), d.a); gGloss = d.a;
          }
        }
        base *= 1. - .55 * clamp(gDip, 0., 1.); base = mix(base, base * 1.30 + .012, .7 * clamp(gStitch, 0., 1.)); }`;
const inks = () => Object.fromEntries(['uCool', 'uWarm', 'uInk', 'uPrint', 'uFlock', 'uGold'].map((k) => [k, { value: new THREE.Color() }]));
const COTTON = { yarn: 'plain', deep: .00012, loose: .0006, uneven: 0, tint: 0, light: { roughness: 0.88, sheenRoughness: 0.6, specularIntensity: 0.16 } };
MAKE.shirt = { ...COTTON, cut: SHIRT, thread: 'l.z > .5 ? vec2(atan(i.y, i.x) * .065, dot(vec3(abs(r.x), r.y, r.z) - uFrom, uAlong)) : vec2(l.x, r.y - .85 * abs(l.y) * smoothstep(uFrom.y - .10, uFrom.y - .04, r.y))', tone: SHIRTED, gloss: 'if (gl_FrontFacing) { roughnessFactor = mix(roughnessFactor, .42, gGloss); }',
  sizes: ({ zip, low, arm, cuff, rolled, open, chest }) => ({ ...inks(), uCrest: { value: crested() }, uDot: { value: chest / 272 }, uOpen: { value: open ? 1 : 0 }, uBand: { value: new THREE.Vector2(rolled ? 1 : 0, cuff) }, uFrom: { value: new THREE.Vector3(...arm.from) }, uAlong: { value: new THREE.Vector3(...arm.u) }, uZip: { value: new THREE.Vector3(zip, low, arm.len) } }) };
// Its collar and turned-up cuffs, which are drawn shapes (shirt.js). l is how far along, how far up from the stitched edge, and which piece it is.
MAKE.shirtpiece = { ...COTTON, thread: 'l.xy', sizes: inks, cut: `${CLOUDS}
  uniform vec3 uInk, uPrint, uFlock, uGold;
  float cut(vec3 r, vec4 i, vec4 l, float w) { gStitch = gSeam = 0.; float h = sew(l.y - .0052, l.x, w, 1.) + sew(i.x - .0052, l.y, w, 1.); if (l.z > .5) h += sew(l.y - .0360, l.x, w, 1.); return h + .0024 * mist(vec2(l.x * 40. + l.z * 9., l.y * 22.)) * l.z + .00055 * crinkle(l.z > .5 ? l.xy : l.yx, w); }`,
  tone: `base = clouds(diffuseColor.rgb, uv + vLay.z * 3.7 + 11., w) * (1. + .30 * (yarn.g - .5) * near); base = mix(base, base * 1.30 + .012, .7 * clamp(gStitch, 0., 1.));` };
/** What has more colours than the cloth's own gets the rest of them here. */
export function tinted({ userData: { own } }, color) {
  if (own.uCool) { const way = Object.values(SHIRTS).find((w) => w.color === color) || SHIRTS.Storm; for (const [k, c] of [['uCool', 'cool'], ['uWarm', 'warm'], ['uInk', 'ink'], ['uPrint', 'pale'], ['uFlock', 'flock'], ['uGold', 'thread']]) own[k].value.set(way[c]); return; }
  if (!own.uPale) return; const { pale, deep } = Object.values(TANKS).find((w) => w.color === color) || TANKS.Plum; own.uPale.value.set(pale); own.uDeep.value.set(deep); }

// His airbrushed one: a pullover in charcoal marl with a pouch in front. The paint is one picture (spray.js), and `onPicture` says where in it a place is.
const num = (v) => Number(v).toFixed(5), part = ({ panel: [x, y, w, h], from, size }) => `(vec2(${num(x)}, ${num(y)}) + clamp((p - vec2(${num(from[0])}, ${num(from[1])})) / vec2(${num(size[0])}, ${num(size[1])}), .002, .998) * vec2(${num(w)}, ${num(h)})) / ${num(PICTURE)}`;
const PAINTED = (where_) => `uniform sampler2D uPaint; uniform vec4 uLie; // where the neck is, how far down the hem, how far out the armholes, and how long the arms
  vec2 onPicture(vec3 r, vec4 i, vec4 l) { ${where_} }
  float cut(`;
const AIR = `
        { // Marl: dark and pale fibres spun together, in short flecks along the rows.
          float clear_ = smoothstep(.0013, .0004, w); vec2 q = uv; float dark = mist(q * vec2(230., 1500.)), pale = mist(q * vec2(300., 1900.) + 31.), slub = mist(q * vec2(46., 520.) + 9.);
          base *= 1. + .20 * (slub - .5) * smoothstep(.0032, .0010, w); base *= mix(1., .62 + .76 * dark, clear_); base = mix(base, base * 2.1 + .035, clear_ * .55 * smoothstep(.58, .92, pale));
          // The paint sits on the crowns of the knit first, and lets the cloth through where it is thin.
          vec2 p0 = onPicture(vRest, vInfo, vLay), px_ = onPicture(vRest + rx, vInfo + ix, vLay + lx) - p0, py_ = onPicture(vRest + ry, vInfo + iy, vLay + ly) - p0; if (dot(px_, px_) > .0009) px_ = vec2(.0004, 0.); if (dot(py_, py_) > .0009) py_ = vec2(0., .0004);
          vec4 paint = textureGrad(uPaint, p0, px_, py_); float on_ = clamp(paint.a * (1. + (1. - paint.a) * near * (.9 * (yarn.r - .5) + .5 * (dark - .5))), 0., 1.);
          base = mix(base, pow(paint.rgb, vec3(2.2)) * (.90 + near * (.16 * (yarn.g - .5) - .10 * yarn.b) + .06 * (dark - .5) * clear_), on_); }${DYE}`;
const POUCH = `
    // The pouch: one piece sewn on over the bottom band, open at both slanting sides.
    if (front && arm < .5) {
      float k = uLie.z / .27, up = low - deep, x = abs(s) / k, d = max(up - .205, max(x - .165, dot(vec2(x - .165, up - .075), vec2(.8944, .4472)))), slit = over(dot(vec2(x - .165, up - .075), vec2(.8944, .4472)) + .0006 - max(up - .205, x - .165), w), on = over(up, w), run_ = slit > .5 ? up : up > .19 ? s : up;
      h += on * (.0022 * over(-d, w) + .0010 * bump(d + .003, .004)); h += sew(d + .0055, run_, w, on) + sew(d + .0125, run_, w, on * slit); gDip = max(gDip, on * (.75 * slit * line(d - .0012, .0016, w) + .35 * (1. - slit) * line(d, .0005, w)));
    }
    return h + cloth * nap(`;
const lie = ({ neck, low, chest, arm }) => ({ uPaint: { value: sprayed() }, uLie: { value: new THREE.Vector4(neck[1] + 0.004, neck[1] + 0.004 - low, chest, arm.len) } });
MAKE.sprayed = { ...MAKE.hoodie, tone: AIR, tint: .20, sizes: (m) => ({ ...MAKE.hoodie.sizes({ ...m, zip: -9 }), ...lie(m) }), // and no zip
  cut: HOODIE.replace('float cut(', PAINTED(`
    if (l.z > .5) { vec3 a = onArm(r, i); float q = (a.y + 1.1708) * 60., y = 480. + a.x / uLie.w * 635.; if (r.x > 0.) { vec2 p = vec2(205. - q, y); return ${part(PANELS.left)}; } vec2 p = vec2(975. + q, y); return ${part(PANELS.right)}; }
    float x = l.x / uLie.z * ${num(ARMHOLE)}; vec2 p = vec2(${num(MIDDLE)}, ${num(NECK)} + (uLie.x - r.y) / uLie.y * ${num(TALL)});
    if (l.y + .012 * smoothstep(uFrom.y - .10, uFrom.y - .06, r.y) > 0.) { p.x += x; return ${part(PANELS.front)}; } p.x -= x; return ${part(PANELS.back)};`)).replace('return h + cloth * nap(', POUCH) };
MAKE.sprayedhood = { ...MAKE.hood, tone: AIR, tint: .20, sizes: lie, cut: HOOD.replace('float cut(', PAINTED(`vec2 p = vec2(250. + l.x * 800., l.z > .5 ? 0. : 60. + l.y * 1350.); return ${part(PANELS.hood)};`)) };

// Trousers that are all in their recipe.
const LEG = `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y)`; // where a thread is: across and up
// Her silk dress: satin, which throws back the light in broad soft bands, and little sewing to be seen. A seam runs from the point of the V out and down
// under the bust to the sides, and on behind down to the small of the back, with a dart to each cup. The edges are rolled.
const SLIP = `
  uniform vec4 uSlip; // the height of the V, of the seam at the sides and behind, and of the top of the bust seam
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0., t = abs(s) / max(l.w, .05), side = l.w - abs(s); bool front = l.y > 0.; float which = front ? 0. : 31.;
    float under = front ? mix(uSlip.x - .005, uSlip.y, 1. - pow(1. - t, 1.25)) : mix(uSlip.z, uSlip.y, smoothstep(0., 1., t)), below = under - r.y;
    h += .9 * seam(below * .88, s, w, 1.) + .0007 * exp(-pow((below + .004) / .0035, 2.));
    h += .8 * seam(abs(s) - .074 - .10 * below, r.y, w, front ? over(-below, w) * smoothstep(-.050, -.036, below) : 0.);
    h += .7 * seam(l.y, r.y, w, step(side, .06)); gSeam *= .75;
    h += .0008 * bump(down - .0022, .0026) + .5 * seam(down - .0052, s, w, 1.) + .0006 * bump(low - .0020, .0024) + .4 * seam(low - .0046, s, w, 1.);
    // Drawn a little from the darts and the side seams, and hanging in long soft folds.
    h += .0012 * mist(vec2(s * 60. + which, 4. + r.y * 14.)) * exp(-abs(below) / .022) + .0010 * mist(vec2(r.y * 48., which)) * exp(-side / .030);
    h += (.0085 * mist(vec2(s * 19. + which + .5 * mist(vec2(r.y * 3., which)), r.y * .8)) + .0014 * mist(vec2(s * 52. + which, r.y * 1.6))) * smoothstep(.12, .60, below);
    return h;
  }`;
MAKE.slip = { cut: SLIP, yarn: 'silk', deep: .00003, loose: .0005, uneven: .04, tint: .10, thread: ROUND, satin: true, light: { roughness: 0.40, metalness: 0.30, anisotropy: 0.75, ior: 1.75, specularIntensity: 1, sheen: 0.4, sheenRoughness: 0.35 }, sizes: ({ vee, side, back, waist }) => ({ uSlip: { value: new THREE.Vector4(vee, vee - 0.105, waist - 0.03, 0) } }) };

const sewn = ({ sew, tone }) => ({ cut: trousers(sew), yarn: 'denim', deep: .00020, loose: .0012, uneven: .18, tint: 0, light: { roughness: 0.88, sheenRoughness: 0.8, specularIntensity: 0.18 }, thread: LEG, tone: denim(tone) });
for (const id in RECIPES) if (RECIPES[id].sew) MAKE[id] = sewn(RECIPES[id]);

MAKE.cutoffs = { ...MAKE.denims, ...sewnShorts, loose: .0007, uneven: .14 };

// Her shredded ones, in black: sewn in black thread, with a silver button and rivets. The denim is rugged: thick uneven yarn, crushed into
// hard little creases that run into one another, with the dye rubbed off along their crowns and scuffed away in dry patches.
const CRUSH = `
  float gScuff;
  /** Hard creases, as in stiff cloth that has been crumpled up: 1 along the crown of each. */
  float ridge(vec2 p) { return 1. - abs(2. * mist(p) - 1.); }
  float cut(`;
MAKE.shreds = { ...MAKE.denims, yarn: 'worn', deep: .00042, loose: .0014, uneven: .12, tint: 0, light: { roughness: 0.96, sheenRoughness: 0.9, specularIntensity: 0.10 },
  // The yarn runs straight down beside the middle seam: lengths round the body bend there, on their way from one tube to two, and thick yarn shows it.
  thread: `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * mix(l.x - .5 * l.w, .11 - mix(l.w - l.x, .21 * asin(min(abs(r.x) / .21, .9)), smoothstep(.150, .040, abs(r.x))), smoothstep(uCrotch - .22, uCrotch - .02, r.y)), r.y)`,
  cut: MAKE.denims.cut.replace('float cut(', CRUSH).replace(/return h;\s*\}\s*$/, `
    vec2 q = vec2(s + which, r.y); q += .016 * vec2(mist(q.yx * 31. + 4.), mist(q * 27.)); float big = ridge(vec2(q.x * 21. + q.y * 9., q.y * 34. - q.x * 6.)), small = ridge(vec2(q.x * 58. - q.y * 22., q.y * 71. + q.x * 19.)), flat_ = body * (1. - gMetal) * smoothstep(0., .03, below);
    big *= big; small *= small; h += flat_ * (.0034 * big + .0013 * small * (.4 + .6 * big)) * smoothstep(.0040, .0014, w);
    gScuff = flat_ * (.34 * smoothstep(.45, 1., big) * mist(q * 38. + 2.) + .20 * smoothstep(.60, .98, small) * big + .50 * smoothstep(.54, .82, .6 * mist(q * vec2(34., 26.) + 9.) + .4 * mist(q * vec2(120., 90.))));
    return h;
  }`), tone: `
        // The yarn decides where the dye has gone: off its crowns first, and never out of the gaps between.
        vec3 pale = max(mix(vec3(.30, .32, .35), diffuseColor.rgb, .25), diffuseColor.rgb); float n = (yarn.g - .40) * 2.6, plain_ = 1. - gMetal, rub = .02 + .26 * max(gWear, 0.) + .32 * gScuff + .06 * smoothstep(uCrotch - .02, uCrotch + .13, vRest.y);
        base = mix(base, pale, clamp((rub + n * (.07 + .75 * rub)) * plain_, 0., .75)) * mix(1., (1. - .55 * yarn.b * near) * (1. + .30 * n), plain_); base *= (1. + .4 * min(gWear, 0.)) * (1. - .6 * gDip);
        base = mix(base, base * .55, gHide); base = mix(base, diffuseColor.rgb * .45, .75 * clamp(gSeam, 0., 1.)); base = mix(base, mix(diffuseColor.rgb * 1.3, vec3(.13, .135, .145), .8), .9 * clamp(gStitch, 0., 1.)); base = mix(base, vec3(.62, .63, .65), gMetal);` };

const bend = `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * ((hx - hh) * a + (hy - hh) * b)); }`;

/** What a garment is drawn with. Without `marks`, from its cutting, it can't be drawn yet, but the graphics card can get it ready. */
export function clothMaterial({ id, marks }) {
  const make = MAKE[id], u = { uThree: { value: 3 }, ...(marks && { uYarn: { value: fabric(make.yarn) }, uCrotch: { value: marks.crotch }, ...mistiness(), ...make.sizes?.(marks) }) };
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.80, sheen: 1, sheenRoughness: 0.55, specularIntensity: 0.30, ...make.light });
  m.userData.own = u; m.customProgramCacheKey = () => `cloth-${id}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    tuck(s); sinkBehindCloth(s, SINK.cloth);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec4 aInfo, aLay; varying vec3 vRest; varying vec4 vInfo, vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vLay = aLay; vInfo = aInfo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; varying vec4 vInfo, vLay; uniform sampler2D uYarn; uniform float uCrotch; uniform int uThree;
      ${TOOLS}${make.cut}
      vec2 thread(vec3 r, vec4 l, vec4 i) { return ${make.thread}; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec4 lx = dFdx(vLay), ly = dFdy(vLay), ix = dFdx(vInfo), iy = dFdy(vInfo);
        float w = clamp(max(length(rx), length(ry)), .00004, .01), near = 1. - smoothstep(.0003, .0016, w);
        float hx, hy, hh = 0.; // here, one pixel across and one down, going round rather than written out three times, which takes the graphics card seconds to make ready
        for (int k = 0; k < uThree; k++) { float a = k == 0 ? 1. : 0., b = k == 1 ? 1. : 0.; gStitch = gSeam = 0.; hy = hh; hh = cut(vRest + a * rx + b * ry, vInfo + a * ix + b * iy, vLay + a * lx + b * ly, w); if (k == 0) hx = hh; }
        vec2 uv = thread(vRest, vLay, vInfo), gx = thread(vRest + rx, vLay + lx, vInfo + ix) - uv, gy = thread(vRest + ry, vLay + ly, vInfo + iy) - uv;
        if (dot(gx, gx) > 9. * w * w) gx = vec2(w, 0.); if (dot(gy, gy) > 9. * w * w) gy = vec2(0., w); // across a seam
        const float A = ${(1 / ACROSS[make.yarn]).toFixed(3)}; vec2 t = uv * A, tx = gx * A, ty = gy * A;
        vec4 yarn = textureGrad(uYarn, t, tx, ty); float slow = textureGrad(uYarn, t * .13, tx * .13, ty * .13).a;
        const float R = ${(make.deep || 0.0001).toFixed(5)}; hx += R * textureGrad(uYarn, t + tx, tx, ty).r; hy += R * textureGrad(uYarn, t + ty, tx, ty).r; hh += R * yarn.r;
        // Cloth is never perfectly flat, even where it hangs smooth.
        { vec2 q = uv * vec2(34., 19.); hx += ${make.loose.toFixed(5)} * mist(q + gx * vec2(34., 19.)); hy += ${make.loose.toFixed(5)} * mist(q + gy * vec2(34., 19.)); hh += ${make.loose.toFixed(5)} * mist(q); }
        vec3 base = diffuseColor.rgb * (1. + ${make.tint.toFixed(3)} * (yarn.g - .5) * near + ${make.uneven.toFixed(3)} * (slow - .5) - .08 * yarn.b * near);
        base *= 1. - .55 * clamp(gSeam, 0., 1.); ${make.tone || 'base = mix(base, base * 1.35 + .008, .8 * clamp(gStitch, 0., 1.));'}
        diffuseColor.rgb = gl_FrontFacing ? base : diffuseColor.rgb * .6;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${make.gloss || ''}${make.tone === DYE ? 'if (gl_FrontFacing) { metalnessFactor = .9 * clamp(gMetal, 0., 1.); roughnessFactor = mix(roughnessFactor, .42, gMetal); }' : ''}${make.yarn === 'denim' || make.yarn === 'worn' ? 'if (gl_FrontFacing) { metalnessFactor = .85 * gMetal; roughnessFactor = mix(mix(roughnessFactor, .55, gHide), .36, gMetal); }' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (gl_FrontFacing) ${bend}`);
    // Satin throws the light back stretched out along its threads, which run slanting down a dress on the bias.
    if (make.satin) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
{ vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), T = up - normal * dot(up, normal) + .22 * cross(normal, up); if (dot(T, T) > 1e-6) { material.anisotropyT = normalize(T); material.anisotropyB = normalize(cross(normal, material.anisotropyT)); } }`);
  };
  return m;
}
