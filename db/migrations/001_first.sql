CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('employee', 'manager'))
);

CREATE TABLE leave_requests (
  id INTEGER PRIMARY KEY,
  person_id INTEGER NOT NULL REFERENCES people (id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Made-up people.
INSERT INTO people (id, name, role) VALUES
  (1, 'Asha Verma', 'employee'),
  (2, 'Ben Okafor', 'employee'),
  (3, 'Carla Mendes', 'employee'),
  (4, 'Dmitri Sokolov', 'employee'),
  (5, 'Elin Haugen', 'employee'),
  (6, 'Farid Haddad', 'manager');
