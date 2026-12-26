// How trousers are sewn, put together from the parts that a recipe asks for (recipes.js). Each part is worked out for every pixel from where
// it lies on the pattern, so all sizes are in metres on the cloth and fit any cut. The plainer tools they use are TOOLS in tailoring.js.
const f = (v) => { const s = String(Math.round(v * 1e5) / 1e5); return /[.e]/.test(s) ? s : `${s}.`; }; // the graphics card wants a point in every number

/** What thick thread and metal do: rows of stitches, felled seams, rivets and bar tacks. */
export const THREAD = `
  float gWear, gHide, gMetal, gDip;
  /** Thick stitching, as on denim: long stitches that sink into the cloth between them. */
  float top(float d, float t, float w, float on) {
    float f = abs(fract(t / .0036) - .5), dash = mix(smoothstep(.46, .38, f), .80, smoothstep(.0006, .0018, w));
    gStitch = max(gStitch, line(d, .00050, w) * dash * on);
    return on * smoothstep(.0018, .0006, w) * (.00042 * bump(d, .0007) * smoothstep(.5, .32, f) - .00035 * bump(d, .0022));
  }
  /** A felled seam: folded over to one side, held by two rows, and puckered along its length. */
  float fell(float d, float t, float w, float on) {
    float lap = over(d, w) * over(.0105 - d, w); gSeam = max(gSeam, .8 * line(d, .0004, w) * on);
    gWear += on * .30 * (mist(vec2(t * 150., 4.)) - .35) * exp(-abs(d - .005) / .006);
    return on * (.0009 * lap + .0007 * lap * mist(vec2(t * 150., 4.))) + top(d - .0020, t, w, on) + top(d - .0085, t, w, on);
  }
  float stud(vec2 p, float r, float w) { float d = length(p), in_ = over(r - d, w); gMetal = max(gMetal, in_); return in_ * (.0011 * bump(d, r) - .0005 * bump(d, r * .38)); }
  float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  /** A bar tack: a short, thick bar of close stitches, where a seam ends or takes the strain. It lies along p.x. */
  float tack(vec2 p, float half_, float w, float on) {
    float in_ = over(-box(p, vec2(half_, .0009)), w) * on; gStitch = max(gStitch, in_ * mix(.80 + .20 * sin(p.x * 9000.), .9, smoothstep(.0002, .0006, w)));
    return in_ * .0007 * smoothstep(.0018, .0006, w);
  }
`;

/** Five-pocket jeans, unless a recipe says otherwise. A part that is `null` is left out.
 *  `loops` is how far from the middle the belt loops are, front and back. The front `pocket` is scooped, or straight across the corner if
 *  `slant`, and `coin` is how far down the little one in it starts. `yoke` is how deep it is at the sides and in the middle. The `back` pockets
 *  are `at` from the middle and `down` from the band, half as wide as they look, and come to a `point`. `row` is how far the stitching
 *  goes down the side seam, and `turned` how deep the hem is. */
export const FIVE = {
  band: 0.040, loops: [0.078, 0.085], button: { down: 0.0195, size: 0.0085 }, patch: { at: 0.066, down: 0.021, wide: 0.029, tall: 0.0165 },
  fly: { long: 0.115, wide: 0.036, curve: 0.050 }, pocket: { wide: 0.112, deep: 0.078, slant: false, coin: 0.034, rivets: true }, yoke: [0.030, 0.066],
  back: { at: 0.092, down: 0.140, wide: 0.066, up: 0.070, tall: 0.088, point: 0.42 }, row: 0.150, turned: 0.014,
  creases: { pull: 0.0038, long: 0.011, stack: 0.010 }, worn: { rubbed: 0.46, creases: 0.20, pull: 1.1 },
};
/** A recipe laid over what it starts from. */
export const over = (base, more) => { const out = { ...base }; for (const k in more) out[k] = more[k] && base[k] && typeof more[k] === 'object' && !Array.isArray(more[k]) ? over(base[k], more[k]) : more[k]; return out; };

