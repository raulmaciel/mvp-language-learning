CREATE TABLE learner_profile (
  auth_user_id text PRIMARY KEY REFERENCES auth_user(id) ON DELETE CASCADE,
  support_language varchar(2) NOT NULL DEFAULT 'pt',
  target_language varchar(2) NOT NULL DEFAULT 'en',
  level varchar(16) NOT NULL,
  goals varchar(500) NOT NULL,
  interests jsonb NOT NULL,
  content_preferences jsonb NOT NULL DEFAULT '[]'::jsonb,
  prior_experience varchar(500),
  difficulty_by_skill jsonb NOT NULL DEFAULT '{}'::jsonb,
  timezone varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_languages CHECK (support_language = 'pt' AND target_language = 'en'),
  CONSTRAINT profile_level CHECK (level IN ('beginner','elementary','intermediate','advanced')),
  CONSTRAINT profile_interests_array CHECK (jsonb_typeof(interests) = 'array'),
  CONSTRAINT profile_interests_count CHECK (jsonb_array_length(interests) BETWEEN 1 AND 12),
  CONSTRAINT profile_preferences_array CHECK (jsonb_typeof(content_preferences) = 'array'),
  CONSTRAINT profile_preferences_count CHECK (jsonb_array_length(content_preferences) <= 8),
  CONSTRAINT profile_goals_nonempty CHECK (length(trim(goals)) >= 1)
);

CREATE TABLE availability_window (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  label varchar(80) NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 180),
  recurrence varchar(16) NOT NULL CHECK (recurrence IN ('none','daily','weekdays','weekly')),
  weekdays jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(weekdays) = 'array'),
  local_start_time time,
  context varchar(120),
  can_listen boolean NOT NULL,
  can_speak boolean NOT NULL,
  can_read boolean NOT NULL,
  can_write boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT window_capability CHECK (can_listen OR can_speak OR can_read OR can_write),
  CONSTRAINT window_label_nonempty CHECK (length(trim(label)) >= 1)
);
CREATE INDEX availability_window_user_idx ON availability_window(user_id, created_at DESC, id DESC);
