// What goes with a globe in words: the house's address as its maker chose it, who sends it and what they say. It is the tail
// of a link, after the packed house and a dash (link.ts). It is anybody's text, so it is cleaned on its way in and out, and
// the page only ever writes it as text.
import { fromDigits, toDigits } from './digits.ts';

export interface Words {
  /** as the maker saw it: looked up again by its building it may come out as another one of the same house */
  address?: string;
  /** what its maker has put on the plate in place of the address */
  sign?: string;
  from?: string;
  words?: string;
}
/** All that a tail carries: with the words, what there was no room for in the packed house. */
export interface Tail extends Words {
  /** the frames' colour, a place in the list of styles.ts */
  frame?: string;
  /** `1` when the trees are the real ones */
  trees?: string;
  /** who and what is in the yard, as company.ts spells it */
  yard?: string;
  /** the doors beside the front door, and the windows of another kind than the rest, as link.ts spells them */
  doors?: string;
  panes?: string;
  /** the compass bearing of the side that is in front, whole degrees */
  front?: string;
  /** how many homes a row house has and where they stand, and the windows that are lit where not all are, as link.ts spells them */
  homes?: string;
  lit?: string;
  /** the building made by hand that stands in the place of this one, by its name */
  hand?: string;
}

/** What a field is called in a link. A number is never used again for something else; one that is not here is skipped. */
const FIELDS = { address: 1, from: 2, words: 3, frame: 4, trees: 5, yard: 6, doors: 10, panes: 11, front: 12, homes: 13, lit: 14, sign: 15, hand: 16 } as const;
type Field = keyof typeof FIELDS;
/** Characters that each may have. */
export const LONGEST: Record<Field, number> = { address: 80, from: 30, words: 80, frame: 2, trees: 1, yard: 8, doors: 24, panes: 180, front: 3, homes: 2, lit: 64, sign: 80, hand: 12 };
const NAMES = Object.keys(FIELDS) as Field[];

/** An emoji may be joined to the next one by a sign that is not seen; every other such sign goes, and what turns the writing around. */
const UNSEEN = /(\p{Extended_Pictographic}[\ufe0f\p{Emoji_Modifier}]?\u200d?)|[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Cs}\p{Co}\u2800]/gu;

/** One line of what can be seen, without letters piled high with marks; empty when nothing of it can. */
export function clean(text: string, longest: number): string {
  const line = text.normalize('NFC').replace(/[\s\p{Zl}\p{Zp}]+/gu, ' ').replace(UNSEEN, '$1').replace(/(\p{M}{2})\p{M}+/gu, '$1').trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(line) ? [...line].slice(0, longest).join('').trim() : '';
}

/** Two bytes that tell whether these are the bytes that were sent, with this house before them. */
function sumOf(house: string, bytes: readonly number[]): [number, number] {
  let crc = 0xffff;
  for (const byte of [...new TextEncoder().encode(house), ...bytes]) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : crc << 1;
  }
  return [crc >> 8, crc & 255];
}

/** Numbered fields as letters and digits, for the house that is packed before them. */
export function pack(house: string, fields: readonly (readonly [number, string])[]): string {
  const bytes = fields.flatMap(([field, text]) => {
    const data = new TextEncoder().encode(text);
    return [field, data.length >> 8, data.length & 255, ...data];
  });
  // a one before them keeps the noughts that they may begin with
  const n = [1, ...bytes, ...sumOf(house, bytes)].reduce((sum, byte) => sum * 256n + BigInt(byte), 0n);
  return toDigits(n);
}

/** The words for a link; empty when there are none. */
export function toTail(house: string, words: Tail): string {
  const fields = NAMES.map((name) => [FIELDS[name], clean(words[name] ?? '', LONGEST[name])] as const).filter(([, text]) => text);
  return fields.length > 0 ? pack(house, fields) : '';
}

/** No words when they are not whole: the house before them stands without. */
export function fromTail(house: string, tail: string): Tail {
  if (!/^[0-9A-Za-z]{1,2000}$/.test(tail)) return {};
  let n = fromDigits(tail);
  const all: number[] = [];
  for (; n > 0n; n /= 256n) all.unshift(Number(n % 256n));
  const bytes = all.slice(1, -2);
  const sum = sumOf(house, bytes);
  if (all[0] !== 1 || all.length < 4 || all[all.length - 2] !== sum[0] || all[all.length - 1] !== sum[1]) return {};
  const words: Tail = {};
  for (let i = 0; i + 3 <= bytes.length;) {
    const [field = 0, high = 0, low = 0] = bytes.slice(i, i + 3);
    const end = i + 3 + high * 256 + low;
    const name = NAMES.find((k) => FIELDS[k] === field);
    if (name && end <= bytes.length) {
      const text = clean(new TextDecoder().decode(new Uint8Array(bytes.slice(i + 3, end))), LONGEST[name]);
      if (text) words[name] = text;
    }
    i = end;
  }
  return words;
}
