ALTER TABLE tasks
ADD COLUMN completed_at INTEGER;

UPDATE tasks
SET completed_at = updated_at
WHERE completed = 1;
