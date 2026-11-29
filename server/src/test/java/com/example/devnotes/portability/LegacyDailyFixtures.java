package com.example.devnotes.portability;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.devnotes.security.OidcHttpBrowser;
import com.example.devnotes.shared.space.PrivateSpace;
import java.util.UUID;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

final class LegacyDailyFixtures {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final UuidVersion7Strategy IDS = UuidVersion7Strategy.INSTANCE;

    private LegacyDailyFixtures() {}

    static UUID owner(OidcHttpBrowser browser) throws Exception {
        return UUID.fromString(browser.me().get("id").asString());
    }

    static void write(JdbcTemplate jdbc, UUID owner, PrivateSpace space, String date, String doc, long revision) {
        int changed = revision == 0
                ? jdbc.update("""
                        INSERT INTO daily_note (id, owner_id, space, note_date, content, revision, created_at, updated_at)
                        VALUES (?, ?, ?, ?::date, ?::jsonb, 1, now(), now())
                        """, IDS.generateUuid(null), owner, space.value(), date, doc)
                : jdbc.update("""
                        UPDATE daily_note SET content = ?::jsonb, revision = revision + 1, updated_at = now()
                        WHERE owner_id = ? AND space = ? AND note_date = ?::date AND revision = ?
                        """, doc, owner, space.value(), date, revision);
        assertThat(changed).isEqualTo(1);
    }

    static void saveVersion(JdbcTemplate jdbc, UUID owner, PrivateSpace space, String date, long revision) {
        assertThat(jdbc.update("""
                        INSERT INTO daily_version (id, note_id, content, source_revision, saved_at)
                        SELECT ?, id, content, revision, now() FROM daily_note
                        WHERE owner_id = ? AND space = ? AND note_date = ?::date AND revision = ?
                        """, IDS.generateUuid(null), owner, space.value(), date, revision))
                .isEqualTo(1);
    }

    static JsonNode read(JdbcTemplate jdbc, UUID owner, PrivateSpace space, String date) {
        return JSON.readTree(jdbc.queryForObject("""
                SELECT jsonb_build_object('content', content, 'revision', revision)::text FROM daily_note
                WHERE owner_id = ? AND space = ? AND note_date = ?::date
                """, String.class, owner, space.value(), date));
    }
}
