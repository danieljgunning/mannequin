// How the picture painted by spray.js is laid out, and where that lies on his airbrushed hoodie. In the numbers of the owner's photo.

/** `panel` is a part's place in the picture, `from` and `size` what of the photo it covers. The sleeves go all the way round. */
export const SIZE = 2048, PANELS = {
  back: { panel: [0, 0, 1024, 1024], from: [240, 290], size: [700, 850] },
  front: { panel: [1024, 0, 1024, 1024], from: [240, 290], size: [700, 850] },
  left: { panel: [0, 1024, 704, 1024], from: [-54, 480], size: [377, 635] }, // from the seam inside the arm, round the front, over the outside and round the back
  right: { panel: [704, 1024, 704, 1024], from: [857, 480], size: [377, 635] }, // and the other way about
  hood: { panel: [1408, 1024, 640, 1024], from: [0, 0], size: [500, 800] },
};
/** In the photo: the middle of the back, the armholes on either side of it, and where the neck and the hem are. */
export const MIDDLE = 590, ARMHOLE = 295, NECK = 295, TALL = 835;
/** Where the parts of the design go on the front, which the photo doesn't show: the heart from a sleeve in the middle, and the two sides of the
 *  back changed over. `of` in the photo goes to `to`, `k` times the size. */
export const FRONT = { left: { of: [800, 560], to: [368, 585], k: 0.92, flip: true }, right: { of: [395, 560], to: [802, 580], k: 0.92, flip: true }, heart: { of: [977, 850], to: [586, 585], k: 1.18 }, mid: { of: [625, 700], to: [590, 860], k: 0.86 } };
export const moved = ([x, y], T) => [(x - T.of[0]) * T.k * (T.flip ? -1 : 1) + T.to[0], (y - T.of[1]) * T.k + T.to[1]];
