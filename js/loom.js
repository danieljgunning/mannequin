// Background thread that draws the pictures cloth is made with: the weaves, and the wear on his skinny jeans.
import { weave } from './weave.js';
import { wash } from './wash.js';

onmessage = ({ data: kind }) => { const image = kind === 'wash' ? wash() : weave(kind); postMessage({ kind, image }, [image.data.buffer]); };
