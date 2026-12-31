# ADR-003: A page for each language, and a link keeps the one it was made in

- **Status:** Accepted (2026-12-31)
- **Related:** khe-sites [ADR-001](https://github.com/khelias/khe-sites/blob/main/docs/decisions/001-khe-ee-pages-are-one-static-page-per-language.md), whose addresses this takes over; [ADR-001](001-a-short-link-opens-a-locked-text.md)

## Context

The globe was in Estonian only. It is sent to people, and some of them live
abroad: whoever gets one has to understand that it wants to be shaken. Links
already sent are at the root and open for ever.

## Decision

1. **One static page per language:** Estonian at `/`, English at `/en/`, each
   with its own title, description, chat picture and canonical address. Both
   addresses are for ever, since people have links at them.
2. **A link opens in the language of the page it was made on.** The address
   says it, so the chat's preview is in that language too, which no server
   could work out from the part after the `#`.
3. **Nobody is moved.** The page does not go by the browser's language, and
   the switch in the header stores no choice, unlike khe.ee's (its point 3): a
   sent link always opens what its sender saw. The switch keeps the globe and
   whose it is. Only `?lang`, which the menu of KHE's other pages adds, opens
   the page of that language; no link that is sent has it.
4. **The sender's words stay as written,** and so do addresses.

## Alternatives considered

- **One page that translates itself** by the browser's language or a mark in
  the link: the chat's preview would stay Estonian, and the page would change
  its words after the first paint.
- **The language in the part after the `#`:** the form of the links would
  change for something that the address can say.

## Consequences

- A version of the site without `/en/` must never be live again.
- A new string is written in both files, or the types do not pass.
