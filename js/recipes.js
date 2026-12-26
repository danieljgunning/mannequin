// The recipes for clothes: everything about a garment that is a matter of numbers, in one place. Changing one here is all it takes, for the
// rail (clothes.js), the cutting (cloth/cut.js) and the sewing (sewing.js) all read from it. A new pair of trousers needs an entry and nothing else.
// Try changes out first without touching this file: `python tools/workshop.py check denims --with '{"sew":{"yoke":null}}'`.
//
//   item     what the rail and the page need to know: see CATALOG in clothes.js
//   spacing  metres between the points of the cloth
//   cut      the shape. Pairs of numbers are at the two ends of Looseness, or of the last of Length for `deep` and `tall`
//     high     how low it sits, from the waist (0) to the crotch (1)      drop  how far it hangs down between the legs
//     at       from the middle of a leg to the cloth, at the crotch, the knee and the floor      bow   rounded out below the knee
//     seat, ease, near   room over the seat, down the leg, and everywhere      flute  soft folds down the leg
//     deep, tall, every  the rings that spare length stacks in: how deep, how high they reach, how far apart
//   sew      where it differs from five-pocket jeans (FIVE in sewing.js)
//   tone     colours of the thread, the metal and the leather
// Without `sew`, how it is made is in MAKE in tailoring.js: the skinny jeans and the shredded ones have more to them than numbers.
const trousers = { cloth: true, layer: 0, feet: true, fabric: 'denim', thick: 0.0020, ease: 6 };

/** The colourways of her denim shorts: the dye, the wrong side of the cloth that the turn-ups show, the thick thread, the thread of the fleur, and the crystals. */
const SHORT = {
  'Indigo': { color: '#22394a', inside: '#989ea1', thread: '#d9c6a8', lace: '#c3c2bd', gem: '#eef2f8' },
  'Washed black': { color: '#1d1e21', inside: '#7d7f83', thread: '#b9b9b6', lace: '#d2d3d4', gem: '#cfd6e2' },
  'Rose': { color: '#cf7f9c', inside: '#efd3dc', thread: '#fbf1ea', lace: '#fff6f2', gem: '#ffd3e2' },
};

export const RECIPES = {
  jeans: {
    item: { ...trousers, name: 'Baggy jeans', his: true, alone: true, color: '#34475f', length: 0.90, fit: 0.65 }, // worn instead of the shorts
    spacing: 0.0190, cut: { high: 0.24, at: [[0.090, 0.136], [0.076, 0.134], [0.070, 0.126]], drop: [0.004, 0.040], seat: [0.005, 0.024] },
    sew: {},
  },
  denims: { // hers
    item: { ...trousers, name: 'Baggy jeans', his: false, legs: true, color: '#6d89a8', length: 0.80, fit: 0.55 },
    spacing: 0.0185, cut: { high: 0.22, at: [[0.086, 0.128], [0.078, 0.134], [0.076, 0.134]], drop: [0.003, 0.028], seat: [0.004, 0.018] },
    sew: { creases: { pull: 0.0016 }, worn: { pull: 0.35 } }, // they hang closer at the top, so there is less pulling between the legs, which on paler denim shows as a star
  },
  shreds: { // hers, under all the torn bands of shreds.js: far wider, rounded out below the knee and drawn in again at the hem
    item: { ...trousers, name: 'Shredded jeans', his: false, legs: true, torn: true, color: '#1b1b1d', length: 0.86, fit: 0.60 },
    spacing: 0.0190, cut: { high: 0.16, at: [[0.092, 0.140], [0.098, 0.146], [0.088, 0.128]], drop: [0.004, 0.030], seat: [0.004, 0.016], bow: [0.016, 0.034] },
  },
  cutoffs: { // her denim shorts. `short` has them cut by `cutoffs()` in cut.js: `side` is how much higher they end at the sides than between the legs, at both ends of Length. How they are sewn, and the turn-ups, studs and crystals, are in cutoffs.js
    item: { name: 'Denim shorts', his: false, legs: true, studded: true, cloth: true, layer: 0, color: SHORT.Indigo.color, ways: SHORT, length: 0.25, fit: 0.15, fabric: 'denim', thick: 0.0019, ease: 5 },
    spacing: 0.0110, cut: { short: true, high: 0.38, low: [0.026, 0.042], side: [0.077, 0.036], ease: [0.0015, 0.0085] },
  },
  skinny: { // close all the way to the knee, then straight. The spare length stacks in many small rings, as there is no room for big ones
    item: { ...trousers, name: 'Skinny jeans', his: true, alone: true, color: '#33465b', length: 1.00, fit: 0.20, thick: 0.0018, ease: 8 }, // the colour is the dye under all the wear in wash.js
    spacing: 0.0155, cut: { high: 0.27, at: [[0.076, 0.094], [0.055, 0.076], [0.053, 0.076]], drop: [0, 0.008], seat: [0, 0.008], ease: [0.0005, 0.007], flute: [0, 0.001], deep: [0.004, 0.0150], tall: [0.12, 0.42], near: 0.0055, every: 0.062 },
  },
};
