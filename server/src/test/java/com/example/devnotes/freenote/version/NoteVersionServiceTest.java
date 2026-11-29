package com.example.devnotes.freenote.version;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.example.devnotes.freenote.domain.FreeNoteDocument;
import com.example.devnotes.freenote.version.NoteVersionRepository.Position;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class NoteVersionServiceTest {
    private static final UUID ID = UUID.fromString("0193a0f2-7c1e-7b3a-9d2f-1a2b3c4d5e6f");

    @Test
    void previewsFirstNonBlankTextInDocumentOrderAndTruncatesAtACodePoint() {
        String longText = "á".repeat(119) + "🧪final";
        var document = FreeNoteDocument.read("""
                {"type":"doc","content":[
                  {"type":"paragraph","content":[{"type":"text","text":"   "}]},
                  {"type":"separator","attrs":{"width":25}},
                  {"type":"bulletList","content":[{"type":"listItem","content":[
                    {"type":"paragraph","content":[{"type":"text","text":"%s"}]}]}]},
                  {"type":"paragraph","content":[{"type":"text","text":"Después"}]}
                ]}
                """.formatted(longText));
        assertThat(NoteVersionService.preview(document)).isEqualTo("á".repeat(119) + "🧪");
        assertThat(NoteVersionService.preview(
                        FreeNoteDocument.read("{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\"}]}")))
                .isEqualTo("(vacía)");
    }

    @Test
    void comparesCanonicalJsonWithoutIgnoringArrayOrderOrContent() {
        String first = """
                {"type":"doc","content":[{"type":"paragraph"},
                  {"type":"paragraph","content":[{"type":"text","text":"Original"}]}]}
                """;
        String reorderedKeys = """
                {"content":[{"type":"paragraph"},
                  {"content":[{"text":"Original","type":"text"}],"type":"paragraph"}],"type":"doc"}
                """;
        String reorderedBlocks = """
                {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Original"}]},
                  {"type":"paragraph"}]}
                """;
        assertThat(NoteVersionService.sameDocument(first, reorderedKeys)).isTrue();
        assertThat(NoteVersionService.sameDocument(first, reorderedBlocks)).isFalse();
        assertThat(NoteVersionService.sameDocument(first, reorderedKeys.replace("Original", "Editada")))
                .isFalse();
    }

    @Test
    void encodesTheDatabaseOrderTupleAndRejectsInvalidCursors() {
        var position = new Position(Instant.parse("2026-11-28T21:05:00.123456Z"), ID);
        String cursor = NoteVersionService.encodeCursor(position);
        assertThat(new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8))
                .isEqualTo(position.savedAt() + "|" + ID);
        assertThat(NoteVersionService.decodeCursor(cursor)).isEqualTo(position);
        assertThat(NoteVersionService.decodeCursor(null)).isNull();

        for (String invalid : new String[] {
            "!",
            "",
            "A".repeat(101),
            base64("2026-invalid|" + ID),
            base64(position.savedAt() + "|" + UUID.randomUUID()),
            base64(position.savedAt() + "|" + ID + "|extra")
        }) {
            assertThatIllegalArgumentException().isThrownBy(() -> NoteVersionService.decodeCursor(invalid));
        }
    }

    private static String base64(String value) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }
}
