// What more than one file needs to know of her tank top: its colourways, and where the drawing on it (bleach.js) lies.

/** The colourways: the cloth, then what the bleach has left of its dye, where it lies thinly and where it lies thickly. The first is the owner's photo. */
const way = (color, pale, deep) => ({ color, pale, deep, dye: [color, color, deep] });
export const TANKS = { Plum: way('#63304a', '#ee9dbd', '#de3f7c'), Ember: way('#1d1b1e', '#f0b48a', '#d8602c'), Lagoon: way('#17444a', '#b9ecd2', '#3fb794') };
/** What of the photo the picture covers: its corner, and how wide and high. In the photo, the middle of the front is at `MIDDLE`, the neckline at `TOP`, and the side `HALF` further out. */
export const FROM = [193, 332], SIDE = 396, MIDDLE = 342, TOP = 328, HALF = 245;
