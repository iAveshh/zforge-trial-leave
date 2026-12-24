-- Every person belongs to one team. The default is needed to add a NOT NULL column.
ALTER TABLE people ADD COLUMN team TEXT NOT NULL DEFAULT 'Maple' CHECK (team <> '');

UPDATE people SET team = 'Cedar' WHERE id IN (4, 5, 6);
