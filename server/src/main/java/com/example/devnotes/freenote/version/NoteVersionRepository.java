package com.example.devnotes.freenote.version;

import com.example.devnotes.freenote.version.NoteVersion.Snapshot;
import com.example.devnotes.shared.space.PrivateSpace;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class NoteVersionRepository {
    private static final String SUMMARY = "v.id, v.note_id, n.title, v.preview, v.saved_at";
    private static final String CONTENT = ", v.source_revision, v.document";
    private static final String NEWER = """
            EXISTS (SELECT 1 FROM note_version newer WHERE newer.note_id = v.note_id
                    AND (newer.saved_at, newer.id) > (v.saved_at, v.id))
            """;
    private static final String SCOPE = """
            FROM note_version v JOIN free_note n ON n.id = v.note_id
            WHERE v.owner_id = :ownerId AND v.space = :space
                AND n.owner_id = v.owner_id AND n.space = v.space
            """;
    private static final String VISIBLE = " AND (v.saved_at >= :cutoff OR NOT " + NEWER + ")";
    private static final String ORDER = " ORDER BY v.saved_at DESC, v.id DESC";
    private final JdbcClient jdbc;

    NoteVersionRepository(DataSource dataSource) {
        jdbc = JdbcClient.create(dataSource);
    }

    List<NoteVersion> list(UUID ownerId, PrivateSpace space, UUID noteId, Position after, Instant cutoff, int limit) {
        String sql = "SELECT " + SUMMARY + ", NOT " + NEWER + " AS latest " + SCOPE + VISIBLE;
        if (noteId != null) {
            sql += " AND v.note_id = :noteId";
        }
        if (after != null) {
            sql += " AND (v.saved_at, v.id) < (:savedAt, :afterId)";
        }
        var statement = scoped(sql + ORDER + " LIMIT :limit", ownerId, space);
        if (noteId != null) {
            statement.param("noteId", noteId);
        }
        if (after != null) {
            statement.param("savedAt", utc(after.savedAt())).param("afterId", after.id());
        }
        return statement
                .param("cutoff", utc(cutoff))
                .param("limit", limit)
                .query((rs, row) -> version(rs))
                .list();
    }

    Optional<Snapshot> visible(UUID ownerId, PrivateSpace space, UUID id, Instant cutoff) {
        return scoped(
                        "SELECT " + SUMMARY + CONTENT + ", NOT " + NEWER + " AS latest " + SCOPE + VISIBLE
                                + " AND v.id = :id",
                        ownerId,
                        space)
                .param("id", id)
                .param("cutoff", utc(cutoff))
                .query(NoteVersionRepository::snapshot)
                .optional();
    }

    Optional<UUID> noteId(UUID ownerId, PrivateSpace space, UUID versionId) {
        return scoped("SELECT v.note_id " + SCOPE + " AND v.id = :id", ownerId, space)
                .param("id", versionId)
                .query(UUID.class)
                .optional();
    }

    Optional<Snapshot> latest(UUID ownerId, PrivateSpace space, UUID noteId) {
        return scoped(
                        "SELECT " + SUMMARY + CONTENT + ", true AS latest " + SCOPE + " AND v.note_id = :noteId" + ORDER
                                + " LIMIT 1",
                        ownerId,
                        space)
                .param("noteId", noteId)
                .query(NoteVersionRepository::snapshot)
                .optional();
    }

    void insert(UUID ownerId, PrivateSpace space, Snapshot snapshot) {
        var version = snapshot.version();
        scoped("""
                INSERT INTO note_version (id, note_id, owner_id, space, document, preview, source_revision, saved_at)
                VALUES (:id, :noteId, :ownerId, :space, CAST(:document AS jsonb), :preview, :sourceRevision, :savedAt)
                """, ownerId, space)
                .param("id", version.id())
                .param("noteId", version.noteId())
                .param("document", snapshot.document())
                .param("preview", version.preview())
                .param("sourceRevision", snapshot.sourceRevision())
                .param("savedAt", utc(version.savedAt()))
                .update();
    }

    void deleteExpired(Instant cutoff, UUID noteId) {
        if (noteId == null) {
            // The sweep can overlap a write that already holds some of the expired rows.
            jdbc.sql("""
                    DELETE FROM note_version WHERE id IN (
                        SELECT v.id FROM note_version v WHERE v.saved_at < :cutoff AND %s
                        FOR UPDATE OF v SKIP LOCKED
                    )
                    """.formatted(NEWER)).param("cutoff", utc(cutoff)).update();
            return;
        }
        jdbc.sql("DELETE FROM note_version v WHERE v.saved_at < :cutoff AND " + NEWER + " AND v.note_id = :noteId")
                .param("cutoff", utc(cutoff))
                .param("noteId", noteId)
                .update();
    }

    void trim(UUID noteId, int limit) {
        jdbc.sql("""
                DELETE FROM note_version WHERE id IN (
                    SELECT id FROM note_version WHERE note_id = :noteId
                    ORDER BY saved_at DESC, id DESC OFFSET :limit
                )
                """).param("noteId", noteId).param("limit", limit).update();
    }

    private JdbcClient.StatementSpec scoped(String sql, UUID ownerId, PrivateSpace space) {
        return jdbc.sql(sql).param("ownerId", ownerId).param("space", space.value());
    }

    private static NoteVersion version(ResultSet rs) throws SQLException {
        return new NoteVersion(
                rs.getObject("id", UUID.class),
                rs.getObject("note_id", UUID.class),
                rs.getString("title"),
                rs.getString("preview"),
                rs.getObject("saved_at", OffsetDateTime.class).toInstant(),
                rs.getBoolean("latest"));
    }

    private static Snapshot snapshot(ResultSet rs, int row) throws SQLException {
        return new Snapshot(version(rs), rs.getLong("source_revision"), rs.getString("document"));
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    record Position(Instant savedAt, UUID id) {}
}
