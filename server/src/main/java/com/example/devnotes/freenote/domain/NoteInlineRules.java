package com.example.devnotes.freenote.domain;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Iterator;
import java.util.function.Function;

/** The link and reference rules shared by daily and free note documents. */
public final class NoteInlineRules {
    private static final int MAX_HREF_LENGTH = 2048;

    private NoteInlineRules() {}

    public static int validateLink(JsonNode mark, Function<String, ? extends RuntimeException> invalid) {
        // Validate no extra keys in mark
        Iterator<String> markKeys = mark.fieldNames();
        while (markKeys.hasNext()) {
            String key = markKeys.next();
            if (!"type".equals(key) && !"attrs".equals(key)) {
                throw invalid.apply("Unexpected field in mark");
            }
        }
        // Validate attrs
        JsonNode attrs = mark.get("attrs");
        if (attrs == null || !attrs.isObject()) {
            throw invalid.apply("Link must have attrs object");
        }
        Iterator<String> attrKeys = attrs.fieldNames();
        while (attrKeys.hasNext()) {
            String key = attrKeys.next();
            if (!"href".equals(key)) {
                throw invalid.apply("Unexpected attribute in link");
            }
        }
        JsonNode hrefNode = attrs.get("href");
        if (hrefNode == null || !hrefNode.isTextual()) {
            throw invalid.apply("Link href must be a string");
        }
        String href = hrefNode.asText();
        if (href.length() > MAX_HREF_LENGTH) {
            throw invalid.apply("Link URL exceeds maximum length");
        }
        validateHref(href, invalid);
        return href.length();
    }

    private static void validateHref(String href, Function<String, ? extends RuntimeException> invalid) {
        URI uri;
        try {
            uri = new URI(href);
        } catch (URISyntaxException e) {
            throw invalid.apply("Link URL is not valid");
        }
        String scheme = uri.getScheme();
        if (scheme == null || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))) {
            throw invalid.apply("Link URL must use HTTP or HTTPS");
        }
        String host = uri.getHost();
        if (host == null || host.isEmpty()) {
            throw invalid.apply("Link URL must have a host");
        }
        if (uri.getUserInfo() != null) {
            throw invalid.apply("Link URL must not contain credentials");
        }
        for (int i = 0; i < href.length(); i++) {
            char c = href.charAt(i);
            if (c <= 0x1F || c == 0x7F || c == ' ') {
                throw invalid.apply("Link URL must not contain spaces or control characters");
            }
        }
    }

    public static void validateReference(JsonNode node, Function<String, ? extends RuntimeException> invalid) {
        // Only "type" and "attrs" allowed
        Iterator<String> keys = node.fieldNames();
        while (keys.hasNext()) {
            String key = keys.next();
            if (!"type".equals(key) && !"attrs".equals(key)) {
                throw invalid.apply("Unexpected field in reference atom");
            }
        }
        // attrs must be present and an object
        JsonNode attrs = node.get("attrs");
        if (attrs == null || !attrs.isObject()) {
            throw invalid.apply("Reference must have attrs object");
        }
        // attrs must have exactly one key: "id"
        Iterator<String> attrKeys = attrs.fieldNames();
        while (attrKeys.hasNext()) {
            String key = attrKeys.next();
            if (!"id".equals(key)) {
                throw invalid.apply("Unexpected attribute in reference");
            }
        }
        // id must be a canonical lowercase UUID
        JsonNode idNode = attrs.get("id");
        if (idNode == null || !idNode.isTextual()) {
            throw invalid.apply("Reference id must be a string");
        }
        String id = idNode.asText();
        if (!isValidCanonicalUuid(id)) {
            throw invalid.apply("Reference id must be a valid UUID");
        }
        // Reference must not have content or marks
        if (node.has("content")) {
            throw invalid.apply("Reference must not have content");
        }
        if (node.has("marks")) {
            throw invalid.apply("Reference must not have marks");
        }
    }

    private static boolean isValidCanonicalUuid(String id) {
        if (id.length() != 36) {
            return false;
        }
        // Check format: 8-4-4-4-12 hex digits with dashes
        if (id.charAt(8) != '-' || id.charAt(13) != '-' || id.charAt(18) != '-' || id.charAt(23) != '-') {
            return false;
        }
        // Check all other chars are lowercase hex
        for (int i = 0; i < id.length(); i++) {
            if (i == 8 || i == 13 || i == 18 || i == 23) {
                continue; // dashes are already checked
            }
            char c = id.charAt(i);
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) {
                return false;
            }
        }
        return true;
    }
}
