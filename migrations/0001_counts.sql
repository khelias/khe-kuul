-- How many times each step was taken on kuul.khe.ee, by the Estonian day. Nothing about who took it or which house it was.
CREATE TABLE counts (
  day TEXT NOT NULL,
  step TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, step)
) WITHOUT ROWID;
