package com.example.devnotes.portability.xlsx;

import com.example.devnotes.shared.space.PrivateSpace;
import java.util.List;

/** Constants of the {@code devnotes-xlsx} format: version 5. */
public final class XlsxFormat {

    static final String FORMAT = "devnotes-xlsx";
    /** Version written by the exporter. */
    static final String VERSION = "5";

    static final String NOTICE = "Respaldo de DevNotes. La importación usa solo la columna dato_json; no editar.";

    static final String SHEET_META = "devnotes";
    static final String SHEET_REFERENCES = "referencias";
    static final String SHEET_VOICE = "voz";
    static final String SHEET_IMAGE_TEXTS = "imagen_textos";
    static final String SHEET_NOTES = "notas";
    static final List<String> SHEETS =
            List.of(SHEET_META, SHEET_REFERENCES, SHEET_VOICE, SHEET_IMAGE_TEXTS, SHEET_NOTES);

    static final String KEY_FORMAT = "formato";
    static final String KEY_VERSION = "version";
    static final String KEY_EXPORTED = "exportado_utc";
    static final String KEY_NOTICE = "aviso";
    static final String COLUMN_SPACE = "espacio";
    static final List<String> HEADER_REFERENCES = List.of(
            "clave",
            "parte",
            "partes",
            "dato_json",
            "titulo",
            "descripcion",
            "creada_utc",
            "actualizada_utc",
            COLUMN_SPACE);
    static final List<String> HEADER_VOICE =
            List.of("clave", "parte", "partes", "dato_json", "texto", "creada_utc", "actualizada_utc", COLUMN_SPACE);

    static final List<String> HEADER_IMAGE_TEXTS =
            List.of("clave", "parte", "partes", "dato_json", "texto", "creada_utc", COLUMN_SPACE);

    static final List<String> META_KEYS = List.of(
            KEY_FORMAT,
            KEY_VERSION,
            KEY_EXPORTED,
            SHEET_REFERENCES,
            SHEET_VOICE,
            SHEET_IMAGE_TEXTS,
            SHEET_NOTES,
            KEY_NOTICE);

    static final List<String> HEADER_NOTES = List.of(
            "clave", "parte", "partes", "dato_json", "titulo", "texto", "creada_utc", "actualizada_utc", COLUMN_SPACE);

    static final int COLUMN_KEY = 0;
    static final int COLUMN_PART = 1;
    static final int COLUMN_PARTS = 2;
    static final int COLUMN_JSON = 3;

    /** Maximum UTF-16 units per {@code dato_json} fragment and per readable {@code texto} cell. */
    static final int FRAGMENT_UNITS = 30_000;

    public static final int MAX_RECORDS = 10_000;
    public static final long MAX_COMPRESSED_BYTES = 10L * 1024 * 1024;
    static final int MAX_ZIP_ENTRIES = 64;
    static final long MAX_UNCOMPRESSED_BYTES = 64L * 1024 * 1024;

    private XlsxFormat() {}

    /** Readable value of the {@link #COLUMN_SPACE} cell. */
    static String spaceLabel(PrivateSpace space) {
        return switch (space) {
            case WORK -> "Trabajo";
            case PERSONAL -> "Personal";
        };
    }
}
