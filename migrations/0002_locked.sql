-- What a short link opens (web/src/globe/short.ts), locked in the sender's browser. The key is only in the link and
-- `id` is made from it, so nothing here says whose it is or what is in it. The day is there for a time limit, should one come.
CREATE TABLE locked (
  id TEXT NOT NULL PRIMARY KEY,
  data BLOB NOT NULL,
  day TEXT NOT NULL
) WITHOUT ROWID;
