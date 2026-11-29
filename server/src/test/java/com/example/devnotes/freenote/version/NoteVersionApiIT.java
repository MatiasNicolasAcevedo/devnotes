package com.example.devnotes.freenote.version;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.devnotes.security.OidcHttpBrowser;
import com.example.devnotes.security.OidcHttpProvider;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

class NoteVersionApiIT extends NoteVersionHttpFixture {
    private static final OidcHttpProvider OIDC = new OidcHttpProvider();

    @DynamicPropertySource
    static void oidc(DynamicPropertyRegistry registry) {
        registry.add("starter.oidc.local-issuer", OIDC::issuer);
    }

    @Override
    OidcHttpProvider provider() {
        return OIDC;
    }

    @AfterAll
    static void closeOidc() {
        OIDC.close();
    }

    @Test
    void snapshotsSavedDocumentAndDeduplicatesAcrossRevisions() throws Exception {
        var owner = login();
        String noteId = create(owner, WORK, "Original");
        String note = WORK + NOTES + "/" + noteId;
        var created = version(owner, note + "/versions", 1);
        var first = json(created, 201);
        String detail = WORK + VERSIONS + "/" + first.path("id").asString();
        assertThat(created.headers().firstValue("Location")).contains(detail);
        assertThat(first.path("created").asBoolean()).isTrue();
        assertThat(first.path("preview").asString()).isEqualTo("Original");
        assertThat(first.path("sourceRevision").asLong()).isEqualTo(1);
        assertThat(first.path("document")).isEqualTo(document("Original"));
        assertThat(first.path("latest").asBoolean()).isTrue();
        assertThat(first.path("expiresAt").isNull()).isTrue();

        update(owner, note, 1, "Original");
        json(version(owner, note + "/versions", 1), 409);
        var duplicate = json(version(owner, note + "/versions", 2), 200);
        assertThat(duplicate.path("id")).isEqualTo(first.path("id"));
        assertThat(duplicate.path("created").isBoolean()).isTrue();
        assertThat(duplicate.path("created").asBoolean()).isFalse();

        update(owner, note, 2, "Editada");
        assertThat(json(owner.get(detail), 200).path("document")).isEqualTo(document("Original"));
        assertThat(json(owner.get(WORK + VERSIONS), 200).path("items").size()).isEqualTo(1);
        json(write(owner, note + "/versions", "POST", Map.of("expectedRevision", 3.5)), 400);
        json(
                write(owner, note + "/versions", "POST", Map.of("expectedRevision", 3, "document", document("Ajeno"))),
                400);
    }

    @Test
    void scopesWritesReadsAndKeysetPagesToTheOwnerAndSpace() throws Exception {
        var owner = login();
        var other = login();
        var anonymous = new OidcHttpBrowser(port);
        String workId = create(owner, WORK, "Trabajo");
        String workNote = WORK + NOTES + "/" + workId;
        String personal = PERSONAL + NOTES + "/" + create(owner, PERSONAL, "Personal");
        String otherWork = WORK + NOTES + "/" + create(other, WORK, "Otra cuenta");
        String secondWork = WORK + NOTES + "/" + create(owner, WORK, "Otra de trabajo");
        var first = json(version(owner, workNote + "/versions", 1), 201);
        var second = json(version(owner, secondWork + "/versions", 1), 201);
        var ownPersonal = json(version(owner, personal + "/versions", 1), 201);
        var otherVersion = json(version(other, otherWork + "/versions", 1), 201);
        String suffix = "/" + first.path("id").asString();
        String detail = WORK + VERSIONS + suffix;

        assertThat(anonymous.get(WORK + VERSIONS).statusCode()).isEqualTo(401);
        assertThat(anonymous.get(detail).statusCode()).isEqualTo(401);
        for (String path : new String[] {workNote + "/versions", detail + "/restore"}) {
            assertThat(owner.request(
                                    path,
                                    "POST",
                                    Map.of("Content-Type", "application/json"),
                                    "{\"expectedRevision\":1}")
                            .statusCode())
                    .isEqualTo(403);
        }
        json(version(other, workNote + "/versions", 1), 404);
        json(version(owner, PERSONAL + NOTES + "/" + workId + "/versions", 1), 404);
        var missing = json(owner.get(WORK + VERSIONS + "/" + id()), 404);
        assertThat(json(other.get(detail), 404).path("detail")).isEqualTo(missing.path("detail"));
        assertThat(json(owner.get(PERSONAL + VERSIONS + suffix), 404).path("detail"))
                .isEqualTo(missing.path("detail"));
        json(version(other, detail + "/restore", 1), 404);
        json(version(owner, PERSONAL + VERSIONS + suffix + "/restore", 1), 404);

        var page = json(owner.get(WORK + VERSIONS + "?limit=1"), 200);
        assertThat(page.path("items").size()).isEqualTo(1);
        var item = page.path("items").get(0);
        assertThat(item.path("id")).isEqualTo(second.path("id"));
        assertThat(item.has("document")).isFalse();
        assertThat(item.path("noteTitle").asString()).isEqualTo("Nota de prueba");
        String cursor = page.path("nextCursor").asString();
        assertThat(cursor).isNotBlank();
        var rest = json(owner.get(WORK + VERSIONS + "?limit=1&cursor=" + cursor), 200);
        assertThat(rest.path("items").size()).isEqualTo(1);
        assertThat(rest.path("items").get(0).path("id")).isEqualTo(first.path("id"));
        assertThat(rest.path("nextCursor").isNull()).isTrue();
        assertThat(json(owner.get(PERSONAL + VERSIONS), 200)
                        .path("items")
                        .get(0)
                        .path("id"))
                .isEqualTo(ownPersonal.path("id"));
        assertThat(json(other.get(WORK + VERSIONS), 200).path("items").get(0).path("id"))
                .isEqualTo(otherVersion.path("id"));
        assertThat(json(owner.get(WORK + VERSIONS + "?noteId=" + workId), 200)
                        .path("items")
                        .size())
                .isEqualTo(1);
        assertThat(json(other.get(WORK + VERSIONS + "?noteId=" + workId), 200)
                        .path("items")
                        .isEmpty())
                .isTrue();
        assertThat(json(owner.get(PERSONAL + VERSIONS + "?noteId=" + workId), 200)
                        .path("items")
                        .isEmpty())
                .isTrue();
        for (String query : new String[] {"cursor=invalid!", "cursor=", "limit=0", "limit=101", "noteId=invalid"}) {
            json(owner.get(WORK + VERSIONS + "?" + query), 400);
        }
    }

