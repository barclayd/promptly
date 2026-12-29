CREATE TABLE prompt_review (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  secret_hash TEXT NOT NULL,
  question TEXT NOT NULL,
  reply_a TEXT NOT NULL,
  reply_b TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX review_owner ON prompt_review(organization_id, created_at DESC);
CREATE INDEX review_expiry ON prompt_review(expires_at);

CREATE TABLE prompt_vote (
  review_id TEXT NOT NULL REFERENCES prompt_review(id) ON DELETE CASCADE,
  receipt TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('A','B')),
  feedback TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (review_id, receipt)
);

CREATE TABLE prompt_collection (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  examples TEXT NOT NULL CHECK (json_valid(examples)),
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined'))
);
CREATE INDEX collection_owner ON prompt_collection(organization_id, created_at DESC);
CREATE INDEX collection_status ON prompt_collection(status, created_at DESC);
