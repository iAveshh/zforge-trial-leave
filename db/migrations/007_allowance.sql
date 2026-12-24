-- Days of leave a person may take in a year. The type check is needed because SQLite would
-- otherwise keep a fraction or non-numeric text in an INTEGER column.
ALTER TABLE people ADD COLUMN allowance_days INTEGER NOT NULL DEFAULT 25
  CHECK (typeof(allowance_days) = 'integer' AND allowance_days >= 0);
