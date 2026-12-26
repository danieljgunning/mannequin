// Background thread that draws the tattoo designs, so that the page never waits for the pen. The large ones, for the skin, are kept for next
// time: only how much ink there is at each dot, pressed small.
import { sigil } from './sigils.js';
import { digest, keep, recall, written } from './kept.js';

const now = 'CompressionStream' in self ? written('sigils.js', 'ink.js') : Promise.resolve(null), through = (data, way) => new Response(new Blob([data]).stream().pipeThrough(new way('deflate-raw'))).arrayBuffer();
async function draw(id, size) {
  const said = size > 512 && (await now), key = said && digest(said, id, `${size}`), was = key && (await recall(key));
  if (was) { const ink = new Uint8Array(await through(was, DecompressionStream)), image = new ImageData(size, size); for (let i = 0; i < ink.length; i++) image.data[i * 4 + 3] = ink[i]; return image; }
  const image = sigil(id, size); if (!key) return image;
  const ink = new Uint8Array(size * size); for (let i = 0; i < ink.length; i++) ink[i] = image.data[i * 4 + 3]; through(ink, CompressionStream).then((it) => keep(key, it)); return image;
}
onmessage = async ({ data: { id, size } }) => { const image = await draw(id, size).catch(() => sigil(id, size)); postMessage({ id, size, image }, [image.data.buffer]); };