    @Test
    void concurrentRestoresOfTheSameRevisionCanOnlySucceedOnce() throws Exception {
        var owner = login();
        String note = WORK + NOTES + "/" + create(owner, WORK, "Primera");
        var initial = json(version(owner, note + "/versions", 1), 201);
        String restore = WORK + VERSIONS + "/" + initial.path("id").asString() + "/restore";
        update(owner, note, 1, "Trabajo actual");

        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var first = executor.submit(() -> version(owner, restore, 2).statusCode());
            var second = executor.submit(() -> version(owner, restore, 2).statusCode());
            assertThat(java.util.List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        }
        assertThat(json(owner.get(note), 200).path("revision").asLong()).isEqualTo(3);
        assertThat(json(owner.get(WORK + VERSIONS), 200).path("items").size()).isEqualTo(2);
    }

    @Test
    void restoresAtomicallyPreservingThePreviousDocumentAndCascadesDeletion() throws Exception {
        var owner = login();
        String noteId = create(owner, WORK, "Primera");
        String note = WORK + NOTES + "/" + noteId;
        var first = json(version(owner, note + "/versions", 1), 201);
        String detail = WORK + VERSIONS + "/" + first.path("id").asString();
        var edited = update(owner, note, 1, "Trabajo sin versión");
        json(version(owner, detail + "/restore", 1), 409);
        assertThat(json(owner.get(note), 200)).isEqualTo(edited);
        assertThat(json(owner.get(WORK + VERSIONS), 200).path("items").size()).isEqualTo(1);

        var restored = json(version(owner, detail + "/restore", 2), 200);
        assertThat(restored.path("revision").asLong()).isEqualTo(3);
        assertThat(restored.path("title").asString()).isEqualTo("Título vigente");
        assertThat(restored.path("document")).isEqualTo(document("Primera"));
        var list = json(owner.get(WORK + VERSIONS + "?noteId=" + noteId), 200).path("items");
        assertThat(list.size()).isEqualTo(2);
        var backup = list.get(0);
        assertThat(backup.path("latest").asBoolean()).isTrue();
        assertThat(list.get(1).path("latest").asBoolean()).isFalse();
        var stored = json(owner.get(WORK + VERSIONS + "/" + backup.path("id").asString()), 200);
        assertThat(stored.path("document")).isEqualTo(document("Trabajo sin versión"));
        assertThat(stored.path("sourceRevision").asLong()).isEqualTo(2);

        var versionOfRestored = json(version(owner, note + "/versions", 3), 201);
        assertThat(versionOfRestored.path("document")).isEqualTo(document("Primera"));
        assertThat(json(version(owner, detail + "/restore", 3), 200)
                        .path("revision")
                        .asLong())
                .isEqualTo(4);
        assertThat(json(owner.get(WORK + VERSIONS), 200).path("items").size()).isEqualTo(3);

        assertThat(write(owner, note + "?expectedRevision=4", "DELETE", null).statusCode())
                .isEqualTo(204);
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM note_version WHERE note_id=?", Integer.class, UUID.fromString(noteId)))
                .isZero();
        json(owner.get(detail), 404);
        json(version(owner, detail + "/restore", 4), 404);
        json(version(owner, note + "/versions", 4), 404);
    }
}
