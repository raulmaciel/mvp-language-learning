CREATE TABLE privacy_grant (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  scope varchar(8) NOT NULL CHECK (scope IN ('export', 'delete')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX privacy_grant_expiry_idx ON privacy_grant(expires_at);
