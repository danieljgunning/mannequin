// Background thread that draws the pictures cloth is made with: the weaves, the wear on his skinny jeans, and the airbrushing on his painted hoodie.
import { weave } from './weave.js';
import { wash } from './wash.js';
import { digest, keep, recall, written } from './kept.js';

/** The airbrushing takes a few seconds, and the bleached drawing about one, so they are kept, and only read in when they are wanted. */
const PAINTED = { spray: ['spray.js', 'panels.js'], bleach: ['bleach.js', 'tank.js'], crest: ['crest.js', 'shirt-ways.js'] };
async function painted(kind) {
  const now = await written(...PAINTED[kind]), key = now && digest(now, kind), was = key && (await recall(key)); if (was) return was;
  const made = (await import(`./${PAINTED[kind][0]}`))[kind](); if (key) await keep(key, made); return made;
}
onmessage = async ({ data: kind }) => { const image = PAINTED[kind] ? await painted(kind) : kind === 'wash' ? wash() : weave(kind); postMessage({ kind, image }, [image.data.buffer]); };
