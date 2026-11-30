package com.example.devnotes.freenote;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.devnotes.TestcontainersConfiguration;
import java.util.LinkedHashMap;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
class DailyTablesDropMigrationIT {
    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(TestcontainersConfiguration.POSTGRES_IMAGE);

    private static final String TABLES = """
            SELECT tablename FROM pg_tables
            WHERE schemaname = current_schema() AND tablename <> 'flyway_schema_history'
            ORDER BY tablename
            """;
    private static final String NOTE = "01900000-0000-7000-8000-000000000001";
    private static final String OWNER = "00000000-0000-4000-8000-000000000001";
    private static final String DOC = """
            {"type":"doc","content":[{"type":"paragraph"}]}
            """;
    private static final List<String> RETIRED = List.of("daily_version", "daily_note");

    @Test
    void migratesAnEmptyDatabaseFromV1ThroughV12() {
        var source = source();
        var flyway = Flyway.configure().dataSource(source).schemas("fresh_v12").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(12);
        assertThat(new JdbcTemplate(source("fresh_v12")).queryForList(TABLES, String.class))
                .containsExactlyInAnyOrder(
                        "app_user",
                        "reference_item",
                        "voice_note",
                        "service_awake_window",
                        "image_text",
                        "image_text_creation_receipt",
                        "free_note",
                        "free_note_creation_receipt",
                        "spring_session",
                        "spring_session_attributes",
                        "note_version");
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("12");
    }

    @Test
    void upgradesV11RemovingOnlyTheRetiredTablesAndPreservesCurrentRows() {
        var source = source();
        Flyway.configure()
                .dataSource(source)
                .schemas("upgrade_v12")
                .target("11")
                .load()
                .migrate();
        var jdbc = new JdbcTemplate(source("upgrade_v12"));
        jdbc.update("""
                INSERT INTO app_user (id, issuer, subject, created_at, updated_at)
                VALUES (?::uuid, 'https://issuer.invalid', 'migration-fixture', now(), now())
                """, OWNER);
        jdbc.update("""
                INSERT INTO free_note (id, owner_id, space, title, document, revision, created_at, updated_at)
                VALUES (?::uuid, ?::uuid, 'work', 'Nota vigente', ?::jsonb, 2, now(), now())
                """, NOTE, OWNER, DOC);
        jdbc.update("""
                INSERT INTO note_version (id, note_id, owner_id, space, document, preview, source_revision, saved_at)
                VALUES ('01900000-0000-7000-8000-000000000002', ?::uuid, ?::uuid, 'work', ?::jsonb, '', 1, now())
                """, NOTE, OWNER, DOC);
        jdbc.update("""
                INSERT INTO daily_note (id, owner_id, space, note_date, content, revision, created_at, updated_at)
                VALUES ('01900000-0000-7000-8000-000000000003', ?::uuid, 'work', DATE '2026-11-30',
                        ?::jsonb, 1, now(), now())
                """, OWNER, DOC);
        jdbc.update("""
                INSERT INTO daily_version (id, note_id, content, source_revision, saved_at)
                VALUES ('01900000-0000-7000-8000-000000000004', '01900000-0000-7000-8000-000000000003',
                        ?::jsonb, 1, now())
                """, DOC);

        var tables = jdbc.queryForList(TABLES, String.class);
        assertThat(tables).containsAll(RETIRED);
        var before = new LinkedHashMap<String, List<String>>();
        tables.stream()
                .filter(table -> !RETIRED.contains(table))
                .forEach(table -> before.put(table, rows(jdbc, table)));
        assertThat(before.get("free_note")).hasSize(1);
        assertThat(before.get("note_version")).hasSize(1);

        assertThat(Flyway.configure()
                        .dataSource(source)
                        .schemas("upgrade_v12")
                        .load()
                        .migrate()
                        .migrationsExecuted)
                .isEqualTo(1);
        assertThat(jdbc.queryForList(TABLES, String.class)).containsExactlyElementsOf(before.keySet());
        before.forEach(
                (table, original) -> assertThat(rows(jdbc, table)).as(table).isEqualTo(original));
    }

    private static DriverManagerDataSource source() {
        return new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private static DriverManagerDataSource source(String schema) {
        var source = source();
        source.setSchema(schema);
        return source;
    }

    private static List<String> rows(JdbcTemplate jdbc, String table) {
        return jdbc.queryForList("SELECT to_jsonb(t)::text FROM " + table + " t ORDER BY 1", String.class);
    }
}
