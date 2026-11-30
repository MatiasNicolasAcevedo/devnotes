package com.example.devnotes.portability;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;

import com.example.devnotes.TestcontainersConfiguration;
import com.example.devnotes.freenote.application.FreeNoteService;
import com.example.devnotes.imagetext.application.ImageTextService;
import com.example.devnotes.portability.application.ImportAccountNotEmptyException;
import com.example.devnotes.portability.application.PortabilityExportService;
import com.example.devnotes.portability.application.PortabilityImportService;
import com.example.devnotes.portability.application.PortabilityImportService.ImportResult;
import com.example.devnotes.portability.application.PortabilityImportService.SpaceCounts;
import com.example.devnotes.portability.persistence.PortabilityWriteRepository;
import com.example.devnotes.portability.xlsx.PortabilityRecords;
import com.example.devnotes.portability.xlsx.PortabilityRecords.FreeNoteRecord;
import com.example.devnotes.portability.xlsx.PortabilityRecords.ReferenceRecord;
import com.example.devnotes.portability.xlsx.PortabilityRecords.VoiceNoteRecord;
import com.example.devnotes.portability.xlsx.XlsxCodecException;
import com.example.devnotes.portability.xlsx.XlsxErrorCode;
import com.example.devnotes.portability.xlsx.XlsxTestBooks;
import com.example.devnotes.portability.xlsx.XlsxWorkbookReader;
import com.example.devnotes.portability.xlsx.XlsxWorkbookWriter;
import com.example.devnotes.portability.xlsx.XlsxWorkbookWriter.Counts;
import com.example.devnotes.shared.space.PrivateSpace;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;

