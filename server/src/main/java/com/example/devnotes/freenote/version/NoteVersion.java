package com.example.devnotes.freenote.version;

import java.time.Instant;
import java.util.UUID;

record NoteVersion(UUID id, UUID noteId, String noteTitle, String preview, Instant savedAt, boolean latest) {
    record Snapshot(NoteVersion version, long sourceRevision, String document) {}
}
