package com.example.devnotes.freenote.domain;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.cfg.JsonNodeFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/** The ProseMirror document accepted by the free-note storage and codec. */
public final class FreeNoteDocument {
    private static final int MAX_BLOCKS = 2000;
    private static final int MAX_TEXT_POINTS = 100_000;
    private static final int MAX_REFERENCES = 100;
    private static final int MAX_HREF_TOTAL = 100_000;
    private static final int MAX_JSON_BYTES = 1024 * 1024;
    private static final Set<String> BLOCK_FIELDS = Set.of("type", "content");
    private static final Set<String> ATTRIBUTED_BLOCK_FIELDS = Set.of("type", "content", "attrs");
    private static final Set<String> ATOM_FIELDS = Set.of("type", "attrs");
    private static final Set<String> TEXT_FIELDS = Set.of("type", "text");
    private static final Set<String> MARKED_TEXT_FIELDS = Set.of("type", "text", "marks");
    private static final Set<String> MARK_FIELDS = Set.of("type");
    private static final Set<Integer> SEPARATOR_WIDTHS = Set.of(25, 50, 75, 100);
    private static final Set<String> CODE_LANGUAGES = Set.of("json", "sql", "text");
    private static final JsonMapper MAPPER =
            JsonMapper.builder().enable(JsonNodeFeature.WRITE_PROPERTIES_SORTED).build();

    private FreeNoteDocument() {}

    public static String validate(JsonNode document) {
        requireNode(document, "doc", BLOCK_FIELDS);
        JsonNode blocks = requireContent(document);
        if (blocks.size() > MAX_BLOCKS) {
            throw new IllegalArgumentException("Free note document exceeds " + MAX_BLOCKS + " blocks");
        }
        var limits = new DocumentLimits();
        for (JsonNode block : blocks) {
            switch (block.path("type").asText()) {
                case "paragraph" -> validateParagraph(block, limits);
                case "bulletList" -> validateList(block, "bulletList", "listItem", limits);
                case "orderedList" -> validateList(block, "orderedList", "listItem", limits);
                case "taskList" -> validateList(block, "taskList", "taskItem", limits);
                case "codeBlock" -> validateCode(block, limits);
                case "heading" -> validateHeading(block, limits);
                case "separator" -> validateSeparator(block);
                default -> throw new IllegalArgumentException("Unsupported node in free note document");
            }
        }
        try {
            String encoded = MAPPER.writeValueAsString(document);
            if (encoded.getBytes(StandardCharsets.UTF_8).length > MAX_JSON_BYTES) {
                throw new IllegalArgumentException("Free note document exceeds 1 MiB");
            }
            return encoded;
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Invalid free note document", e);
        }
    }

    private static void validateList(JsonNode list, String type, String itemType, DocumentLimits limits) {
        boolean ordered = "orderedList".equals(type);
        requireNode(list, type, ordered ? ATTRIBUTED_BLOCK_FIELDS : BLOCK_FIELDS);
        if (ordered && list.has("attrs")) {
            JsonNode start = requireAttribute(list, "start");
            if (!start.isNumber()
                    || start.decimalValue().compareTo(BigDecimal.ONE) < 0
                    || start.decimalValue().stripTrailingZeros().scale() > 0) {
                throw new IllegalArgumentException("Ordered free note lists require a positive integer start");
            }
        }
        boolean task = "taskItem".equals(itemType);
        for (JsonNode item : requireContent(list)) {
            requireNode(item, itemType, task ? ATTRIBUTED_BLOCK_FIELDS : BLOCK_FIELDS);
            if (task && item.has("attrs") && !requireAttribute(item, "checked").isBoolean()) {
                throw new IllegalArgumentException("Free note checkboxes require a boolean checked state");
            }
            JsonNode content = requireContent(item);
            if (content.size() != 1) {
                throw new IllegalArgumentException("A free note list item must contain exactly one paragraph");
            }
            validateParagraph(content.get(0), limits);
        }
    }

    private static void validateParagraph(JsonNode paragraph, DocumentLimits limits) {
        requireNode(paragraph, "paragraph", BLOCK_FIELDS);
        validateInline(paragraph, MARKED_TEXT_FIELDS, true, limits);
    }

    private static void validateHeading(JsonNode heading, DocumentLimits limits) {
        requireNode(heading, "heading", ATTRIBUTED_BLOCK_FIELDS);
        JsonNode level = requireAttribute(heading, "level");
        if (!level.isNumber()
                || level.decimalValue().compareTo(BigDecimal.ONE) < 0
                || level.decimalValue().compareTo(BigDecimal.valueOf(3)) > 0
                || level.decimalValue().stripTrailingZeros().scale() > 0) {
            throw new IllegalArgumentException("Free note headings require a level from 1 to 3");
        }
        validateInline(heading, MARKED_TEXT_FIELDS, false, limits);
    }

