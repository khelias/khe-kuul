// A sender's words on the picture of their globe: over the glass on a tall picture, below a phone's clock, and to its left on a wide one.

/** What the page says over a sent globe; either may be empty. */
export interface Letter { words: string; from: string }
/** Where the globe is in a picture: its middle and its width. */
export interface Glass { x: number; y: number; side: number }

/** The globe's place in a picture of w by h pixels, which leaves the words their room. */
export function placeGlass(w: number, h: number, letter: Letter | null): Glass {
  const said = !!letter && (letter.words !== '' || letter.from !== '');
  if (h <= w) return { x: w * (said ? 0.6 : 0.5), y: h * 0.53, side: h * 0.86 };
  // an upright tablet is too wide for both a whole globe and words over it
  return said && h < w * 1.6 ? { x: w / 2, y: h * 0.64, side: w * 0.8 } : { x: w / 2, y: h * 0.62, side: w * 0.97 };
}

type Measure = (s: string) => number;

/** The text in lines that fit `width`; a word longer than that is broken, never inside a letter or an emoji. */
export function linesOf(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
      continue;
    }
    let part = '';
    for (const { segment } of measure(word) <= width ? [{ segment: word }] : new Intl.Segmenter('et').segment(word)) {
      if (part && measure(part + segment) > width) {
        lines.push(part);
        part = '';
      }
      part += segment;
    }
    lines.push(part);
  }
  return lines;
}

/** The same number of lines, as even as they come: no word is left alone at the end. */
export function evenLines(text: string, width: number, measure: Measure): string[] {
  let best = linesOf(text, width, measure);
  const longest = Math.max(0, ...text.split(/\s+/).map(measure));
  for (let narrow = width * 0.95; narrow > Math.max(longest, width * 0.4); narrow -= width * 0.05) {
    const lines = linesOf(text, narrow, measure);
    if (lines.length > best.length) break;
    best = lines;
  }
  return best;
}

/** Where a phone's clock ends, as a share of the picture's height. */
const CLOCK = 0.17;

/** Writes it on a picture of w by h pixels beside its glass, smaller where there is little room. */
export function writeLetter(ctx: CanvasRenderingContext2D, w: number, h: number, glass: Glass, { words, from }: Letter): void {
  const tall = h > w;
  const long = words.length > 40;
  const width = tall ? w * 0.84 : glass.x - glass.side / 2 - w * 0.06;
  const foot = glass.y - glass.side / 2 - h * 0.025;
  const room = tall ? foot - h * CLOCK : h * 0.7;
  const measure = (s: string) => ctx.measureText(s).width;
  let size = w * (tall ? (long ? 0.05 : 0.062) : long ? 0.02 : 0.026);
  let lines: string[] = [];
  let high = 0;
  for (let tries = 0; tries < 12; tries++, size *= 0.93) {
    ctx.font = `400 ${String(size)}px 'Libre Caslon Text', Georgia, serif`;
    lines = evenLines(words, width, measure);
    high = lines.length * size * 1.3 + (from ? size * 1.35 : 0);
    if (high <= room) break;
  }
  const x = tall ? w / 2 : w * 0.04;
  let y = tall ? foot - high : (h - high) / 2;
  Object.assign(ctx, { textAlign: tall ? 'center' : 'left', textBaseline: 'top', fillStyle: '#f5efe2', shadowColor: 'rgb(13 12 24 / 0.7)', shadowBlur: size * 0.4 });
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += size * 1.3;
  }
  if (!from) return;
  Object.assign(ctx, { font: `500 ${String(size * 0.72)}px 'Instrument Sans Variable', system-ui, sans-serif`, fillStyle: '#e3b358' });
  ctx.fillText(from, x, y + size * 0.35, width);
}
