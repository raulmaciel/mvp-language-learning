CREATE TABLE learner_goal (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  target_minutes_week integer CHECK (target_minutes_week BETWEEN 0 AND 10080),
  target_sessions_week integer CHECK (target_sessions_week BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);
