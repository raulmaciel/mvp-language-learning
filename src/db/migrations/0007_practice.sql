CREATE TABLE writing_document (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  prompt varchar(500),
  topic varchar(80),
  create_idempotency_key varchar(128) NOT NULL,
  create_hash varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (user_id, create_idempotency_key)
);
CREATE INDEX writing_document_user_created_idx ON writing_document(user_id, created_at DESC, id DESC);
CREATE TABLE writing_version (
  id uuid PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES writing_document(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 10000),
  version_number integer NOT NULL CHECK (version_number >= 1),
  idempotency_key varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number),
  UNIQUE (user_id, idempotency_key)
);
CREATE TABLE session_item (
  session_id uuid NOT NULL REFERENCES study_session(id) ON DELETE CASCADE,
  study_item_id uuid NOT NULL REFERENCES study_item(id) ON DELETE CASCADE,
  role varchar(16) NOT NULL CHECK (role IN ('encountered','suggested','used')),
  PRIMARY KEY (session_id, study_item_id, role)
);
