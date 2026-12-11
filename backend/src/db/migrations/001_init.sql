CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- A logical document. Its searchable content always comes from exactly one version.
CREATE TABLE documents (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name               text NOT NULL,
  current_version_id uuid,
  -- Set while a newer version is being processed. While set, the document is
  -- NOT searchable, so answers never come from a version the user has replaced.
  pending_version_id uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX documents_user_name ON documents (user_id, lower(name));

CREATE TABLE document_versions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version      int  NOT NULL,
  file_name    text NOT NULL,
  file_path    text,
  mime         text NOT NULL,
  size_bytes   bigint NOT NULL,
  status       text NOT NULL CHECK (status IN ('pending','processing','ready','failed')),
  error        text,
  pages        int,
  pages_without_text int NOT NULL DEFAULT 0,
  table_count  int NOT NULL DEFAULT 0,
  summary      text,
  key_topics   text[] NOT NULL DEFAULT '{}',
  -- Heuristic flag: text that looks like it is trying to instruct an AI.
  injection_warning boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (document_id, version)
);

ALTER TABLE documents
  ADD CONSTRAINT documents_current_fk FOREIGN KEY (current_version_id) REFERENCES document_versions(id) ON DELETE SET NULL,
  ADD CONSTRAINT documents_pending_fk FOREIGN KEY (pending_version_id) REFERENCES document_versions(id) ON DELETE SET NULL;

CREATE TABLE chunks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version_id  uuid NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
  ord         int  NOT NULL,
  page_start  int,
  page_end    int,
  kind        text NOT NULL CHECK (kind IN ('text','table')),
  heading     text,
  content     text NOT NULL,
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(heading,'') || ' ' || content)) STORED,
  embedding   vector(768) NOT NULL
);
CREATE INDEX chunks_user_version ON chunks (user_id, version_id);
CREATE INDEX chunks_tsv ON chunks USING gin (tsv);
CREATE INDEX chunks_embedding ON chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      text NOT NULL DEFAULT 'New chat',
  -- Empty array = all of the user's documents.
  document_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            text NOT NULL CHECK (role IN ('user','assistant')),
  content         text NOT NULL,
  status          text NOT NULL DEFAULT 'answered' CHECK (status IN ('answered','not_found','error','redacted')),
  citations       jsonb NOT NULL DEFAULT '[]',
  -- Every document this answer drew on, so deleting a document can find and redact it.
  source_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation ON messages (conversation_id, created_at);
CREATE INDEX messages_sources ON messages USING gin (source_document_ids);
