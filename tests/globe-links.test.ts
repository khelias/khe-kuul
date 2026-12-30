import { describe, expect, it } from 'vitest';
import { paints } from '../web/content/copy/lumekuul.ts';
import { fromLink } from '../web/src/globe/link.ts';
import links from './globe-links.json' with { type: 'json' };

// Links that each version since 2026-12-30 wrote for public buildings, made by that version's own code. People have links
// like these in their chats: when one fails, the code is put right, never the list.
describe('a link from an earlier version', () => {
  it.each(links)('opens the same house: $version $name', ({ link, opens }) => {
    expect(fromLink(link, paints)).toMatchObject(opens);
  });
});
