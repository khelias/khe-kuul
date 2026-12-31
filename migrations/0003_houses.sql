-- The buildings that were made by hand (docs/decisions/002), each as the JSON that web/src/globe/handmade/blueprint.ts describes.
-- `name` is what a link has for it. Only scripts/house.mjs writes here, and a row stays, emptied
-- when somebody asks for it to be deleted: people have the links.
CREATE TABLE houses (
  name TEXT NOT NULL PRIMARY KEY,
  data TEXT NOT NULL,
  day TEXT NOT NULL
) WITHOUT ROWID;
