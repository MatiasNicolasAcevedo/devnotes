package com.example.devnotes.freenote.version;

import com.example.devnotes.freenote.application.FreeNoteConflictException;
import com.example.devnotes.freenote.application.FreeNoteNotFoundException;
import com.example.devnotes.freenote.domain.FreeNoteDocument;
import com.example.devnotes.freenote.persistence.FreeNoteRepository;
import com.example.devnotes.freenote.persistence.FreeNoteRepository.StoredNote;
import com.example.devnotes.freenote.version.NoteVersion.Snapshot;
import com.example.devnotes.freenote.version.NoteVersionRepository.Position;
import com.example.devnotes.shared.space.PrivateSpace;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NoteVersionService {
    private static final int MAX_VERSIONS = 30;
    private static final int PREVIEW_LENGTH = 120;
    private final NoteVersionRepository versions;
    private final FreeNoteRepository notes;
    private final Clock clock;

    NoteVersionService(NoteVersionRepository versions, FreeNoteRepository notes, Clock clock) {
        this.versions = versions;
        this.notes = notes;
        this.clock = clock;
    }

    @Transactional
    public SaveResult save(UUID ownerId, PrivateSpace space, UUID noteId, long expectedRevision) {
        var note = lockNote(ownerId, space, noteId);
        requireRevision(note, expectedRevision);
        return snapshotCurrent(ownerId, space, note, now());
    }

    @Transactional(readOnly = true)
    public Page list(UUID ownerId, PrivateSpace space, UUID noteId, String cursor, int limit) {
        if (limit < 1 || limit > 100) {
            throw new IllegalArgumentException("Note version page limit must be between 1 and 100");
        }
        var rows = versions.list(ownerId, space, noteId, decodeCursor(cursor), cutoff(now()), limit + 1);
        var page = rows.subList(0, Math.min(rows.size(), limit));
        String nextCursor = null;
        if (rows.size() > limit) {
            var last = page.getLast();
            nextCursor = encodeCursor(new Position(last.savedAt(), last.id()));
        }
        return new Page(page, nextCursor);
    }

    @Transactional(readOnly = true)
    public Snapshot detail(UUID ownerId, PrivateSpace space, UUID id) {
        return visible(ownerId, space, id, now());
    }

    @Transactional
    public StoredNote restore(UUID ownerId, PrivateSpace space, UUID id, long expectedRevision) {
        var noteId = versions.noteId(ownerId, space, id).orElseThrow(FreeNoteNotFoundException::new);
        var note = lockNote(ownerId, space, noteId);
        var now = now();
        // The target may have expired or been removed while the note lock was being acquired.
        var target = visible(ownerId, space, id, now);
        requireRevision(note, expectedRevision);
        snapshotCurrent(ownerId, space, note, now);
        return notes.update(ownerId, space, noteId, note.title(), target.document(), now);
    }

    private Snapshot visible(UUID ownerId, PrivateSpace space, UUID id, Instant now) {
        return versions.visible(ownerId, space, id, cutoff(now)).orElseThrow(FreeNoteNotFoundException::new);
    }

    private StoredNote lockNote(UUID ownerId, PrivateSpace space, UUID noteId) {
        return notes.findForUpdate(ownerId, space, noteId).orElseThrow(FreeNoteNotFoundException::new);
    }

    private SaveResult snapshotCurrent(UUID ownerId, PrivateSpace space, StoredNote note, Instant now) {
        var latest = versions.latest(ownerId, space, note.id()).orElse(null);
        if (latest != null && sameDocument(note.document(), latest.document())) {
            versions.deleteExpired(cutoff(now), note.id());
            return new SaveResult(latest, false);
        }

        // Preserve creation order on a fixed clock or after a backward adjustment.
        Instant savedAt = latest != null && !now.isAfter(latest.version().savedAt())
                ? latest.version().savedAt().plus(1, ChronoUnit.MICROS)
                : now;
        var version = new NoteVersion(
                UuidVersion7Strategy.INSTANCE.generateUuid(null),
                note.id(),
                note.title(),
                preview(FreeNoteDocument.read(note.document())),
                savedAt,
                true);
        var snapshot = new Snapshot(version, note.revision(), note.document());
        versions.insert(ownerId, space, snapshot);
        versions.deleteExpired(cutoff(now), note.id());
        versions.trim(note.id(), MAX_VERSIONS);
        return new SaveResult(snapshot, true);
    }

    private static void requireRevision(StoredNote note, long expectedRevision) {
        if (note.revision() != expectedRevision) {
            throw new FreeNoteConflictException("Free note revision has changed");
        }
    }

    private static Instant cutoff(Instant now) {
        return now.minus(NoteVersionRetention.WINDOW);
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    static boolean sameDocument(String first, String second) {
        return FreeNoteDocument.read(first).equals(FreeNoteDocument.read(second));
    }

    static String preview(JsonNode document) {
        String text = firstText(document);
        if (text == null) {
            return "(vacía)";
        }
        int length = Math.min(PREVIEW_LENGTH, text.codePointCount(0, text.length()));
        return text.substring(0, text.offsetByCodePoints(0, length));
    }

    private static String firstText(JsonNode node) {
        if ("text".equals(node.path("type").asText())) {
            String text = node.path("text").asText().strip();
            return text.isEmpty() ? null : text;
        }
        for (JsonNode child : node.path("content")) {
            String text = firstText(child);
            if (text != null) {
                return text;
            }
        }
        return null;
    }

    static String encodeCursor(Position position) {
        String text = position.savedAt() + "|" + position.id();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(text.getBytes(StandardCharsets.UTF_8));
    }

    static Position decodeCursor(String value) {
        if (value == null) {
            return null;
        }
        try {
            if (value.length() <= 100) {
                String decoded = new String(Base64.getUrlDecoder().decode(value), StandardCharsets.UTF_8);
                String[] fields = decoded.split("\\|", -1);
                if (fields.length == 2 && fields[0].indexOf('-') == 4) {
                    var position = new Position(Instant.parse(fields[0]), uuidV7(fields[1]));
                    if (encodeCursor(position).equals(value)) {
                        return position;
                    }
                }
            }
        } catch (IllegalArgumentException | DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid note version cursor", e);
        }
        throw new IllegalArgumentException("Invalid note version cursor");
    }

    static UUID uuidV7(String value) {
        UUID id = UUID.fromString(value);
        if (id.version() != 7 || id.variant() != 2 || !id.toString().equalsIgnoreCase(value)) {
            throw new IllegalArgumentException("Invalid note version identifier");
        }
        return id;
    }

    record Page(List<NoteVersion> items, String nextCursor) {}

    record SaveResult(Snapshot snapshot, boolean created) {}
}