export function trousers(recipe) {
  const { band, loops, button, patch, fly, pocket, yoke, back, row, turned, creases, worn } = over(FIVE, recipe);
  return `${THREAD}  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gWear = gHide = gMetal = gDip = 0.;
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0., high = r.y > uCrotch - .012; const float B = ${f(band)};
    float band = over(B - down, w), body = 1. - band, below = max(down - B, 0.), which = (r.x > 0. ? 0. : 17.) + (front ? 0. : 31.), seat = high ? body : 0.;
    // The middle seam goes on down past the crotch to where the legs part, and run is how far along it, in under him.
    // Belt loops lie over everything else, so nothing under them is drawn.
    float loop = ${loops ? `min(abs(abs(r.x) - (front ? ${f(loops[0])} : ${f(loops[1])})), front ? 1. : abs(r.x))` : '9.'}, tab = over(.0055 - loop, w) * over(.046 - down, w) * over(down + .001, w), bare = 1. - tab;
    float mid = body * bare * over(r.y - uCrotch + .058, w), run = r.y + (front ? r.z : -r.z);
    // The band, folded and sewn along both edges, its loops, the button, and a leather patch behind.
    h += band * .0012 + seam(down - B, s, w, 1.) * .8 + top(down - .0030, s, w, bare) + top(down - B + .0030, s, w, bare);
    h += tab * .0016 + top(loop - .0036, down, w, tab) + tack(vec2(loop, down - .0445), .0050, w, tab) + tack(vec2(loop, down - .0022), .0050, w, tab); gDip = max(gDip, .5 * bump(loop - .0068, .0022) * over(.046 - down, w));
    ${button ? `if (front) h += stud(vec2(r.x - .001, down - ${f(button.down)}), ${f(button.size)}, w);` : ''}
    ${patch ? `if (!front && r.x < 0.) { vec2 p = vec2(s - ${f(patch.at)}, down - ${f(patch.down)}); float d = box(p, vec2(${f(patch.wide)}, ${f(patch.tall)})), on = over(-d, w); gHide = on; h += on * .0011 + top(d + .0030, abs(p.x) > .0255 ? p.y : p.x, w, on); }` : ''}
    if (front) {
      // The fly. His left side laps over the right, with a row along its edge. The double row curves in to land on that edge,
      // is held there by a bar tack, and from there down the two sides are felled together, right under the crotch.
      float x = r.x, end = ${f(fly.long)}; vec2 e_ = vec2(${f(fly.wide)}, ${f(fly.curve)}), q_ = vec2(x, max(below - end + e_.y, 0.)) / e_; float k_ = length(q_), turn_ = atan(q_.y, max(q_.x, 1e-4));
      float d = q_.y > 0. ? (k_ - 1.) * k_ / max(length(q_ / e_), 1e-3) : x - e_.x, t = q_.y > 0. ? end - e_.y + turn_ * .043 : below, on = seat * over(x - .0024, w), felled = mid * over(below - end + .0015, w);
      h += top(d, t, w, on) + top(d + .0062, t, w, on) + tack(vec2(d + .0031, (turn_ - .80) * .043), .0048, w, on) + tack(vec2(x - .0056, below - end), .0052, w, mid);
      h += mid * .0012 * over(x, w) * exp(-max(x, 0.) / .012) * smoothstep(uCrotch - .050, uCrotch, r.y) + seam(x, run, w, mid) + top(x - .0024, run, w, mid) + top(x - .0088, run, w, felled); gDip = max(gDip, mid * .45 * exp(min(x, 0.) / .0016) * over(-x, w));
      gWear += felled * .30 * (mist(vec2(run * 150., 4.)) - .35) * exp(-abs(x - .005) / .006);
      // Scooped pockets, with the little coin pocket inside his right one, and a rivet at each end.
      ${pocket ? `vec2 e = vec2(${f(pocket.wide)}, ${f(pocket.deep)}), q = vec2(s, below) / e; float k = length(q), g = ${pocket.slant ? '(q.x + q.y - 1.) / length(1. / e)' : '(k - 1.) * k / max(length(q / e), 1e-3)'}, along_ = atan(below / e.y, s / e.x) * .095, in_ = over(-g, w) * seat;
      h += seat * (.0016 * over(g, w) * exp(-max(g, 0.) / .015)) + top(g - .0030, along_, w, seat) + top(g - .0092, along_, w, seat); gDip = max(gDip, seat * .75 * exp(-max(-g, 0.) / .0035) * over(-g, w)); gWear += seat * .28 * exp(-max(g, 0.) / .0025) * over(g, w);
      ${pocket.coin ? `if (r.x < 0.) { float c = below - ${f(pocket.coin)}; h += in_ * .0010 * over(c, w) + top(c - .0028, s, w, in_) + top(c - .0080, s, w, in_); gDip = max(gDip, in_ * .4 * bump(c, .0016)); }` : ''}
      ${pocket.rivets ? `h += body * (stud(vec2(s - ${f(pocket.wide - 0.008)}, below - .0065), .0042, w) + stud(vec2(s - .0150, below - ${f(pocket.deep - 0.009)}), .0042, w));` : ''}` : ''}
    } else {
      // A yoke, deepest in the middle, over two patch pockets that come to a point.
      ${yoke ? `float y = below - mix(${f(yoke[0])}, ${f(yoke[1])}, clamp(s / max(l.w, .05), 0., 1.)); h += fell(y, s, w, seat);` : ''}
      ${back ? `float m = abs(r.x) * (1. + 7. * r.x * r.x), patch_ = body * over(.30 - below, w); vec2 p = vec2(m - ${f(back.at)}, below - ${f(back.down)}); float half_ = ${f(back.wide)} - .07 * (p.y + .07), d = max(max(abs(p.x) - half_, -${f(back.up)} - p.y), (p.y + abs(p.x) * ${f(back.point)} - ${f(back.tall)}) * .92), in_ = over(-d, w) * patch_, t = abs(p.x) > half_ - .012 ? p.y : p.x;
      h += in_ * .0016 + top(d + .0028, t, w, in_) + top(d + .0088, t, w, in_) + top(p.y + ${f(back.up)} - .0140, p.x, w, in_); gDip = max(gDip, patch_ * .7 * exp(-max(d, 0.) / .0030) * over(d, w)); gWear += .24 * patch_ * exp(-max(-d, 0.) / .0025) * over(-d, w);` : ''}
      h += fell(r.x, run, w, mid);
    }
    // Down the outside and inside of the leg, and a hem turned up twice, which twists as it is sewn.
    h += seam(l.y, r.y, w, step(s, .06) * body) + top(l.y + .0028, r.y, w, step(s, .06) * body * over(${f(row)} - below, w)) + tack(vec2(below - ${f(row)}, l.y + .0028), .0045, w, step(s, .06) * body) + fell(l.y, r.y, w, step(.09, s) * (high ? 0. : 1.));
    float turn = over(${f(turned)} - low, w), rope = mist(vec2((s + low * 1.1) * 95. + which, low * 30.)); h += turn * (.0010 + .0011 * rope) + top(low - ${f(turned - 0.002)}, s, w, 1.); gSeam = max(gSeam, .6 * line(low - ${f(turned + 0.0002)}, .0005, w)); gWear += turn * .34 * (rope - .30);
    // Creases: pulled across from between the legs, long ones down them, and shorter ones stacked behind the knee and above the feet.
    vec2 o = vec2(abs(r.x) - .012, r.y - uCrotch - .004); float away = length(o), knee = exp(-pow((r.y - uCrotch * .60) / .085, 2.)), foot = smoothstep(.26, .03, low) * smoothstep(.012, .035, low);
    float pull = mist(vec2(atan(o.y, o.x) * 5.2 + which, away * 8.)) * smoothstep(.01, .05, away) * exp(-away / .11), stack = mist(vec2(s * 9. + which, r.y * 46. + 2.2 * mist(vec2(s * 13. + which, r.y * 7.))));
    h += body * (${f(creases.pull)} * pull + ${f(creases.long)} * mist(vec2(s * 17. + which + 1.4 * mist(vec2(r.y * 9., which)), r.y * 4.)) * smoothstep(.03, .14, below) + ${f(creases.stack)} * stack * (foot + (front ? .35 : .8) * knee));
    // Worn pale down the front of the thighs, over the seat and at the knees, and along the tops of the creases.
    float face_ = smoothstep(.35, .98, abs(l.z)), thigh = front ? smoothstep(uCrotch + .13 + .05 * mist(vec2(s * 20., 6.)), uCrotch - .15, r.y) * smoothstep(uCrotch * .12, uCrotch * .80, r.y) : .75 * exp(-pow((r.y - uCrotch - .045) / .070, 2.)) + .35 * smoothstep(uCrotch, uCrotch * .7, r.y) * smoothstep(.1, uCrotch * .5, r.y);
    gWear += body * (${f(worn.rubbed)} * face_ * thigh * (.72 + .56 * mist(vec2(s * 30. + which, r.y * 9.))) + ${f(worn.creases)} * (pull * exp(-away / .10) * ${f(worn.pull)} + (stack - .5) * (foot + .6 * knee)));
    return h;
  }`;
}

/** Denim and what is sewn on it, in colours that light is counted in (0 to 1). */
export const denim = ({ thread = [0.50, 0.235, 0.055], metal = [0.62, 0.40, 0.23], leather = [0.30, 0.135, 0.045] } = {}) => { const v = (c) => `vec3(${c.map(f)})`; return `
        // Only the long threads are dyed, and only on the outside, so the cross threads show white and rubbing brings the white out.
        vec3 white = mix(vec3(.80, .82, .82), diffuseColor.rgb, .25); float n = (yarn.g - .5) * (1. - gMetal); base *= 1. + .62 * n; base = mix(base, white, clamp(.15 * yarn.b * near + .05 * (1. - near) + .10 * max(n, 0.) + max(gWear, 0.) * (.34 + .10 * yarn.r + .55 * n), 0., .75)); base *= (1. + .5 * min(gWear, 0.)) * (1. - .55 * gDip);
        base = mix(base, ${v(leather)} * (.85 + .3 * mist(vRest.xy * 900.)), gHide); base = mix(base, ${v(thread)}, .92 * clamp(gStitch, 0., 1.)); base = mix(base, ${v(metal)}, gMetal);`; };
