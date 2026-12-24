-- NULL means whole days.
ALTER TABLE leave_requests ADD COLUMN day_part TEXT CHECK (day_part IN ('morning', 'afternoon'));
