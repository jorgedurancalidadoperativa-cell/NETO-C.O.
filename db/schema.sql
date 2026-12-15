CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_number varchar(32) NOT NULL UNIQUE,
  full_name varchar(180) NOT NULL,
  region varchar(120),
  store_or_area varchar(160),
  position varchar(120),
  status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS employees_status_idx ON employees(status);

CREATE TABLE IF NOT EXISTS app_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_number varchar(32),
  email varchar(254) UNIQUE,
  full_name varchar(180) NOT NULL,
  password_hash text NOT NULL,
  setup_pending boolean NOT NULL DEFAULT false,
  status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx ON app_admins(employee_number) WHERE employee_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_group_id uuid NOT NULL DEFAULT gen_random_uuid(),
  title varchar(240) NOT NULL,
  description text,
  category varchar(100) NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  file_name varchar(255) NOT NULL,
  storage_key varchar(1024) NOT NULL,
  mime_type varchar(160) NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  is_current boolean NOT NULL DEFAULT true,
  status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  uploaded_by uuid REFERENCES app_admins(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector
);
CREATE INDEX IF NOT EXISTS documents_search_idx ON documents USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS documents_category_idx ON documents(category);
CREATE INDEX IF NOT EXISTS documents_current_active_idx ON documents(is_current, status);

CREATE OR REPLACE FUNCTION update_document_search_vector() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('spanish', coalesce(NEW.title,'') || ' ' || coalesce(NEW.description,'') || ' ' || coalesce(NEW.category,'') || ' ' || array_to_string(NEW.tags, ' '));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS documents_search_vector_trigger ON documents;
CREATE TRIGGER documents_search_vector_trigger BEFORE INSERT OR UPDATE OF title, description, category, tags ON documents FOR EACH ROW EXECUTE FUNCTION update_document_search_vector();

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_employee_idx ON conversations(employee_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_type varchar(16) NOT NULL CHECK (sender_type IN ('employee','demian')),
  content text NOT NULL,
  document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS message_documents (
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE RESTRICT,
  PRIMARY KEY(message_id, document_id)
);

CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key varchar(128) PRIMARY KEY,
  attempt_count integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
