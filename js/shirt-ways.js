// What more than one file needs to know of his long shirt: its colourways, and where the design on it (crest.js) lies.

/** The colourways: the cloth, the two other colours the dye has run to, then the grey print, the pale one, the flock and the thread. The first is the owner's photo. */
const way = (color, cool, warm, ink, pale, flock, thread) => ({ color, cool, warm, ink, pale, flock, thread, dye: [warm, color, cool] });
export const SHIRTS = {
  Storm: way('#807876', '#75777f', '#7a6f69', '#3b3638', '#c3cbc6', '#0c0b0d', '#d9c784'),
  Moss: way('#6e6d5b', '#626a61', '#716a57', '#2f3127', '#cfcbb0', '#10110d', '#cf9a5c'),
  Oxblood: way('#693c3f', '#5a3a42', '#6e413d', '#2a1519', '#cdb3a6', '#0d0809', '#d6b56a'),
};
/** The part of the photo that is in the picture: its corner, and how wide and high. In the photo, the front edge runs from `FRONT` (at the collar's button) down and a little to the left, by `LEAN`. */
export const AT = [145, 155], OVER = [430, 510], FRONT = [373, 203], LEAN = 0.085;
