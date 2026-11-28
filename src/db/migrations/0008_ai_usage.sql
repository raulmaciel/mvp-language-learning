CREATE TABLE ai_usage_daily (
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  local_date date NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  reserved_cost_micro_usd integer NOT NULL DEFAULT 0 CHECK (reserved_cost_micro_usd >= 0),
  actual_cost_micro_usd integer NOT NULL DEFAULT 0 CHECK (actual_cost_micro_usd >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, local_date)
);
CREATE TABLE ai_usage_monthly (
  month_utc date PRIMARY KEY,
  reserved_cost_micro_usd integer NOT NULL DEFAULT 0 CHECK (reserved_cost_micro_usd >= 0),
  actual_cost_micro_usd integer NOT NULL DEFAULT 0 CHECK (actual_cost_micro_usd >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ai_request_audit (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  idempotency_key varchar(128) NOT NULL,
  request_hash varchar(64) NOT NULL,
  purpose varchar(24) NOT NULL CHECK (purpose IN ('explanation','writing_feedback')),
  provider_code varchar(24) NOT NULL,
  model_code varchar(100) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('reserved','completed','failed')),
  input_tokens integer,
  output_tokens integer,
  estimated_cost_micro_usd integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX ai_request_created_idx ON ai_request_audit(created_at);
CREATE TABLE ai_request_result (
  audit_id uuid PRIMARY KEY REFERENCES ai_request_audit(id) ON DELETE CASCADE,
  response_json jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX ai_request_result_expiry_idx ON ai_request_result(expires_at);
