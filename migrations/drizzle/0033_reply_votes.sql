-- Fixed set of choices. Only totals are retained.
CREATE TABLE IF NOT EXISTS reply_votes (
  scenario INTEGER NOT NULL,
  choice TEXT NOT NULL CHECK(choice IN ('A', 'B', 'C')),
  votes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (scenario, choice)
);
