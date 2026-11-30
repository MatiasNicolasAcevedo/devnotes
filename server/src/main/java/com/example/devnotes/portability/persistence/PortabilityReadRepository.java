package com.example.devnotes.portability.persistence;

import com.example.devnotes.freenote.domain.FreeNoteDocument;
import com.example.devnotes.portability.xlsx.PortabilityRecords.FreeNoteRecord;
import com.example.devnotes.portability.xlsx.PortabilityRecords.ImageTextRecord;
import com.example.devnotes.portability.xlsx.PortabilityRecords.ReferenceRecord;
import com.example.devnotes.portability.xlsx.PortabilityRecords.VoiceNoteRecord;
import com.example.devnotes.portability.xlsx.XlsxWorkbookWriter.Counts;
import com.example.devnotes.shared.space.PrivateSpace;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.stream.Stream;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Read-only queries of one owner's account for the export (S-107), in the deterministic order of the format.
 *
 * Every query filters by owner and never by space: the export holds both private spaces (S-109), each record
 * with the space of its row. Rows are fetched through a cursor, so the caller must run inside a transaction and close
 * each stream; nothing here writes.
 */
@Repository
public class PortabilityReadRepository {

    private static final int FETCH_SIZE = 100;

    private final JdbcTemplate jdbc;

    public PortabilityReadRepository(DataSource dataSource) {
        this.jdbc = new JdbcTemplate(dataSource);
        this.jdbc.setFetchSize(FETCH_SIZE);
    }

    public Counts counts(UUID ownerId) {
        return new Counts(
                count("SELECT count(*) FROM reference_item WHERE owner_id = ?", ownerId),
                count("SELECT count(*) FROM voice_note WHERE owner_id = ?", ownerId),
                count("SELECT count(*) FROM image_text WHERE owner_id = ?", ownerId),
                count("SELECT count(*) FROM free_note WHERE owner_id = ?", ownerId));
    }

    public Stream<ReferenceRecord> references(UUID ownerId) {
        return jdbc.queryForStream(
                "SELECT id, space, title, description, created_at, updated_at FROM reference_item "
                        + "WHERE owner_id = ? ORDER BY created_at, id",
                (rs, row) -> new ReferenceRecord(
                        space(rs),
                        rs.getObject("id", UUID.class),
                        rs.getString("title"),
                        rs.getString("description"),
                        instant(rs, "created_at"),
                        instant(rs, "updated_at")),
                ownerId);
    }

    public Stream<VoiceNoteRecord> voiceNotes(UUID ownerId) {
        return jdbc.queryForStream(
                "SELECT id, space, text, created_at, updated_at FROM voice_note WHERE owner_id = ? "
                        + "ORDER BY created_at, id",
                (rs, row) -> new VoiceNoteRecord(
                        space(rs),
                        rs.getObject("id", UUID.class),
                        rs.getString("text"),
                        instant(rs, "created_at"),
                        instant(rs, "updated_at")),
                ownerId);
    }

    public Stream<ImageTextRecord> imageTexts(UUID ownerId) {
        return jdbc.queryForStream(
                "SELECT id, space, text, created_at FROM image_text WHERE owner_id = ? ORDER BY created_at, id",
                (rs, row) -> new ImageTextRecord(
                        space(rs), rs.getObject("id", UUID.class), rs.getString("text"), instant(rs, "created_at")),
                ownerId);
    }

    public Stream<FreeNoteRecord> freeNotes(UUID ownerId) {
        return jdbc.queryForStream(
                "SELECT id, space, title, document::text AS document, created_at, updated_at FROM free_note "
                        + "WHERE owner_id = ? ORDER BY created_at, id",
                (rs, row) -> new FreeNoteRecord(
                        space(rs),
                        rs.getObject("id", UUID.class),
                        rs.getString("title"),
                        FreeNoteDocument.read(rs.getString("document")),
                        instant(rs, "created_at"),
                        instant(rs, "updated_at")),
                ownerId);
    }

    private int count(String sql, UUID ownerId) {
        Long rows = jdbc.queryForObject(sql, Long.class, ownerId);
        return Math.toIntExact(rows == null ? 0 : rows);
    }

    private static PrivateSpace space(ResultSet rs) throws SQLException {
        return PrivateSpace.parse(rs.getString("space"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class).toInstant();
    }
}
