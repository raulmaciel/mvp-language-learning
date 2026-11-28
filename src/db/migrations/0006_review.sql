CREATE TABLE review_card (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  study_item_id uuid NOT NULL REFERENCES study_item(id) ON DELETE CASCADE,
  stage integer NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 4),
  due_at timestamptz NOT NULL,
  last_reviewed_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, study_item_id)
);
CREATE INDEX review_card_due_idx ON review_card(user_id, due_at) WHERE suspended_at IS NULL;
CREATE TABLE review_event (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES review_card(id) ON DELETE CASCADE,
  rating varchar(8) NOT NULL CHECK (rating IN ('again','hard','good','easy')),
  reviewed_at timestamptz NOT NULL,
  previous_due_at timestamptz NOT NULL,
  next_due_at timestamptz NOT NULL,
  manual boolean NOT NULL,
  idempotency_key varchar(128) NOT NULL,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX review_event_history_idx ON review_event(user_id, reviewed_at DESC, id DESC);