/** XL-04 at the service boundary: preview, atomic import, empty-account rule and concurrency on PostgreSQL. */
@ActiveProfiles("test")
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class PortabilityImportServiceIT {

    private static final String ISSUER = "https://portability-import.example.invalid";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Instant EXPORTED = Instant.parse("2026-11-10T20:00:00.123456Z");
    private static final List<String> TABLES =
            List.of("reference_item", "free_note", "note_version", "voice_note", "app_user", "image_text");

    private static final UUID REF_ONE = UUID.fromString("01900000-0000-7000-8000-000000000101");
    private static final UUID REF_TWO = UUID.fromString("01900000-0000-7000-8000-000000000102");
    private static final String ORPHAN = "01900000-0000-7000-8000-000000000999";
    private static final UUID VOICE_ONE = UUID.fromString("01900000-0000-7000-8000-000000000201");
    private static final UUID WORK_REF = UUID.fromString("01900000-0000-7000-8000-000000000301");
    private static final UUID PERSONAL_REF = UUID.fromString("01900000-0000-7000-8000-000000000302");
    private static final UUID WORK_VOICE = UUID.fromString("01900000-0000-7000-8000-000000000401");
    private static final UUID PERSONAL_VOICE = UUID.fromString("01900000-0000-7000-8000-000000000402");
    private static final Counts NONE = new Counts(0, 0, 0, 0);
    private static final Counts ONE_EACH = new Counts(1, 1, 0, 1);

    @Autowired
    private PortabilityImportService service;

    @Autowired
    private PortabilityExportService exportService;

    @Autowired
    private XlsxWorkbookWriter writer;

    @Autowired
    private XlsxWorkbookReader reader;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ImageTextService imageTexts;

    @Autowired
    private FreeNoteService freeNotes;

    @Autowired
    private TransactionTemplate transaction;

    @MockitoSpyBean
    private PortabilityWriteRepository writeRepository;

    private UUID owner;

    @BeforeEach
    void createOwner() {
        owner = newOwner();
    }

    @AfterEach
    void cleanup() {
        String owners = "(SELECT id FROM app_user WHERE issuer=?)";
        jdbc.update("DELETE FROM voice_note WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM reference_item WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM image_text_creation_receipt WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM image_text WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM free_note_creation_receipt WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM free_note WHERE owner_id IN " + owners, ISSUER);
        jdbc.update("DELETE FROM app_user WHERE issuer=?", ISSUER);
    }

    private UUID newOwner() {
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO app_user(id,issuer,subject,created_at,updated_at) VALUES (?,?,?,now(),now())",
                id,
                ISSUER,
                id.toString());
        return id;
    }

    private static JsonNode document(String text, String... referenceIds) {
        StringBuilder atoms = new StringBuilder();
        for (String id : referenceIds) {
            atoms.append(",{\"type\":\"reference\",\"attrs\":{\"id\":\"")
                    .append(id)
                    .append("\"}}");
        }
        try {
            return JSON.readTree(
                    "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\""
                            + text + "\"}" + atoms + "]}]}");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static final UUID NOTE_ONE = UUID.fromString("01900000-0000-7000-8000-000000000501");
    private static final UUID NOTE_TWO = UUID.fromString("01900000-0000-7000-8000-000000000502");

    private static PortabilityRecords twoSpaces() {
        Instant created = Instant.parse("2026-10-21T09:00:00Z");
        Instant edited = Instant.parse("2026-10-21T10:00:00.000001Z");
        return new PortabilityRecords(
                List.of(
                        new ReferenceRecord(PrivateSpace.WORK, WORK_REF, "Runbook de Trabajo", "", created, created),
                        new ReferenceRecord(
                                PrivateSpace.PERSONAL, PERSONAL_REF, "Lista Personal", "Ficticia", created, edited)),
                List.of(
                        new VoiceNoteRecord(PrivateSpace.WORK, WORK_VOICE, "Idea de Trabajo", created, edited),
                        new VoiceNoteRecord(PrivateSpace.PERSONAL, PERSONAL_VOICE, "Idea Personal", edited, created)),
                List.of(),
                List.of(
                        new FreeNoteRecord(
                                PrivateSpace.WORK,
                                NOTE_ONE,
                                "Trabajo",
                                document("Trabajo", WORK_REF.toString(), PERSONAL_REF.toString()),
                                created,
                                edited),
                        new FreeNoteRecord(
                                PrivateSpace.PERSONAL,
                                NOTE_TWO,
                                "Personal",
                                document("Personal", PERSONAL_REF.toString(), WORK_REF.toString()),
                                created,
                                edited)));
    }

    private static PortabilityRecords fullRecords() {
        Instant created = Instant.parse("2026-10-21T09:00:00Z");
        Instant edited = Instant.parse("2026-10-21T10:00:00.000001Z");
        return new PortabilityRecords(
                List.of(
                        new ReferenceRecord(
                                PrivateSpace.WORK, REF_ONE, "Runbook ficticio", "Pasos ficticios", created, edited),
                        new ReferenceRecord(PrivateSpace.WORK, REF_TWO, "=SUMA(1;2)", "", edited, edited)),
                List.of(new VoiceNoteRecord(PrivateSpace.WORK, VOICE_ONE, "Idea ficticia", created, edited)),
                List.of(),
                List.of(
                        new FreeNoteRecord(
                                PrivateSpace.WORK,
                                NOTE_ONE,
                                "Anterior",
                                document("Nota anterior", REF_TWO.toString()),
                                created,
                                edited),
                        new FreeNoteRecord(
                                PrivateSpace.WORK,
                                NOTE_TWO,
                                "Actual",
                                document("Texto editado", REF_ONE.toString(), ORPHAN, REF_ONE.toString()),
                                edited,
                                edited)));
    }

    private static void assertRestoredNote(FreeNoteRecord source, FreeNoteRecord actual, JsonNode expectedDocument) {
        assertThat(actual.id()).isNotEqualTo(source.id());
        assertThat(actual.id().version()).isEqualTo(7);
        assertThat(actual.space()).isEqualTo(source.space());
        assertThat(actual.title()).isEqualTo(source.title());
        assertThat(actual.document()).isEqualTo(expectedDocument);
        assertThat(actual.createdAt()).isEqualTo(source.createdAt());
        assertThat(actual.updatedAt()).isEqualTo(source.updatedAt());
    }

    private static PortabilityRecords referencesOnly() {
        return new PortabilityRecords(fullRecords().references(), List.of(), List.of(), List.of());
    }

    private byte[] workbook(PortabilityRecords records) {
        var out = new ByteArrayOutputStream();
        try {
            writer.write(records, EXPORTED, out);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }

    private PortabilityRecords exported(UUID ownerId) throws IOException {
        var out = new ByteArrayOutputStream();
        try (var file = exportService.prepare(ownerId)) {
            file.copyTo(out);
        }
        return reader.read(out.toByteArray()).records();
    }

    private List<Long> rows() {
        return TABLES.stream()
                .map(table -> jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class))
                .toList();
    }

    private long owned(String table, UUID ownerId) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table + " WHERE owner_id = ?", Long.class, ownerId);
    }

    private void seedReference(UUID ownerId) {
        seedReference(ownerId, PrivateSpace.WORK);
    }

    private void seedReference(UUID ownerId, PrivateSpace space) {
        jdbc.update(
                "INSERT INTO reference_item (id, owner_id, space, title, description, created_at, updated_at) "
                        + "VALUES (?, ?, ?, 'Previa', '', now(), now())",
                UUID.randomUUID(),
                ownerId,
                space.value());
    }

    private void seedVoice(UUID ownerId) {
        seedVoice(ownerId, PrivateSpace.WORK);
    }

    private void seedVoice(UUID ownerId, PrivateSpace space) {
        jdbc.update(
                "INSERT INTO voice_note (id, owner_id, space, text, revision, created_at, updated_at) "
                        + "VALUES (?, ?, ?, 'Previa', 1, now(), now())",
                UUID.randomUUID(),
                ownerId,
                space.value());
    }

    private void seedNote(UUID ownerId) {
        seedNote(ownerId, PrivateSpace.WORK);
    }

    private void seedNote(UUID ownerId, PrivateSpace space) {
        freeNotes.create(
                ownerId, space, UuidVersion7Strategy.INSTANCE.generateUuid(null), "Previa", document("Previa"));
    }

    private long owned(String table, UUID ownerId, PrivateSpace space) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM " + table + " WHERE owner_id = ? AND space = ?",
                Long.class,
                ownerId,
                space.value());
    }

    @Test
    void previewReportsCountsAndEmptinessWithoutWriting() {
        UUID busy = newOwner();
        seedVoice(busy);
        byte[] file = workbook(fullRecords());
        List<Long> before = rows();

        var empty = service.preview(owner, file);
        var notEmpty = service.preview(busy, file);

        assertThat(empty.exportedAt()).isEqualTo(EXPORTED);
        assertThat(empty.counts()).isEqualTo(new Counts(2, 1, 0, 2));
        assertThat(empty.accountEmpty()).isTrue();
        assertThat(notEmpty.counts()).isEqualTo(new Counts(2, 1, 0, 2));
        assertThat(notEmpty.accountEmpty()).isFalse();
        assertThat(service.preview(owner, workbook(PortabilityRecords.empty())).counts())
                .isEqualTo(new Counts(0, 0, 0, 0));
        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void previewSeesEachKindOfExistingData() {
        byte[] file = workbook(PortabilityRecords.empty());
        UUID withReference = newOwner();
        UUID withNote = newOwner();
        UUID withVoice = newOwner();
        seedReference(withReference);
        seedNote(withNote);
        seedVoice(withVoice);

        assertThat(service.preview(withReference, file).accountEmpty()).isFalse();
        assertThat(service.preview(withNote, file).accountEmpty()).isFalse();
        assertThat(service.preview(withVoice, file).accountEmpty()).isFalse();
        assertThat(service.preview(owner, file).accountEmpty()).isTrue();
    }

    @Test
    void importRecreatesEveryRecordWithNewIdsRewrittenAtomsAndRevisionOne() throws Exception {
        PortabilityRecords source = fullRecords();
        UUID other = newOwner();
        seedReference(other);
        seedNote(other);

        ImportResult imported = service.importInto(owner, workbook(source));

        assertThat(imported.counts()).isEqualTo(new Counts(2, 1, 0, 2));
        assertThat(imported.countsBySpace()).isEqualTo(new SpaceCounts(new Counts(2, 1, 0, 2), NONE));
        PortabilityRecords result = exported(owner);

        // References: same values and instants, fresh UUIDv7 identifiers.
        assertThat(result.references()).hasSize(2);
        for (int i = 0; i < 2; i++) {
            ReferenceRecord expected = source.references().get(i);
            ReferenceRecord actual = result.references().get(i);
            assertThat(actual.id()).isNotIn(REF_ONE, REF_TWO);
            assertThat(actual.id().version()).isEqualTo(7);
            assertThat(new ReferenceRecord(
                            PrivateSpace.WORK,
                            expected.id(),
                            actual.title(),
                            actual.description(),
                            actual.createdAt(),
                            actual.updatedAt()))
                    .isEqualTo(expected);
        }
        String newOne = result.references().get(0).id().toString();
        String newTwo = result.references().get(1).id().toString();

        assertRestoredNote(source.freeNotes().get(0), result.freeNotes().get(0), document("Nota anterior", newTwo));
        assertRestoredNote(
                source.freeNotes().get(1),
                result.freeNotes().get(1),
                document("Texto editado", newOne, ORPHAN, newOne));

        // Voice: same text and instants, new identifier.
        assertThat(result.voiceNotes()).hasSize(1);
        VoiceNoteRecord voice = result.voiceNotes().get(0);
        assertThat(voice.id()).isNotEqualTo(VOICE_ONE);
        assertThat(voice.id().version()).isEqualTo(7);
        assertThat(new VoiceNoteRecord(
                        PrivateSpace.WORK, VOICE_ONE, voice.text(), voice.createdAt(), voice.updatedAt()))
                .isEqualTo(source.voiceNotes().get(0));

        // Technical revisions restart without creating history.
        assertThat(jdbc.queryForList("SELECT revision FROM free_note WHERE owner_id = ?", Long.class, owner))
                .containsExactly(1L, 1L);
        assertThat(jdbc.queryForList("SELECT revision FROM voice_note WHERE owner_id = ?", Long.class, owner))
                .containsExactly(1L);
        assertThat(owned("note_version", owner)).isZero();
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM free_note WHERE owner_id = ? AND id IN "
                                + "(SELECT id FROM free_note GROUP BY id HAVING count(*) > 1)",
                        Long.class,
                        owner))
                .isZero();

        // Another account on the same instance is untouched.
        assertThat(owned("reference_item", other)).isEqualTo(1);
        assertThat(owned("free_note", other)).isEqualTo(1);
        assertThat(owned("note_version", other)).isZero();
    }

    @Test
    void importOfAnEmptyWorkbookSucceedsAndWritesNothing() {
        List<Long> before = rows();

        ImportResult imported = service.importInto(owner, workbook(PortabilityRecords.empty()));

        assertThat(imported.counts()).isEqualTo(NONE);
        assertThat(imported.countsBySpace()).isEqualTo(new SpaceCounts(NONE, NONE));

        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void accountWithAnySingleRecordIsRejectedWithoutWrites() {
        byte[] file = workbook(fullRecords());
        UUID withReference = newOwner();
        UUID withNote = newOwner();
        UUID withVoice = newOwner();
        seedReference(withReference);
        // A different date than the file's notes: the rejection must come from the rule, not from a collision.
        seedNote(withNote);
        seedVoice(withVoice);
        List<Long> before = rows();

        for (UUID target : List.of(withReference, withNote, withVoice)) {
            assertThatThrownBy(() -> service.importInto(target, file))
                    .isInstanceOf(ImportAccountNotEmptyException.class);
        }

        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void importingTwiceIsRejectedTheSecondTime() {
        byte[] file = workbook(referencesOnly());
        service.importInto(owner, file);
        List<Long> before = rows();

        assertThatThrownBy(() -> service.importInto(owner, file)).isInstanceOf(ImportAccountNotEmptyException.class);

        assertThat(rows()).isEqualTo(before);
        assertThat(owned("reference_item", owner)).isEqualTo(2);
    }

    @Test
    void unknownOwnerIsRejectedWithoutWrites() {
        List<Long> before = rows();

        assertThatThrownBy(() -> service.importInto(UUID.randomUUID(), workbook(referencesOnly())))
                .isInstanceOf(ImportAccountNotEmptyException.class);

        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void invalidFilesAreRejectedBeforeAnyWrite() {
        List<Long> before = rows();
        var sheets = XlsxTestBooks.validSheets();
        XlsxTestBooks.sheet(sheets, "voz").rows.get(1).set(3, "{\"id\":\"no es un registro\"}");
        byte[] badRecord = XlsxTestBooks.build(sheets);

        for (byte[] file : List.of("no es un zip".getBytes(), badRecord)) {
            assertThatThrownBy(() -> service.preview(owner, file)).isInstanceOf(XlsxCodecException.class);
            assertThatThrownBy(() -> service.importInto(owner, file)).isInstanceOf(XlsxCodecException.class);
        }
        assertThatThrownBy(() -> service.importInto(owner, badRecord))
                .isInstanceOfSatisfying(XlsxCodecException.class, failure -> {
                    assertThat(failure.getCode()).isEqualTo(XlsxErrorCode.IMPORT_INVALID_RECORD);
                    assertThat(failure.getSheet()).isEqualTo("voz");
                    assertThat(failure.getRow()).isEqualTo(2);
                });

        assertThat(rows()).isEqualTo(before);
    }

    /** Runs the same import from two threads released together, each in its own real transaction. */
    private List<Object> importTwiceAtOnce(byte[] file) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<Object>> futures = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    go.await();
                    try {
                        return service.importInto(owner, file);
                    } catch (RuntimeException failure) {
                        return failure;
                    }
                }));
            }
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            go.countDown();
            List<Object> outcomes = new ArrayList<>();
            for (Future<Object> future : futures) {
                outcomes.add(future.get(30, TimeUnit.SECONDS));
            }
            return outcomes;
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void twoSimultaneousImportsOfReferencesLeaveExactlyOneCopy() throws Exception {
        // No unique key protects references: only the owner lock keeps the second import out.
        for (int round = 0; round < 5; round++) {
            List<Object> outcomes = importTwiceAtOnce(workbook(referencesOnly()));

            assertThat(outcomes).filteredOn(ImportResult.class::isInstance).hasSize(1);
            assertThat(outcomes)
                    .filteredOn(ImportAccountNotEmptyException.class::isInstance)
                    .hasSize(1);
            assertThat(owned("reference_item", owner)).isEqualTo(2);
            jdbc.update("DELETE FROM reference_item WHERE owner_id = ?", owner);
        }
    }

    @Test
    void twoSimultaneousImportsOfAFullAccountLeaveExactlyOneCopy() throws Exception {
        List<Object> outcomes = importTwiceAtOnce(workbook(fullRecords()));

        assertThat(outcomes).filteredOn(ImportResult.class::isInstance).hasSize(1);
        assertThat(outcomes)
                .filteredOn(ImportAccountNotEmptyException.class::isInstance)
                .hasSize(1);
        assertThat(owned("reference_item", owner)).isEqualTo(2);
        assertThat(owned("free_note", owner)).isEqualTo(2);
        assertThat(owned("voice_note", owner)).isEqualTo(1);
        assertThat(owned("note_version", owner)).isZero();
    }

    @Test
    void aConstraintCollisionInTheLastInsertRollsEverythingBack() {
        // The owner lock keeps same-user inserts out (their FK needs a key-share lock on the user row), so a
        // unique collision is simulated on the last batch, after references and voice were inserted.
        doAnswer(invocation -> {
                    throw new DuplicateKeyException("simulated");
                })
                .when(writeRepository)
                .insertFreeNotes(eq(owner), any(), any());
        List<Long> before = rows();

        for (PortabilityRecords records : List.of(fullRecords(), twoSpaces())) {
            assertThatThrownBy(() -> service.importInto(owner, workbook(records)))
                    .isInstanceOf(ImportAccountNotEmptyException.class);
            assertThat(rows()).isEqualTo(before);
        }
    }

    @Test
    void aWriteOfTheSameUserWaitsForTheImportAndNeverInterleaves() throws Exception {
        // While the import holds the owner lock, another connection tries to create a note.
        CompletableFuture<Void> concurrent = new CompletableFuture<>();
        doAnswer(invocation -> {
                    CompletableFuture.runAsync(() -> seedNote(owner)).whenComplete((ok, failure) -> {
                        if (failure == null) {
                            concurrent.complete(null);
                        } else {
                            concurrent.completeExceptionally(failure);
                        }
                    });
                    // Give the other connection time to reach the lock before the import goes on.
                    Thread.sleep(300);
                    assertThat(concurrent).isNotDone();
                    return invocation.callRealMethod();
                })
                .when(writeRepository)
                .insertReferences(eq(owner), any(), any());

        assertThat(service.importInto(owner, workbook(fullRecords())).counts()).isEqualTo(new Counts(2, 1, 0, 2));

        concurrent.get(10, TimeUnit.SECONDS);
        assertThat(owned("free_note", owner)).isEqualTo(3);
        assertThat(owned("reference_item", owner)).isEqualTo(2);
    }

    @Test
    void importWaitsForAnImageCreationThenChecksTheCommittedAccount() throws Exception {
        byte[] file = workbook(fullRecords());
        try (var pool = Executors.newSingleThreadExecutor()) {
            var result = transaction.execute(status -> {
                imageTexts.create(
                        owner,
                        PrivateSpace.PERSONAL,
                        UuidVersion7Strategy.INSTANCE.generateUuid(null),
                        "Concurrent OCR");
                Integer lockHolder = jdbc.queryForObject("SELECT pg_backend_pid()", Integer.class);
                var pending = pool.submit(() -> service.importInto(owner, file));
                await().atMost(Duration.ofSeconds(10))
                        .until(() -> jdbc.queryForObject("""
                                SELECT count(*) FROM pg_stat_activity
                                WHERE ? = ANY (pg_blocking_pids(pid))
                                """, Long.class, lockHolder) == 1);
                assertThat(pending).isNotDone();
                return pending;
            });
            assertThatThrownBy(() -> result.get(10, TimeUnit.SECONDS))
                    .hasCauseInstanceOf(ImportAccountNotEmptyException.class);
        }
        assertThat(owned("image_text", owner)).isEqualTo(1);
        assertThat(owned("reference_item", owner)).isZero();
        assertThat(owned("free_note", owner)).isZero();
    }

    @Test
    void failureAfterTheFreeNotesBatchRollsBackEveryCollection() {
        byte[] file = XlsxTestBooks.build(XlsxTestBooks.validSheets());
        doAnswer(invocation -> {
                    invocation.callRealMethod();
                    assertThat(owned("free_note", owner)).isEqualTo(1);
                    assertThat(owned("image_text", owner)).isEqualTo(1);
                    throw new DuplicateKeyException("simulated failure in the last batch");
                })
                .when(writeRepository)
                .insertFreeNotes(eq(owner), any(), any());
        List<Long> before = rows();

        assertThatThrownBy(() -> service.importInto(owner, file)).isInstanceOf(ImportAccountNotEmptyException.class);
        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void importWaitsForAFreeNoteCreationThenChecksTheCommittedAccount() throws Exception {
        byte[] file = workbook(fullRecords());
        try (var pool = Executors.newSingleThreadExecutor()) {
            var result = transaction.execute(status -> {
                freeNotes.create(
                        owner,
                        PrivateSpace.PERSONAL,
                        UuidVersion7Strategy.INSTANCE.generateUuid(null),
                        "Concurrent free note",
                        document("Body"));
                Integer lockHolder = jdbc.queryForObject("SELECT pg_backend_pid()", Integer.class);
                var pending = pool.submit(() -> service.importInto(owner, file));
                await().atMost(Duration.ofSeconds(10))
                        .until(() -> jdbc.queryForObject("""
                                SELECT count(*) FROM pg_stat_activity
                                WHERE ? = ANY (pg_blocking_pids(pid))
                                """, Long.class, lockHolder) == 1);
                assertThat(pending).isNotDone();
                return pending;
            });
            assertThatThrownBy(() -> result.get(10, TimeUnit.SECONDS))
                    .hasCauseInstanceOf(ImportAccountNotEmptyException.class);
        }
        assertThat(owned("free_note", owner)).isEqualTo(1);
        assertThat(owned("reference_item", owner)).isZero();
    }

    // ── Two spaces (S-109, T-062) ──

    @Test
    void previewReportsTheBookVersionAndCountsBySpace() throws IOException {
        var v5 = service.preview(owner, workbook(twoSpaces()));
        assertThat(v5.version()).isEqualTo(5);
        assertThat(v5.counts()).isEqualTo(new Counts(2, 2, 0, 2));
        assertThat(v5.countsBySpace()).isEqualTo(new SpaceCounts(ONE_EACH, ONE_EACH));
    }

    @Test
    void notesAreRestoredInTheirOwnSpace() throws Exception {
        PortabilityRecords source = twoSpaces();
        UUID other = newOwner();
        seedNote(other, PrivateSpace.PERSONAL);

        ImportResult imported = service.importInto(owner, workbook(source));

        assertThat(imported.counts()).isEqualTo(new Counts(2, 2, 0, 2));
        assertThat(imported.countsBySpace()).isEqualTo(new SpaceCounts(ONE_EACH, ONE_EACH));
        for (String table : List.of("reference_item", "free_note", "voice_note")) {
            assertThat(owned(table, owner, PrivateSpace.WORK)).as(table).isEqualTo(1);
            assertThat(owned(table, owner, PrivateSpace.PERSONAL)).as(table).isEqualTo(1);
        }

        PortabilityRecords result = exported(owner);
        assertThat(result.references())
                .extracting(ReferenceRecord::space, ReferenceRecord::title)
                .containsExactly(
                        tuple(PrivateSpace.WORK, "Runbook de Trabajo"), tuple(PrivateSpace.PERSONAL, "Lista Personal"));
        String newWork = result.references().get(0).id().toString();
        String newPersonal = result.references().get(1).id().toString();
        assertThat(List.of(newWork, newPersonal)).doesNotContain(WORK_REF.toString(), PERSONAL_REF.toString());

        assertRestoredNote(
                source.freeNotes().get(0),
                result.freeNotes().get(0),
                document("Trabajo", newWork, PERSONAL_REF.toString()));
        assertRestoredNote(
                source.freeNotes().get(1),
                result.freeNotes().get(1),
                document("Personal", newPersonal, WORK_REF.toString()));
        assertThat(owned("note_version", owner)).isZero();
        assertThat(result.voiceNotes())
                .extracting(VoiceNoteRecord::space, VoiceNoteRecord::text)
                .containsExactly(
                        tuple(PrivateSpace.WORK, "Idea de Trabajo"), tuple(PrivateSpace.PERSONAL, "Idea Personal"));

        // The other account keeps its own Personal note.
        assertThat(owned("free_note", other, PrivateSpace.PERSONAL)).isEqualTo(1);
        assertThat(owned("free_note", other, PrivateSpace.WORK)).isZero();
    }

    @Test
    void accountWithDataOnlyInPersonalIsNotEmpty() {
        byte[] file = workbook(twoSpaces());
        UUID withReference = newOwner();
        UUID withNote = newOwner();
        UUID withVoice = newOwner();
        seedReference(withReference, PrivateSpace.PERSONAL);
        seedNote(withNote, PrivateSpace.PERSONAL);
        seedVoice(withVoice, PrivateSpace.PERSONAL);
        List<Long> before = rows();

        for (UUID target : List.of(withReference, withNote, withVoice)) {
            assertThat(service.preview(target, file).accountEmpty()).isFalse();
            assertThatThrownBy(() -> service.importInto(target, file))
                    .isInstanceOf(ImportAccountNotEmptyException.class);
        }

        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void twoSimultaneousImportsOfBothSpacesLeaveExactlyOneCopy() throws Exception {
        List<Object> outcomes = importTwiceAtOnce(workbook(twoSpaces()));

        assertThat(outcomes).filteredOn(ImportResult.class::isInstance).hasSize(1);
        assertThat(outcomes)
                .filteredOn(ImportAccountNotEmptyException.class::isInstance)
                .hasSize(1);
        for (String table : List.of("reference_item", "free_note", "voice_note")) {
            assertThat(owned(table, owner, PrivateSpace.WORK)).as(table).isEqualTo(1);
            assertThat(owned(table, owner, PrivateSpace.PERSONAL)).as(table).isEqualTo(1);
        }
        assertThat(owned("note_version", owner)).isZero();
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(PrivateSpace.class)
    void aNoteWrittenInEitherSpaceDuringTheImportWaitsAndNeverInterleaves(PrivateSpace space) throws Exception {
        // While the import holds the owner lock, another connection creates a note in one space.
        CompletableFuture<Void> concurrent = new CompletableFuture<>();
        doAnswer(invocation -> {
                    CompletableFuture.runAsync(() -> seedNote(owner, space)).whenComplete((ok, failure) -> {
                        if (failure == null) {
                            concurrent.complete(null);
                        } else {
                            concurrent.completeExceptionally(failure);
                        }
                    });
                    // Give the other connection time to reach the lock before the import goes on.
                    Thread.sleep(300);
                    assertThat(concurrent).isNotDone();
                    return invocation.callRealMethod();
                })
                .when(writeRepository)
                .insertReferences(eq(owner), any(), any());

        assertThat(service.importInto(owner, workbook(twoSpaces())).counts()).isEqualTo(new Counts(2, 2, 0, 2));

        // The waiting write commits after the import.
        concurrent.get(10, TimeUnit.SECONDS);
        assertThat(owned("free_note", owner, space)).isEqualTo(2);
        assertThat(owned("free_note", owner, space == PrivateSpace.WORK ? PrivateSpace.PERSONAL : PrivateSpace.WORK))
                .isEqualTo(1);
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(PrivateSpace.class)
    void aNoteCommittedInEitherSpaceJustBeforeTheLockRejectsTheImport(PrivateSpace space) {
        // The other write commits right before the import takes the lock.
        // It runs on another connection, so it commits outside the import transaction.
        doAnswer(invocation -> {
                    CompletableFuture.runAsync(() -> seedNote(owner, space)).get(10, TimeUnit.SECONDS);
                    return invocation.callRealMethod();
                })
                .when(writeRepository)
                .lockOwner(owner);
        List<Long> before = rows();

        assertThatThrownBy(() -> service.importInto(owner, workbook(twoSpaces())))
                .isInstanceOf(ImportAccountNotEmptyException.class);

        // Only the concurrent note is new: nothing of the file was written.
        List<Long> after = rows();
        assertThat(after.get(1)).isEqualTo(before.get(1) + 1);
        assertThat(List.of(after.get(0), after.get(2), after.get(3), after.get(4)))
                .isEqualTo(List.of(before.get(0), before.get(2), before.get(3), before.get(4)));
        assertThat(owned("free_note", owner, space)).isEqualTo(1);
    }
}
