package com.example.devnotes.portability.xlsx;

import com.example.devnotes.shared.space.PrivateSpace;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record PortabilityRecords(
        List<ReferenceRecord> references,
        List<VoiceNoteRecord> voiceNotes,
        List<ImageTextRecord> imageTexts,
        List<FreeNoteRecord> freeNotes) {

    public PortabilityRecords {
        references = List.copyOf(references);
        voiceNotes = List.copyOf(voiceNotes);
        imageTexts = List.copyOf(imageTexts);
        freeNotes = List.copyOf(freeNotes);
    }

    public record FreeNoteRecord(
            PrivateSpace space, UUID id, String title, JsonNode document, Instant createdAt, Instant updatedAt) {
        public FreeNoteRecord {
            Objects.requireNonNull(space);
            Objects.requireNonNull(id);
            Objects.requireNonNull(title);
            document = Objects.requireNonNull(document).deepCopy();
            Objects.requireNonNull(createdAt);
            Objects.requireNonNull(updatedAt);
        }

        @Override
        public JsonNode document() {
            return document.deepCopy();
        }
    }

    public record ImageTextRecord(PrivateSpace space, UUID id, String text, Instant createdAt) {
        public ImageTextRecord {
            Objects.requireNonNull(space);
            Objects.requireNonNull(id);
            Objects.requireNonNull(text);
            Objects.requireNonNull(createdAt);
        }
    }

    public static PortabilityRecords empty() {
        return new PortabilityRecords(List.of(), List.of(), List.of(), List.of());
    }

    public record ReferenceRecord(
            PrivateSpace space, UUID id, String title, String description, Instant createdAt, Instant updatedAt) {
        public ReferenceRecord {
            Objects.requireNonNull(space);
            Objects.requireNonNull(id);
            Objects.requireNonNull(title);
            Objects.requireNonNull(description);
            Objects.requireNonNull(createdAt);
            Objects.requireNonNull(updatedAt);
        }
    }

    public record VoiceNoteRecord(PrivateSpace space, UUID id, String text, Instant createdAt, Instant updatedAt) {
        public VoiceNoteRecord {
            Objects.requireNonNull(space);
            Objects.requireNonNull(id);
            Objects.requireNonNull(text);
            Objects.requireNonNull(createdAt);
            Objects.requireNonNull(updatedAt);
        }
    }
}
