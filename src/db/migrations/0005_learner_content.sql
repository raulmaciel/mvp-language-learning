CREATE TABLE learner_material (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  material_id uuid REFERENCES material(id) ON DELETE RESTRICT,
  external_url varchar(2048),
  external_title varchar(200),
  status varchar(16) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','in_progress','completed')),
  interest_state varchar(20) CHECK (interest_state IN ('interesting','neutral','not_interesting')),
  difficulty_rating integer CHECK (difficulty_rating BETWEEN 1 AND 5),
  comprehension_rating integer CHECK (comprehension_rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT learner_material_source CHECK ((material_id IS NOT NULL AND external_url IS NULL AND external_title IS NULL) OR (material_id IS NULL AND external_url IS NOT NULL AND external_title IS NOT NULL))
);
CREATE UNIQUE INDEX learner_material_unique_catalog ON learner_material(user_id, material_id) WHERE material_id IS NOT NULL;
CREATE INDEX learner_material_user_created_idx ON learner_material(user_id, created_at DESC, id DESC);

CREATE TABLE study_item (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  lexicon_entry_id uuid REFERENCES lexicon_entry(id) ON DELETE SET NULL,
  kind varchar(8) NOT NULL CHECK (kind IN ('word','chunk')),
  expression varchar(200) NOT NULL,
  normalized_expression varchar(200) NOT NULL,
  meaning varchar(500) NOT NULL,
  communicative_function varchar(200),
  example varchar(500),
  frequency_band varchar(8) CHECK (frequency_band IN ('high','medium','other')),
  frequency_source varchar(200),
  known_state varchar(8) NOT NULL DEFAULT 'unknown' CHECK (known_state IN ('unknown','known')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT study_item_frequency_source CHECK (frequency_band IS NULL OR frequency_source IS NOT NULL)
);
CREATE UNIQUE INDEX study_item_unique_expression ON study_item(user_id, kind, normalized_expression);
CREATE INDEX study_item_user_created_idx ON study_item(user_id, created_at DESC, id DESC);

CREATE TABLE item_context (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  study_item_id uuid NOT NULL REFERENCES study_item(id) ON DELETE CASCADE,
  material_id uuid REFERENCES material(id) ON DELETE SET NULL,
  learner_material_id uuid REFERENCES learner_material(id) ON DELETE CASCADE,
  excerpt varchar(300),
  location varchar(200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT item_context_nonempty CHECK (material_id IS NOT NULL OR learner_material_id IS NOT NULL OR excerpt IS NOT NULL OR location IS NOT NULL)
);
CREATE INDEX item_context_user_item_created_idx ON item_context(user_id, study_item_id, created_at DESC, id DESC);

CREATE TABLE content_write_request (
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  scope varchar(20) NOT NULL CHECK (scope IN ('material_register','item_save','context_add')),
  idempotency_key varchar(128) NOT NULL,
  request_hash varchar(64) NOT NULL,
  result_id uuid NOT NULL,
  context_id uuid,
  response_status integer NOT NULL CHECK (response_status IN (200,201)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, scope, idempotency_key),
  CONSTRAINT content_write_unique_key UNIQUE (user_id, idempotency_key)
);

CREATE TABLE item_list (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  name varchar(80) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX item_list_user_idx ON item_list(user_id, created_at DESC, id DESC);

CREATE TABLE item_list_entry (
  list_id uuid NOT NULL REFERENCES item_list(id) ON DELETE CASCADE,
  study_item_id uuid NOT NULL REFERENCES study_item(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (list_id, study_item_id)
);

ALTER TABLE study_session ADD CONSTRAINT session_material_fk FOREIGN KEY (material_id) REFERENCES material(id) ON DELETE SET NULL;
ALTER TABLE study_session ADD CONSTRAINT session_learner_material_fk FOREIGN KEY (learner_material_id) REFERENCES learner_material(id) ON DELETE SET NULL;
