package com.example.devnotes.portability.xlsx;

import static com.example.devnotes.portability.xlsx.XlsxErrorCode.IMPORT_INVALID_FILE;
import static com.example.devnotes.portability.xlsx.XlsxErrorCode.IMPORT_INVALID_RECORD;
import static com.example.devnotes.portability.xlsx.XlsxTestBooks.VOICE_ID;
import static com.example.devnotes.portability.xlsx.XlsxTestBooks.build;
import static com.example.devnotes.portability.xlsx.XlsxTestBooks.sheet;
import static com.example.devnotes.shared.space.PrivateSpace.PERSONAL;
import static com.example.devnotes.shared.space.PrivateSpace.WORK;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.example.devnotes.portability.xlsx.PortabilityRecords.VoiceNoteRecord;
import com.example.devnotes.portability.xlsx.XlsxTestBooks.Formula;
import com.example.devnotes.portability.xlsx.XlsxTestBooks.RawSheet;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.dhatim.fastexcel.reader.ReadableWorkbook;
import org.dhatim.fastexcel.reader.Row;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** XLSX v5 regression tests for the space column, fragmentation and shared workbook limits. */
class XlsxSpacesRoundTripTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Instant T1 = Instant.parse("2026-10-19T12:00:00Z");
    private static final Instant T2 = T1.plusSeconds(1);
    private static final String PAIR = "\uD83D\uDE00";
    private final XlsxWorkbookWriter writer = new XlsxWorkbookWriter();
    private final XlsxWorkbookReader reader = XlsxTestBooks.reader();

    @Test
    void fragmentedPersonalRecordKeepsUnicodeAndShowsItsSpaceOnlyInPartOne() throws IOException {
        String text = ("Línea ñ " + PAIR + " ").repeat(5_000);
        assertThat(text.length()).isGreaterThan(XlsxFormat.FRAGMENT_UNITS);
        PortabilityRecords records = new PortabilityRecords(
                List.of(),
                List.of(new VoiceNoteRecord(
                        PERSONAL, UUID.fromString(VOICE_ID), text.substring(0, 49_998) + PAIR, T1, T2)),
                List.of(),
                List.of(new PortabilityRecords.FreeNoteRecord(
                        PERSONAL, UUID.randomUUID(), "Personal", paragraph(text), T1, T2)));

        byte[] file = write(records);

        assertThat(reader.read(file).records()).isEqualTo(records);
        for (int sheet : new int[] {2, 4}) {
            List<Row> rows = rawRows(file, sheet);
            assertThat(rows).hasSize(3);
            assertThat(rows.get(1).getCell(2).asNumber().intValueExact()).isEqualTo(2);
            assertThat(rows.get(1).getCell(sheet == 2 ? 7 : 8).asString()).isEqualTo("Personal");
            assertThat(rows.get(2).getCellCount()).isEqualTo(4);
        }
    }

    @Test
    void readableSpaceColumnIsNeverRead() {
        List<RawSheet> sheets = XlsxTestBooks.validSheets();
        sheet(sheets, "notas").rows.get(1).addAll(List.of("title", "x", "y", "z", "Personal"));

        assertThat(reader.read(build(sheets)).records().freeNotes().getFirst().space())
                .isEqualTo(WORK);
    }

    @Test
    void formulaInTheSpaceColumnIsRejected() {
        List<RawSheet> sheets = XlsxTestBooks.validSheets();
        sheet(sheets, "voz").rows.get(1).addAll(List.of("t", "c", "a", new Formula("\"Trabajo\"")));

        XlsxCodecException error = reject(sheets);

        assertThat(error.getCode()).isEqualTo(IMPORT_INVALID_RECORD);
        assertThat(error.getSheet()).isEqualTo("voz");
        assertThat(error.getRow()).isEqualTo(2);
    }

    @Test
    void cellBeyondTheSpaceColumnIsRejected() {
        List<RawSheet> sheets = XlsxTestBooks.validSheets();
        sheet(sheets, "voz").rows.get(1).addAll(List.of("t", "c", "a", "Trabajo", "extra"));

        XlsxCodecException error = reject(sheets);

        assertThat(error.getCode()).isEqualTo(IMPORT_INVALID_RECORD);
        assertThat(error.getSheet()).isEqualTo("voz");
        assertThat(error.getRow()).isEqualTo(2);
    }

    @ParameterizedTest(name = "{0} registros")
    @ValueSource(ints = {10_000, 10_001})
    void recordLimitCountsBothSpacesTogether(int count) throws IOException {
        Instant instant = Instant.parse("2026-10-19T12:00:00Z");
        List<VoiceNoteRecord> voice = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            voice.add(new VoiceNoteRecord(
                    i % 2 == 0 ? WORK : PERSONAL,
                    UUID.fromString(String.format("01900000-0000-7000-8000-%012d", i)),
                    "n",
                    instant,
                    instant));
        }
        byte[] file = write(new PortabilityRecords(List.of(), voice, List.of(), List.of()));

        if (count == 10_000) {
            assertThat(reader.read(file).records().voiceNotes()).hasSize(10_000);
        } else {
            XlsxCodecException error = catchThrowableOfType(XlsxCodecException.class, () -> reader.read(file));
            assertThat(error.getCode()).isEqualTo(IMPORT_INVALID_RECORD);
            assertThat(error.getSheet()).isEqualTo("voz");
            assertThat(error.getRow()).isEqualTo(10_002);
        }
    }

    @ParameterizedTest(name = "exceso {0}")
    @ValueSource(ints = {0, 1})
    void v5BookKeepsTheInflatedByteLimit(int excess) {
        // The 10 MiB file size is a transport limit of the controller; the codec owns the 64 MiB inflated one.
        byte[] file = XlsxTestBooks.atByteSize(XlsxTestBooks.validSheets(), false, excess);
        assertThat(file.length).isLessThan(1024 * 1024);

        if (excess == 0) {
            assertThat(reader.read(file).version()).isEqualTo(5);
        } else {
            assertInvalidFile(file);
        }
    }

    @Test
    void v5BookKeepsTheEntryLimitAndTheDoctypeBan() {
        byte[] valid = build(XlsxTestBooks.validSheets());
        Map<String, byte[]> entries = XlsxTestBooks.entries(valid);
        for (int i = entries.size(); i < 65; i++) {
            entries.put("docProps/relleno" + i + ".txt", new byte[] {'x'});
        }
        assertInvalidFile(XlsxTestBooks.zip(entries));

        String workbookXml = new String(XlsxTestBooks.entries(valid).get("xl/workbook.xml"), StandardCharsets.UTF_8)
                .replaceFirst("<workbook", "<!DOCTYPE workbook [<!ENTITY x \"y\">]><workbook");
        assertInvalidFile(XlsxTestBooks.with(valid, "xl/workbook.xml", workbookXml.getBytes(StandardCharsets.UTF_8)));
    }

    private XlsxCodecException reject(List<RawSheet> sheets) {
        byte[] file = build(sheets);
        XlsxCodecException error = catchThrowableOfType(XlsxCodecException.class, () -> reader.read(file));
        assertThat(error).as("the workbook must be rejected").isNotNull();
        assertThat(error.getCause()).isNull();
        return error;
    }

    private void assertInvalidFile(byte[] file) {
        XlsxCodecException error = catchThrowableOfType(XlsxCodecException.class, () -> reader.read(file));
        assertThat(error).as("the file must be rejected").isNotNull();
        assertThat(error.getCode()).isEqualTo(IMPORT_INVALID_FILE);
        assertThat(error.getSheet()).isNull();
        assertThat(error.getRow()).isNull();
    }

    private static List<Row> rawRows(byte[] file, int sheet) throws IOException {
        try (ReadableWorkbook workbook = new ReadableWorkbook(new ByteArrayInputStream(file))) {
            return workbook.getSheet(sheet).orElseThrow().read();
        }
    }

    private static JsonNode paragraph(String text) {
        ObjectNode doc = JSON.createObjectNode();
        doc.put("type", "doc");
        ObjectNode paragraph = doc.putArray("content").addObject();
        paragraph.put("type", "paragraph");
        ObjectNode node = paragraph.putArray("content").addObject();
        node.put("type", "text");
        node.put("text", text);
        return doc;
    }

    private byte[] write(PortabilityRecords records) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writer.write(records, T1, out);
        return out.toByteArray();
    }
}
