package com.example.devnotes.freenote.version;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.devnotes.TestcontainersConfiguration;
import com.example.devnotes.security.OidcHttpBrowser;
import com.example.devnotes.security.OidcHttpProvider;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ActiveProfiles("test")
@DirtiesContext
@Import({TestcontainersConfiguration.class, NoteVersionHttpFixture.FixedClock.class})
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "APP_PUBLIC_URL=http://127.0.0.1:5173")
abstract class NoteVersionHttpFixture {
    static final String WORK = "/api/spaces/work";
    static final String PERSONAL = "/api/spaces/personal";
    static final String NOTES = "/free-notes";
    static final String VERSIONS = "/note-versions";
    static final Instant NOW = Instant.parse("2026-11-28T16:00:00Z");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    abstract OidcHttpProvider provider();

    @AfterEach
    void cleanup() {
        jdbc.update(
                "DELETE FROM free_note_creation_receipt WHERE owner_id IN (SELECT id FROM app_user WHERE issuer=?)",
                provider().issuer());
        jdbc.update(
                "DELETE FROM free_note WHERE owner_id IN (SELECT id FROM app_user WHERE issuer=?)",
                provider().issuer());
        jdbc.update("DELETE FROM app_user WHERE issuer=?", provider().issuer());
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class FixedClock {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    OidcHttpBrowser login() throws Exception {
        var actor = new OidcHttpBrowser(port);
        assertThat(actor.callback(actor.authorize(actor.start())).statusCode()).isEqualTo(302);
        assertThat(actor.get("/api/v1/auth/csrf").statusCode()).isEqualTo(204);
        return actor;
    }

    static String id() {
        return UuidVersion7Strategy.INSTANCE.generateUuid(null).toString();
    }

    static JsonNode document(String text) {
        return JSON.valueToTree(Map.of(
                "type",
                "doc",
                "content",
                List.of(Map.of("type", "paragraph", "content", List.of(Map.of("type", "text", "text", text))))));
    }

    static String create(OidcHttpBrowser actor, String space, String text) throws Exception {
        return json(
                        write(
                                actor,
                                space + NOTES,
                                "POST",
                                Map.of("attemptId", id(), "title", "Nota de prueba", "document", document(text))),
                        201)
                .path("id")
                .asString();
    }

    static JsonNode update(OidcHttpBrowser actor, String note, long revision, String text) throws Exception {
        return json(
                write(
                        actor,
                        note,
                        "PUT",
                        Map.of("expectedRevision", revision, "title", "Título vigente", "document", document(text))),
                200);
    }

    static HttpResponse<String> version(OidcHttpBrowser actor, String path, long revision) throws Exception {
        return write(actor, path, "POST", Map.of("expectedRevision", revision));
    }

    static HttpResponse<String> write(OidcHttpBrowser actor, String path, String method, Map<String, ?> body)
            throws Exception {
        return actor.request(
                path,
                method,
                Map.of("Content-Type", "application/json", "X-XSRF-TOKEN", actor.cookie("XSRF-TOKEN")),
                body == null ? "" : JSON.writeValueAsString(body));
    }

    static JsonNode json(HttpResponse<String> response, int status) {
        assertThat(response.statusCode()).as("HTTP status").isEqualTo(status);
        assertThat(response.headers().firstValue("Cache-Control"))
                .hasValueSatisfying(value -> assertThat(value).contains("no-store"));
        if (status >= 400) {
            assertThat(response.headers().firstValue("Content-Type"))
                    .hasValueSatisfying(value -> assertThat(value).startsWith("application/problem+json"));
        }
        return JSON.readTree(response.body());
    }
}
