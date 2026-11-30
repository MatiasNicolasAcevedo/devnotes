package com.example.devnotes.freenote;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.example.devnotes.freenote.application.FreeNoteService;
import com.example.devnotes.freenote.domain.FreeNoteDocument;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class FreeNoteDocumentTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String REFERENCE = """
            {"type":"reference","attrs":{"id":"01900000-0000-7000-8000-000000000101"}}
            """;

    static JsonNode unifiedDocument() throws Exception {
        var formatted = """
                {"type":"text","text":"Detalle","marks":[
                  {"type":"bold"},{"type":"link","attrs":{"href":"https://example.test/path"}}]}
                """;
        return readBlocks("""
                {"type":"heading","attrs":{"level":3},"content":[%1$s]},
                {"type":"paragraph","content":[%1$s,%2$s]},
                {"type":"separator","attrs":{"width":75}},
                {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[%2$s]}]}]},
                {"type":"orderedList","attrs":{"start":2},"content":[{"type":"listItem","content":[{"type":"paragraph","content":[%1$s]}]}]},
                {"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph"}]}]},
                {"type":"codeBlock","attrs":{"language":"sql"},"content":[{"type":"text","text":"SELECT 1"}]}
                """.formatted(formatted, REFERENCE));
    }

    @Test
    void preservesTheUnifiedDocument() throws Exception {
        var unified = unifiedDocument();
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(unified))).isEqualTo(unified);
    }

    @ParameterizedTest
    @ValueSource(ints = {25, 50, 75, 100})
    void acceptsDailyFixturesWithoutTransformingThem(int width) throws Exception {
        var daily = readBlocks("""
                {"type":"paragraph","content":[
                  {"type":"text","text":"1279","marks":[{"type":"link","attrs":{"href":"https://jira.ejemplo.test/browse/ABC-1279"}}]},
                  %s,{"type":"text","text":"empty marks","marks":[]}]},
                {"type":"separator","attrs":{"width":%d}},
                {"type":"paragraph"},
                {"type":"paragraph","content":[]}
                """.formatted(REFERENCE, width));
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(daily))).isEqualTo(daily);
    }

    @Test
    void rejectsADailyDocumentAboveTheUnifiedByteLimit() throws Exception {
        var text = JSON.createObjectNode()
                .put("type", "text")
                .put("text", Character.toString(1).repeat(25));
        text.putArray("marks")
                .addObject()
                .put("type", "link")
                .putObject("attrs")
                .put("href", "https://example.test/aaaa");
        var daily = JSON.createObjectNode().put("type", "doc");
        var blocks = daily.putArray("content");
        for (int index = 0; index < 2_000; index++) {
            blocks.addObject()
                    .put("type", "paragraph")
                    .putArray("content")
                    .add(text)
                    .add(text);
        }

        assertThat(JSON.writeValueAsBytes(daily)).hasSize(1_054_026);
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(daily))
                .withMessageContaining("1 MiB");
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"unknown"}
        """, """
        {"type":"separator","attrs":{"width":30}}
        """, """
        {"type":"heading","attrs":{"level":2},"content":[{"type":"reference","attrs":{"id":"01900000-0000-7000-8000-000000000101"}}]}
        """, """
        {"type":"orderedList","attrs":{"start":0},"content":[{"type":"listItem","content":[{"type":"paragraph"}]}]}
        """, """
        {"type":"orderedList","attrs":{"start":1.5},"content":[{"type":"listItem","content":[{"type":"paragraph"}]}]}
        """})
    void rejectsInvalidUnifiedBlocks(String block) throws Exception {
        var invalid = readBlocks(block);
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(invalid));
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "javascript:alert(1)",
                "/relative",
                "https://user@example.test",
                "https://@example.test",
                "https:///path",
                "https://example.test/a%zz",
                "https://bad_host.test"
            })
    void rejectsInvalidLinks(String href) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(links(href, 1, "")))
                .withMessageContaining("Link URL");
    }

    @ParameterizedTest
    @ValueSource(strings = {"HTTP://example.test:99999/año", "https://[::ffff:001.2.3.4]/", "https://[fe80::1%eth0]/"})
    void preservesValidLinksWithoutNormalizingThem(String href) {
        var document = links(href, 1, "");
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(document))).isEqualTo(document);
    }

    @Test
    void preservesTextAndEmptyParagraphsWithStableObjectKeyOrder() throws Exception {
        var first = JSON.readTree("""
                {"type":"doc","content":[{"type":"paragraph"},{"type":"paragraph","content":[]},
                {"type":"paragraph","content":[{"type":"text","text":"  🧪\\t\\r\\n  "}]}]}
                """);
        var reordered = JSON.readTree("""
                {"content":[{"type":"paragraph"},{"content":[],"type":"paragraph"},
                {"content":[{"text":"  🧪\\t\\r\\n  ","type":"text"}],"type":"paragraph"}],"type":"doc"}
                """);
        assertThat(FreeNoteDocument.validate(first)).isEqualTo(FreeNoteDocument.validate(reordered));
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(first))).isEqualTo(first);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "null",
                "[]",
                "{\"type\":\"doc\"}",
                "{\"type\":\"doc\",\"content\":[]}",
                "{\"type\":\"doc\",\"attrs\":{},\"content\":[{\"type\":\"paragraph\"}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"heading\"}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":null}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"attrs\":{}}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"paragraph\"}]}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":2}]}]}",
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"\"}]}]}"
            })
    void rejectsUnknownOrMalformedNodes(String input) throws Exception {
        JsonNode invalid = JSON.readTree(input);
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(invalid));
    }

    @Test
    void preservesSimpleLists() throws Exception {
        var lists = JSON.readTree("""
                {"type":"doc","content":[
                  {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"}]}]},
                  {"type":"orderedList","attrs":{"start":1},"content":[
                    {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Primero"}]}]}]},
                  {"type":"taskList","content":[
                    {"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph"}]},
                    {"type":"taskItem","attrs":{"checked":false},"content":[{"type":"paragraph"}]}]}
                ]}
                """);
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(lists))).isEqualTo(lists);
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3})
    void preservesHeadingsAndBold(int level) throws Exception {
        var bold = """
                {"type":"paragraph","content":[{"type":"text","text":"Detalle","marks":[{"type":"bold"}]}]}
                """;
        var heading = """
                {"type":"heading","attrs":{"level":%d},"content":[{"type":"text","text":"Sección","marks":[{"type":"bold"}]}]}
                """.formatted(level);
        var list = """
                {"type":"bulletList","content":[{"type":"listItem","content":[%s]}]}
                """.formatted(bold);
        var formatted = readBlocks(heading + "," + bold + "," + list);
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(formatted))).isEqualTo(formatted);
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"heading","attrs":{"level":4}}
        """, """
        {"type":"heading","attrs":{"level":"2"}}
        """, """
        {"type":"heading","attrs":{"level":1.5}}
        """, """
        {"type":"heading","attrs":{"level":2,"extra":true}}
        """, """
        {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"a","marks":[{"type":"italic"}]}]}
        """, """
        {"type":"paragraph","content":[{"type":"text","text":"a","marks":[{"type":"bold","attrs":{}}]}]}
        """, """
        {"type":"paragraph","content":[{"type":"text","text":"a","marks":[{"type":"bold"},{"type":"bold"}]}]}
        """, """
        {"type":"codeBlock","attrs":{"language":"text"},"content":[{"type":"text","text":"a","marks":[{"type":"bold"}]}]}
        """, """
        {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"heading","attrs":{"level":2}}]}]}
        """})
    void rejectsInvalidFormatting(String block) throws Exception {
        var invalid = readBlocks(block);
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(invalid));
    }

    private static JsonNode readBlocks(String blocks) throws Exception {
        return JSON.readTree("{\"type\":\"doc\",\"content\":[" + blocks + "]}");
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":"true"},"content":[{"type":"paragraph"}]}]}
        """, """
        {"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":true,"extra":0},"content":[{"type":"paragraph"}]}]}
        """, """
        {"type":"bulletList","content":[{"type":"taskItem","content":[{"type":"paragraph"}]}]}
        """, """
        {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"},{"type":"paragraph"}]}]}
        """, """
        {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"bulletList","content":[
          {"type":"listItem","content":[{"type":"paragraph"}]}]}]}]}
        """, """
        {"type":"orderedList","content":[]}
        """})
    void rejectsMalformedListBlocks(String block) throws Exception {
        var invalid = JSON.readTree("{\"type\":\"doc\",\"content\":[" + block + "]}");
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(invalid));
    }

    @Test
    void enforcesCodePointLimitAcrossTextNodesAndRejectsInvalidUnicode() {
        FreeNoteDocument.validate(document("🧪".repeat(99_999), "🧪"));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(document("🧪".repeat(100_000), "a")))
                .withMessageContaining("100000 code points");
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(document("\u0000")));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(document("\ud800")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"json", "sql", "text"})
    void preservesCodeExactly(String language) throws Exception {
        var code = JSON.readTree("""
                {"type":"doc","content":[{"type":"codeBlock","attrs":{"language":"%s"},
                  "content":[{"type":"text","text":"\\n  incompleto\\t\\r\\n  "}]}]}
                """.formatted(language));
        assertThat(FreeNoteDocument.read(FreeNoteDocument.validate(code))).isEqualTo(code);
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"codeBlock"}
        """, """
        {"type":"codeBlock","attrs":{"language":"javascript"}}
        """, """
        {"type":"codeBlock","attrs":{"language":null}}
        """, """
        {"type":"codeBlock","attrs":{"language":"text","extra":0}}
        """, """
        {"type":"codeBlock","attrs":{"language":"sql"},"content":[{"type":"paragraph"}]}
        """, """
        {"type":"codeBlock","attrs":{"language":"text"},"content":[{"type":"text","text":"hi","marks":[]}]}
        """, """
        {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"codeBlock","attrs":{"language":"text"}}]}]}
        """})
    void rejectsMalformedCodeBlocks(String block) throws Exception {
        var invalid = JSON.readTree("{\"type\":\"doc\",\"content\":[" + block + "]}");
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(invalid));
    }

    @Test
    void enforcesCompactUtf8ByteLimitIndependentlyOfTextLength() {
        var exact = documentAtByteLimit(0);
        assertThat(FreeNoteDocument.validate(exact).getBytes(StandardCharsets.UTF_8))
                .hasSize(1024 * 1024);
        var excessive = documentAtByteLimit(1);
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(excessive))
                .withMessageContaining("1 MiB");
    }

    static JsonNode documentAtByteLimit(int extraBytes) {
        var doc = JSON.createObjectNode().put("type", "doc");
        var inline =
                doc.putArray("content").addObject().put("type", "paragraph").putArray("content");
        for (int index = 0; index < 34_000; index++) {
            inline.addObject().put("type", "text").put("text", "🧪");
        }
        var tail = inline.addObject().put("type", "text").put("text", "");
        int bytes = doc.toString().getBytes(StandardCharsets.UTF_8).length;
        tail.put("text", "a".repeat(1024 * 1024 - bytes + extraBytes));
        return doc;
    }

    @Test
    void enforcesTheTopLevelBlockLimit() {
        FreeNoteDocument.validate(paragraphs(2000));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(paragraphs(2001)))
                .withMessageContaining("2000 blocks");
    }

    static JsonNode paragraphs(int size) {
        var doc = JSON.createObjectNode().put("type", "doc");
        var content = doc.putArray("content");
        for (int index = 0; index < size; index++) {
            content.addObject().put("type", "paragraph");
        }
        return doc;
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"reference"}
        """, """
        {"type":"reference","attrs":{}}
        """, """
        {"type":"reference","attrs":{"id":null}}
        """, """
        {"type":"reference","attrs":{"id":42}}
        """, """
        {"type":"reference","attrs":{"id":"01900000000070008000000000000101"}}
        """, """
        {"type":"reference","attrs":{"id":"01900000-0000-7000-8000-000000000101","title":"Extra"}}
        """, """
        {"type":"reference","attrs":{"id":"01900000-0000-7000-8000-000000000101"},"marks":[]}
        """, """
        {"type":"reference","attrs":{"id":"01900000-0000-7000-8000-000000000101"},"content":[]}
        """})
    void rejectsMalformedReferenceAtoms(String inline) throws Exception {
        var document = readBlocks("""
                {"type":"paragraph","content":[%s]}
                """.formatted(inline));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(document));
    }

    @ParameterizedTest
    @ValueSource(strings = {"""
        {"type":"link"}
        """, """
        {"type":"link","attrs":{}}
        """, """
        {"type":"link","attrs":{"href":42}}
        """, """
        {"type":"link","attrs":{"href":"https://example.test","title":"Extra"}}
        """, """
        {"type":"link","attrs":{"href":"https://example.test"},"extra":true}
        """})
    void rejectsMalformedLinkMarks(String mark) throws Exception {
        var document = readBlocks("""
                {"type":"paragraph","content":[{"type":"text","text":"Link","marks":[%s]}]}
                """.formatted(mark));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteDocument.validate(document));
    }

    @Test
    void enforcesTheReferenceLimitAcrossBlocks() throws Exception {
        FreeNoteDocument.validate(references(100));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(references(101)))
                .withMessageContaining("Too many reference atoms");
    }

    static JsonNode references(int count) throws Exception {
        String paragraph = "{\"type\":\"paragraph\",\"content\":[" + REFERENCE + "]}";
        return readBlocks(String.join(",", java.util.Collections.nCopies(count, paragraph)));
    }

    @Test
    void enforcesIndividualAndSharedHrefLimits() {
        String href = "https://example.test/" + "a".repeat(2027);
        String tail = "https://example.test/" + "b".repeat(1675);
        FreeNoteDocument.validate(links(href, 48, tail));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(links(href + "a", 1, "")))
                .withMessageContaining("Link URL exceeds maximum length");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> FreeNoteDocument.validate(links(href, 48, tail + "b")))
                .withMessageContaining("Link URLs exceed maximum total length");
    }

    static JsonNode links(String repeated, int count, String tail) {
        var doc = JSON.createObjectNode().put("type", "doc");
        var inline =
                doc.putArray("content").addObject().put("type", "paragraph").putArray("content");
        for (int index = 0; index < count; index++) {
            inline.addObject()
                    .put("type", "text")
                    .put("text", "link")
                    .putArray("marks")
                    .addObject()
                    .put("type", "link")
                    .putObject("attrs")
                    .put("href", repeated);
        }
        if (!tail.isEmpty()) {
            inline.addObject()
                    .put("type", "text")
                    .put("text", "link")
                    .putArray("marks")
                    .addObject()
                    .put("type", "link")
                    .putObject("attrs")
                    .put("href", tail);
        }
        return doc;
    }

    @Test
    void trimsUnicodeWhitespaceAndValidatesTitleInCodePoints() {
        assertThat(FreeNoteService.validateTitle(" \u00a0" + "🧪".repeat(160) + "\u0085\u3000"))
                .isEqualTo("🧪".repeat(160));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteService.validateTitle("\u00a0\u3000"));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteService.validateTitle("🧪".repeat(161)));
        assertThatIllegalArgumentException().isThrownBy(() -> FreeNoteService.validateTitle("a\u0000b"));
    }

    static JsonNode document(String... text) {
        var doc = JSON.createObjectNode().put("type", "doc");
        var inline =
                doc.putArray("content").addObject().put("type", "paragraph").putArray("content");
        for (String part : text) {
            inline.addObject().put("type", "text").put("text", part);
        }
        return doc;
    }
}
