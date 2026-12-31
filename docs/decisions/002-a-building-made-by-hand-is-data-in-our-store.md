# ADR-002: A building made by hand is data in our store, and a link names it

- **Status:** Accepted (2026-12-31)
- **Related:** [ADR-001](001-a-short-link-opens-a-locked-text.md), whose database this shares; estate
  [ADR-004](https://github.com/khelias/khe-architecture/blob/main/decisions/004-app-backend-and-identity.md) point 7

## Context

A house in the globe is worked out from the state's shape: one colour of wall,
windows by a rule, one building. A factory with a red office, a silver hall and
a boiler house beside it comes out as a long barrack. The one who asked for it
wants a link to send on, others may want one of theirs, and one day such houses
may be sold. Links open the same house for ever.

## Decision

1. **A building made by hand is a list of numbers:** blocks, boxes, windows, the
   angle it stands at and the size of its glass
   (`web/src/globe/handmade/blueprint.ts`). The globe draws it with its own snow,
   night and lit windows, so it changes with them. It may have the building's
   number, by which the page tells what the state's register says of the real one.
   What is not a building, a poker chip so far, says so in `what`, and the page
   has words of its own for it.
2. **It is kept in our database,** table `houses`, under a name. A new one needs
   no change of code and no release. Only `scripts/house.mjs` writes, with the
   operator's login; the Worker reads.
3. **A link names it in field 16,** beside the place of the real building. When
   there is none of that name the page shows the ordinary house of that place and
   keeps the name in the link, until somebody puts that house right: then it is
   theirs, and the name goes. A store that does not answer is a wait and a new
   try, never another house.
4. **A name is never given to another building.** The same one may be put right
   (`--replace`). When somebody asks for theirs to be deleted (`--delete`), the
   emptied row keeps the name taken and its links open the ordinary house.
5. **Its form has a number,** `v`. A page shows only a form that it knows, so a
   new form is read by one live version before anything is kept in it.
6. **The database is not the only copy.** The file it came from has the name in it
   and is committed first, so that a lost one can be put back under its links. A
   building that anybody can see from the street, and that says nothing of who
   asked for it, may be in `houses/` under a plain name. One made for somebody is in
   a private repo, never in this one, under a name that nobody can guess, since
   whoever has the name can see it.

## Alternatives considered

- **Code in the page, one file a building:** each new one would be a release, and
  what somebody ordered would be in a public repo.
- **All of it in the link, or in a short link's locked text:** some thousand
  characters where the short link is not ready, nobody could put it right, and
  each one that is sent on would be another copy.
- **A bucket of files (R2):** as good, but one more store to restore; the database
  has a restore check already.
- **A model file (glTF) from Blender or 3D Builds:** its snow, lit windows and
  night colours would be made a second time in the model.

## Consequences

- These links need our store, as short ones do. `scripts/d1-restore-check.sh`
  counts the houses too, and `scripts/links.mjs` looks that a link's building came.
- A page older than the first one that keeps field 16 drops the name from the
  address bar, and what is sent on from there is the ordinary house: a rollback
  does not go further back than that.
- Making one is still an hour or more of our work. The store makes them cheap to
  keep, not to make: what many want belongs to the ordinary house.
