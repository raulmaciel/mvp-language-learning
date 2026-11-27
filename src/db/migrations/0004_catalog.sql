CREATE TABLE material (
  id uuid PRIMARY KEY,
  kind varchar(16) NOT NULL CHECK (kind IN ('short_text','audio','video','external')),
  title varchar(200) NOT NULL,
  description varchar(1000) NOT NULL DEFAULT '',
  url varchar(2048),
  body text,
  transcript text,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes BETWEEN 1 AND 180),
  level varchar(16) NOT NULL CHECK (level IN ('beginner','elementary','intermediate','advanced')),
  topics jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(topics) = 'array'),
  source_name varchar(200) NOT NULL,
  source_url varchar(2048),
  access_conditions varchar(500) NOT NULL,
  license varchar(200) NOT NULL,
  rights_evidence_ref varchar(500),
  rights_reviewed_at timestamptz,
  supports_shadowing boolean NOT NULL DEFAULT false,
  available boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  CONSTRAINT material_reproduction_rights CHECK ((body IS NULL AND transcript IS NULL AND NOT supports_shadowing) OR (rights_evidence_ref IS NOT NULL AND rights_reviewed_at IS NOT NULL)),
  CONSTRAINT material_published_consistency CHECK (NOT available OR published_at IS NOT NULL)
);
CREATE INDEX material_search_idx ON material(level, kind, estimated_minutes, published_at DESC, id DESC) WHERE available;

CREATE TABLE lexicon_entry (
  id uuid PRIMARY KEY,
  kind varchar(8) NOT NULL CHECK (kind IN ('word','chunk')),
  expression varchar(200) NOT NULL,
  meaning varchar(500) NOT NULL,
  level varchar(16) NOT NULL CHECK (level IN ('beginner','elementary','intermediate','advanced')),
  topic varchar(40),
  frequency_band varchar(8) CHECK (frequency_band IN ('high','medium','other')),
  frequency_source varchar(200),
  communicative_function varchar(200),
  example varchar(500),
  audio_url varchar(2048),
  license varchar(200) NOT NULL,
  source_name varchar(200) NOT NULL,
  rights_evidence_ref varchar(500),
  available boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  CONSTRAINT lexicon_frequency_source CHECK (frequency_band IS NULL OR frequency_source IS NOT NULL),
  CONSTRAINT lexicon_chunk_fields CHECK (kind <> 'chunk' OR (communicative_function IS NOT NULL AND example IS NOT NULL)),
  CONSTRAINT lexicon_reproduction_rights CHECK ((example IS NULL AND audio_url IS NULL) OR rights_evidence_ref IS NOT NULL),
  CONSTRAINT lexicon_published_consistency CHECK (NOT available OR published_at IS NOT NULL)
);
CREATE INDEX lexicon_search_idx ON lexicon_entry(level, kind, published_at DESC, id DESC) WHERE available;
