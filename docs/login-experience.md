# Password login performance

The browser sends one best-effort operational diagnostic when a visible password form targets the default dashboard. The timer starts on submit. The event contains an outcome and three durations in milliseconds, rounded to 10 ms and capped at 60 seconds.

- `elapsedMs` runs through the outcome. For `ready`, two animation frames after the dashboard commits approximate its first paint. This does not measure a click, responsiveness or completed background requests.
- `actionMs` runs from submit through handling the login response or failure. A value of −1 means this stage had not finished.
- `dashboardMs` is the Resource Timing duration of the dashboard data request on successful visits. A value of −1 means it was unavailable. This duration overlaps the total.
- `rejected` covers validation and credentials. `unavailable` covers transport, service and rate-limit errors. `interrupted` includes backgrounded tabs, superseded attempts and a different page opening in place of the dashboard, such as an invitation or email verification. `timeout` means the dashboard had not reported ready after 30 seconds. It does not abort sign-in.

The client keeps timings in memory for one attempt, skips Do Not Track and Global Privacy Control, and omits credentials and referrers. The payload contains no URL, identifiers or form values. The existing Cloudflare request logs can still contain platform request metadata. Optional acquisition analytics are separate.

## Compare deployments

Run in Cloudflare SQL against a bounded time window. Group by the version that **received** the event. During a rollout that can differ from the login build. Compare `ready` distributions separately from failures. Check the sample count before interpreting tails.

```sql
SELECT attributes['$workers.scriptVersion.id'] AS ver,
       attributes['outcome'] AS result,
       attributes['elapsedMs'] AS elapsedMs,
       attributes['actionMs'] AS actionMs,
       attributes['dashboardMs'] AS dashboardMs,
       sampleInterval
FROM logs.workersLogs
WHERE scriptName='promptly' AND logType='cf-worker'
  AND attributes['event']='login-experience'
ORDER BY timestamp
LIMIT 5000 FORMAT JSON
```

Save the JSON output as `logins.json`. For unsampled results, compute the observed outcome counts and nearest-rank p50 and p95 locally. Shorten the time window if the query hits the limit.

```python
import json
from collections import defaultdict
from math import ceil

rows = json.load(open('logins.json'))['data']
assert len(rows) < 5000 and all(int(row['sampleInterval']) == 1 for row in rows)
groups = defaultdict(list)
for row in rows:
    groups[row['ver'], row['result']].append(int(row['elapsedMs']))
for key, values in groups.items():
    values.sort()
    print(key, len(values), *(values[ceil(p * len(values)) - 1] for p in (0.50, 0.95)))
```

Counts are untrusted observations of attempts. JavaScript failures, closed tabs, dropped connections and blocked diagnostics can leave no event. Full document navigations, social sign-ins and custom destinations are outside this measurement. Do not use these rows as the denominator for a service availability guarantee.
