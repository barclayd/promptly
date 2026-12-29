-- Read-only, complete UTC days. The publication cohorts end one week
-- before the signup windows so every eligible user gets the full 168 hours.
WITH tools(tool) AS (
  VALUES ('/tools/prompt-cost-calculator'), ('/tools/model-cost-comparison'),
         ('/tools/prompt-diff'), ('/tools/prompt-variable-validator'),
         ('/tools/prompt-to-typescript'), ('/tools/json-schema-builder'),
         ('/tools/mcp-config-generator'), ('/tools/prompt-version-history')
), clock AS (
  SELECT unixepoch('now', 'start of day') * 1000 AS today, 86400000 AS day,
         unixepoch('2026-12-29') * 1000 AS launch
), windows(days, period, lag) AS (
  VALUES (7, 'latest', 0), (7, 'previous', 7),
         (28, 'latest', 0), (28, 'previous', 28)
), periods AS (
  SELECT days, period, launch, today - (lag + days) * day AS start_ms,
         today - lag * day AS end_ms, 7 * day AS week
  FROM windows CROSS JOIN clock
), signups AS (
  -- One immutable signup-tool row per new user, independent of workspace.
  SELECT s.user_id, s.value AS tool, s.created_at AS started
  FROM user_state s JOIN user u ON u.id = s.user_id CROSS JOIN clock
  WHERE s.key = 'signup-tool'
    AND s.created_at >= today - 63 * day AND s.created_at < today
    AND lower(u.email) NOT IN ('test@promptlycms.com', 'enquiries@danbarclay.dev')
    AND lower(u.email) NOT LIKE '%@example.com'
    AND lower(u.email) NOT LIKE 'test+%@promptlycms.com'
), outcomes AS (
  SELECT s.user_id, s.tool, s.started, min(v.published_at) AS first_publish
  FROM signups s LEFT JOIN prompt_version v
    ON v.published_by = s.user_id
   AND v.published_at >= s.started AND v.published_at < s.started + 604800000
  GROUP BY s.user_id, s.tool, s.started
), counts AS (
  SELECT p.*, t.tool,
         count(o.user_id) FILTER (WHERE o.started >= start_ms) AS signups,
         count(o.user_id) FILTER (WHERE o.started < end_ms - week) AS eligible,
         count(o.first_publish) FILTER (WHERE o.started < end_ms - week) AS publishers
  FROM periods p CROSS JOIN tools t
  LEFT JOIN outcomes o ON o.tool = t.tool
    AND o.started >= start_ms - week AND o.started < end_ms
  GROUP BY p.days, p.period, t.tool
)
SELECT days, period, tool,
       date(start_ms / 1000, 'unixepoch') AS signup_from,
       date((end_ms - 1) / 1000, 'unixepoch') AS signup_through,
       CASE WHEN end_ms <= launch THEN 'unavailable'
            WHEN start_ms <= launch THEN 'partial' ELSE 'full' END AS signup_coverage,
       CASE WHEN end_ms > launch THEN signups END AS signups,
       date((start_ms - week) / 1000, 'unixepoch') AS cohort_from,
       date((end_ms - week - 1) / 1000, 'unixepoch') AS cohort_through,
       CASE WHEN end_ms - week <= launch THEN 'unavailable'
            WHEN start_ms - week <= launch THEN 'partial' ELSE 'full' END AS cohort_coverage,
       CASE WHEN end_ms - week > launch THEN eligible END AS eligible_signups,
       CASE WHEN end_ms - week > launch THEN publishers END AS first_publishers,
       round(100.0 * publishers / nullif(eligible, 0), 1) AS activation_percent
FROM counts
ORDER BY days, period, first_publishers DESC, signups DESC, tool;
