// Background thread that draws the pictures cloth is made with: the weaves, the wear on his skinny jeans, and the airbrushing on his painted hoodie.
import { weave } from './weave.js';
import { wash } from './wash.js';
import { digest, keep, recall, written } from './kept.js';

/** The airbrushing takes a few seconds, so it is kept, and only read in when it is wanted. */
async function painted() {
  const now = await written('spray.js', 'panels.js'), key = now && digest(now, 'spray'), was = key && (await recall(key)); if (was) return was;
  const made = (await import('./spray.js')).spray(); if (key) await keep(key, made); return made;
}
onmessage = async ({ data: kind }) => { const image = kind === 'spray' ? await painted() : kind === 'wash' ? wash() : weave(kind); postMessage({ kind, image }, [image.data.buffer]); };
