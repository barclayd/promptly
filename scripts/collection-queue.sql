-- Read-only queue for an authorised moderator. Keep untrusted text out of logs.
SELECT id, created_at, json_array_length(examples) AS example_count
FROM prompt_collection
WHERE status = 'pending'
ORDER BY created_at
LIMIT 50;
