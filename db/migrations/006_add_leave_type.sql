ALTER TABLE leave_requests
  ADD COLUMN type TEXT NOT NULL DEFAULT 'holiday' CHECK (type IN ('holiday', 'sick', 'other'));