    private static void validateCode(JsonNode block, DocumentLimits limits) {
        requireNode(block, "codeBlock", ATTRIBUTED_BLOCK_FIELDS);
        JsonNode language = requireAttribute(block, "language");
        if (!language.isTextual() || !CODE_LANGUAGES.contains(language.textValue())) {
            throw new IllegalArgumentException("Unsupported free note code block language");
        }
        validateInline(block, TEXT_FIELDS, false, limits);
    }

    private static void validateSeparator(JsonNode separator) {
        requireNode(separator, "separator", ATOM_FIELDS);
        JsonNode width = requireAttribute(separator, "width");
        if (!width.isNumber()
                || !SEPARATOR_WIDTHS.contains(width.intValue())
                || width.decimalValue().compareTo(BigDecimal.valueOf(width.intValue())) != 0) {
            throw new IllegalArgumentException("Separator width must be 25, 50, 75, or 100");
        }
    }

    private static void validateInline(
            JsonNode block, Set<String> textFields, boolean allowReferences, DocumentLimits limits) {
        JsonNode content = block.get("content");
        if (content == null) {
            return;
        }
        if (!content.isArray()) {
            throw new IllegalArgumentException("Text block content must be an array");
        }
        for (JsonNode node : content) {
            if (allowReferences && "reference".equals(node.path("type").textValue())) {
                NoteInlineRules.validateReference(node, IllegalArgumentException::new);
                limits.addReference();
                continue;
            }
            requireNode(node, "text", textFields);
            if (node.has("marks")) {
                validateMarks(node.get("marks"), limits);
            }
            String text = node.path("text").textValue();
            if (text == null || text.isEmpty()) {
                throw new IllegalArgumentException("Text nodes must contain a nonempty string");
            }
            requireStorableUnicode(text);
            limits.addText(text);
        }
    }

    private static void validateMarks(JsonNode marks, DocumentLimits limits) {
        if (!marks.isArray() || marks.size() > 2) {
            throw new IllegalArgumentException("Free note text supports at most one bold and one link mark");
        }
        String previous = null;
        for (JsonNode mark : marks) {
            String type = mark.path("type").asText();
            if (type.equals(previous)) {
                throw new IllegalArgumentException("Duplicate mark in free note text");
            }
            switch (type) {
                case "bold" -> requireNode(mark, "bold", MARK_FIELDS);
                case "link" -> {
                    int length = NoteInlineRules.validateLink(mark, IllegalArgumentException::new);
                    requireStorableUnicode(mark.path("attrs").path("href").textValue());
                    limits.addHref(length);
                }
                default -> throw new IllegalArgumentException("Unsupported mark in free note text");
            }
            previous = type;
        }
    }

    private static final class DocumentLimits {
        private int textPoints;
        private int references;
        private int hrefLength;

        void addText(String text) {
            textPoints += text.codePointCount(0, text.length());
            if (textPoints > MAX_TEXT_POINTS) {
                throw new IllegalArgumentException("Free note text exceeds " + MAX_TEXT_POINTS + " code points");
            }
        }

        void addReference() {
            if (++references > MAX_REFERENCES) {
                throw new IllegalArgumentException("Too many reference atoms");
            }
        }

        void addHref(int length) {
            hrefLength += length;
            if (hrefLength > MAX_HREF_TOTAL) {
                throw new IllegalArgumentException("Link URLs exceed maximum total length");
            }
        }
    }

    private static JsonNode requireContent(JsonNode node) {
        JsonNode content = node.path("content");
        if (!content.isArray() || content.isEmpty()) {
            throw new IllegalArgumentException("Free note container must have nonempty content");
        }
        return content;
    }

    private static JsonNode requireAttribute(JsonNode node, String name) {
        JsonNode attrs = node.path("attrs");
        if (!attrs.isObject() || attrs.size() != 1 || !attrs.has(name)) {
            throw new IllegalArgumentException("Unsupported attributes in free note document");
        }
        return attrs.get(name);
    }

    public static JsonNode read(String storedJson) {
        try {
            JsonNode document = MAPPER.readTree(storedJson);
            validate(document);
            return document;
        } catch (JsonProcessingException | IllegalArgumentException e) {
            throw new IllegalStateException("Stored free note document is invalid", e);
        }
    }

    public static void requireStorableUnicode(String value) {
        if (value.indexOf(0) >= 0 || !StandardCharsets.UTF_8.newEncoder().canEncode(value)) {
            throw new IllegalArgumentException("Free notes require valid Unicode without NUL characters");
        }
    }

    private static void requireNode(JsonNode node, String type, Set<String> fields) {
        if (node == null || !node.isObject() || !type.equals(node.path("type").textValue())) {
            throw new IllegalArgumentException("Unsupported node in free note document");
        }
        var names = node.fieldNames();
        while (names.hasNext()) {
            if (!fields.contains(names.next())) {
                throw new IllegalArgumentException("Unsupported property in free note document");
            }
        }
    }
}
