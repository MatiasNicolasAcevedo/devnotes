CREATE TABLE note_version (
    id UUID PRIMARY KEY CHECK (uuid_extract_version(id) IS NOT DISTINCT FROM 7),
    note_id UUID NOT NULL REFERENCES free_note(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES app_user(id),
    space VARCHAR(8) NOT NULL CHECK (space IN ('work', 'personal')),
    document JSONB NOT NULL CHECK (jsonb_typeof(document) = 'object'),
    preview VARCHAR(120) NOT NULL,
    source_revision BIGINT NOT NULL CHECK (source_revision > 0),
    saved_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_note_version_owner_space_saved ON note_version (owner_id, space, saved_at DESC, id DESC);
CREATE INDEX idx_note_version_note_saved ON note_version (note_id, saved_at DESC, id DESC);
