CREATE TABLE study_session (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  availability_window_id uuid REFERENCES availability_window(id) ON DELETE SET NULL,
  activity_kind varchar(16) NOT NULL CHECK (activity_kind IN ('reading','listening','speaking','writing','review')),
  skill varchar(16) NOT NULL CHECK (skill IN ('reading','listening','speaking','writing')),
  material_id uuid,
  learner_material_id uuid,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes BETWEEN 1 AND 180),
  actual_seconds integer NOT NULL DEFAULT 0 CHECK (actual_seconds BETWEEN 0 AND 10800),
  state varchar(16) NOT NULL DEFAULT 'active' CHECK (state IN ('active','completed','interrupted')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  perceived_difficulty integer CHECK (perceived_difficulty BETWEEN 1 AND 5),
  comprehension integer CHECK (comprehension BETWEEN 1 AND 5),
  CONSTRAINT session_ended_consistency CHECK ((state = 'active' AND ended_at IS NULL) OR (state <> 'active' AND ended_at IS NOT NULL))
);
CREATE INDEX study_session_user_started_idx ON study_session(user_id, started_at DESC, id DESC);
CREATE INDEX study_session_user_state_idx ON study_session(user_id, state);
