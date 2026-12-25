-- Read-only. Only a complete seven-day observation window counts.
-- Limit the report to attributed workspaces. Return aggregate counts only.
WITH signup AS (
  SELECT json_extract(s.value, '$.workspace') AS workspace,
         json_extract(s.value, '$.source') AS channel,
         json_extract(s.value, '$.path') AS landing,
         s.created_at AS started
  FROM user_state s
  JOIN user u ON u.id = s.user_id
  WHERE s.key = 'signup-source'
    AND s.created_at <= (unixepoch() - 604800) * 1000
    AND lower(u.email) NOT IN ('test@promptlycms.com', 'enquiries@danbarclay.dev')
    AND lower(u.email) NOT LIKE '%@example.com'
    AND lower(u.email) NOT LIKE 'test+%@promptlycms.com'
), cohorts AS (
  SELECT workspace, channel, landing, started,
         row_number() OVER (PARTITION BY workspace ORDER BY started) AS ordinal
  FROM signup
), activation AS (
  SELECT strftime('%Y-%m', c.started / 1000, 'unixepoch') AS month,
         c.channel, c.landing,
         EXISTS (
           SELECT 1 FROM prompt p
           JOIN prompt_version v ON v.prompt_id = p.id
           WHERE p.organization_id = c.workspace
             AND v.published_at >= c.started
             AND v.published_at < c.started + 604800000
         ) AS published
  FROM cohorts c
  WHERE c.ordinal = 1
)
SELECT month, channel, landing, count(*) AS workspaces,
       sum(published) AS published_in_week_one,
       round(100.0 * avg(published), 1) AS activation_percent
FROM activation
GROUP BY month, channel, landing
ORDER BY month DESC, workspaces DESC, channel, landing;
