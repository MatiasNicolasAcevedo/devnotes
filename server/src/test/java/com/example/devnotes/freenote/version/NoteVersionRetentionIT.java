package com.example.devnotes.freenote.version;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.devnotes.security.OidcHttpProvider;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.config.FixedDelayTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

class NoteVersionRetentionIT extends NoteVersionHttpFixture {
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

    @Autowired
    private ScheduledTaskHolder scheduler;

    @Test
    void hidesExpiredVersionsAndKeepsTheLatestEvenWhenItIsOlderThanFifteenDays() throws Exception {
        var owner = login();
        String noteId = create(owner, WORK, "Primera");
        String note = WORK + NOTES + "/" + noteId;
        String old = json(version(owner, note + "/versions", 1), 201).path("id").asString();
        update(owner, note, 1, "En el límite");
        String boundary =
                json(version(owner, note + "/versions", 2), 201).path("id").asString();
        update(owner, note, 2, "Última");
        String latest =
                json(version(owner, note + "/versions", 3), 201).path("id").asString();
        Instant cutoff = NOW.minus(15, ChronoUnit.DAYS);
        age(old, cutoff.minus(2, ChronoUnit.MICROS));
        age(boundary, cutoff);
        age(latest, NOW.minus(14, ChronoUnit.DAYS));

        String personal = PERSONAL + NOTES + "/" + create(owner, PERSONAL, "Última antigua");
        String only =
                json(version(owner, personal + "/versions", 1), 201).path("id").asString();
        age(only, cutoff.minus(4, ChronoUnit.DAYS));

        var list = json(owner.get(WORK + VERSIONS), 200).path("items");
        assertThat(list.size()).isEqualTo(2);
        assertThat(list.get(0).path("id").asString()).isEqualTo(latest);
        assertThat(list.get(1).path("id").asString()).isEqualTo(boundary);
        assertThat(list.get(1).path("expiresAt").asString()).isEqualTo(NOW.toString());
        assertThat(list.get(1).path("latest").asBoolean()).isFalse();
        json(owner.get(WORK + VERSIONS + "/" + old), 404);
        json(version(owner, WORK + VERSIONS + "/" + old + "/restore", 3), 404);
        assertThat(exists(old)).isTrue();

        var protectedVersion = json(owner.get(PERSONAL + VERSIONS + "/" + only), 200);
        assertThat(protectedVersion.path("latest").asBoolean()).isTrue();
        assertThat(protectedVersion.path("expiresAt").isNull()).isTrue();

        var task = scheduler.getScheduledTasks().stream()
                .map(scheduled -> scheduled.getTask())
                .filter(candidate -> candidate.toString().endsWith("NoteVersionRetention.removeExpiredVersions"))
                .findFirst()
                .orElseThrow();
        assertThat(task).isInstanceOfSatisfying(FixedDelayTask.class, scheduled -> {
            assertThat(scheduled.getInitialDelayDuration()).isEqualTo(java.time.Duration.ofMinutes(2));
            assertThat(scheduled.getIntervalDuration()).isEqualTo(java.time.Duration.ofHours(1));
        });
        task.getRunnable().run();
        assertThat(exists(old)).isFalse();
        assertThat(exists(boundary)).isTrue();
        assertThat(exists(latest)).isTrue();
        assertThat(exists(only)).isTrue();

        age(boundary, cutoff.minus(1, ChronoUnit.MICROS));
        var duplicate = json(version(owner, note + "/versions", 3), 200);
        assertThat(duplicate.path("id").asString()).isEqualTo(latest);
        assertThat(exists(boundary)).isFalse();
        assertThat(exists(only)).isTrue();
    }

    @Test
    void savingTheThirtyFirstVersionDeletesTheOldest() throws Exception {
        var owner = login();
        String noteId = create(owner, WORK, "Versión 1");
        String note = WORK + NOTES + "/" + noteId;
        String first =
                json(version(owner, note + "/versions", 1), 201).path("id").asString();
        for (int revision = 2; revision <= 31; revision++) {
            update(owner, note, revision - 1, "Versión " + revision);
            json(version(owner, note + "/versions", revision), 201);
        }

        var list = json(owner.get(WORK + VERSIONS + "?limit=100"), 200).path("items");
        assertThat(list.size()).isEqualTo(30);
        assertThat(list.get(0).path("preview").asString()).isEqualTo("Versión 31");
        assertThat(list.get(29).path("preview").asString()).isEqualTo("Versión 2");
        assertThat(exists(first)).isFalse();
        json(owner.get(WORK + VERSIONS + "/" + first), 404);
    }

    private void age(String versionId, Instant savedAt) {
        assertThat(jdbc.update(
                        "UPDATE note_version SET saved_at=? WHERE id=?",
                        OffsetDateTime.ofInstant(savedAt, ZoneOffset.UTC),
                        UUID.fromString(versionId)))
                .isEqualTo(1);
    }

    private boolean exists(String versionId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM note_version WHERE id=?)", Boolean.class, UUID.fromString(versionId)));
    }
}
