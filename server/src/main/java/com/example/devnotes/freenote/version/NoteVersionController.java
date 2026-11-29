package com.example.devnotes.freenote.version;

import com.example.devnotes.freenote.application.FreeNoteConflictException;
import com.example.devnotes.freenote.application.FreeNoteNotFoundException;
import com.example.devnotes.freenote.version.NoteVersion.Snapshot;
import com.example.devnotes.security.AuthOpenApi;
import com.example.devnotes.security.LocalOidcUser;
import com.example.devnotes.shared.space.PrivateSpace;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/spaces/{space}")
@SecurityRequirement(name = AuthOpenApi.SESSION_COOKIE)
class NoteVersionController {
    static final String SAVE = "/free-notes/{id}/versions";
    static final String LIST = "/note-versions";
    static final String DETAIL = LIST + "/{versionId}";
    static final String RESTORE = DETAIL + "/restore";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final NoteVersionService service;

    NoteVersionController(NoteVersionService service) {
        this.service = service;
    }

    @PostMapping(value = SAVE, consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Guardar una versión del documento actual de la nota")
    @ApiResponse(responseCode = "201", description = "Versión creada", useReturnTypeSchema = true)
    @ApiResponse(
            responseCode = "200",
            description = "La última versión ya contiene el documento",
            useReturnTypeSchema = true)
    ResponseEntity<SavedResponse> save(
            Authentication authentication,
            @PathVariable String space,
            @PathVariable String id,
            @RequestBody
                    @io.swagger.v3.oas.annotations.parameters.RequestBody(
                            content = @Content(schema = @Schema(implementation = RevisionRequest.class)))
                    JsonNode body) {
        var result = service.save(owner(authentication), PrivateSpace.parse(space), storedId(id), revision(body));
        var snapshot = result.snapshot();
        var item = item(snapshot.version());
        var response = new SavedResponse(
                item.id(),
                item.noteId(),
                item.noteTitle(),
                item.savedAt(),
                item.expiresAt(),
                item.latest(),
                item.preview(),
                snapshot.sourceRevision(),
                JSON.readTree(snapshot.document()),
                result.created());
        if (!result.created()) {
            return ok(response);
        }
        return ResponseEntity.created(URI.create("/api/spaces/" + space + LIST + "/" + item.id()))
                .cacheControl(CacheControl.noStore())
                .body(response);
    }

    @GetMapping(LIST)
    @Operation(summary = "Listar versiones vigentes de notas en el espacio")
    ResponseEntity<PageResponse> list(
            Authentication authentication,
            @PathVariable String space,
            @RequestParam(required = false) String noteId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) String limit) {
        UUID filter = noteId == null ? null : NoteVersionService.uuidV7(noteId);
        var page = service.list(
                owner(authentication),
                PrivateSpace.parse(space),
                filter,
                cursor,
                limit == null ? 50 : Integer.parseInt(limit));
        return ok(new PageResponse(
                page.items().stream().map(NoteVersionController::item).toList(), page.nextCursor()));
    }

    @GetMapping(DETAIL)
    @Operation(summary = "Abrir el documento de una versión vigente")
    ResponseEntity<DetailResponse> detail(
            Authentication authentication, @PathVariable String space, @PathVariable String versionId) {
        Snapshot snapshot = service.detail(owner(authentication), PrivateSpace.parse(space), storedId(versionId));
        var item = item(snapshot.version());
        return ok(new DetailResponse(
                item.id(),
                item.noteId(),
                item.noteTitle(),
                item.savedAt(),
                item.expiresAt(),
                item.latest(),
                item.preview(),
                snapshot.sourceRevision(),
                JSON.readTree(snapshot.document())));
    }

    @PostMapping(value = RESTORE, consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Restaurar una versión y preservar el documento actual si cambió")
    ResponseEntity<RestoredNote> restore(
            Authentication authentication,
            @PathVariable String space,
            @PathVariable String versionId,
            @RequestBody
                    @io.swagger.v3.oas.annotations.parameters.RequestBody(
                            content = @Content(schema = @Schema(implementation = RevisionRequest.class)))
                    JsonNode body) {
        var note =
                service.restore(owner(authentication), PrivateSpace.parse(space), storedId(versionId), revision(body));
        return ok(new RestoredNote(
                note.id(),
                note.title(),
                JSON.readTree(note.document()),
                note.revision(),
                note.createdAt(),
                note.updatedAt()));
    }

    private static Item item(NoteVersion version) {
        Instant expiresAt = version.latest() ? null : version.savedAt().plus(NoteVersionRetention.WINDOW);
        return new Item(
                version.id(),
                version.noteId(),
                version.noteTitle(),
                version.savedAt(),
                expiresAt,
                version.latest(),
                version.preview());
    }

    private static long revision(JsonNode body) {
        JsonNode revision = body.path("expectedRevision");
        if (!body.isObject()
                || body.size() != 1
                || !revision.isIntegralNumber()
                || !revision.canConvertToLong()
                || revision.asLong() < 1) {
            throw new IllegalArgumentException("Expected a positive note revision");
        }
        return revision.asLong();
    }

    private static UUID storedId(String value) {
        try {
            return NoteVersionService.uuidV7(value);
        } catch (IllegalArgumentException e) {
            throw new FreeNoteNotFoundException();
        }
    }

    private static UUID owner(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof LocalOidcUser user)) {
            throw new InsufficientAuthenticationException("Se requiere iniciar sesión.");
        }
        return user.identity().id();
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class})
    ResponseEntity<ProblemDetail> invalid() {
        return problem(HttpStatus.BAD_REQUEST, "Solicitud inválida.");
    }

    @ExceptionHandler(FreeNoteNotFoundException.class)
    ResponseEntity<ProblemDetail> missing() {
        return problem(HttpStatus.NOT_FOUND, "La nota o la versión no está disponible.");
    }

    @ExceptionHandler(FreeNoteConflictException.class)
    ResponseEntity<ProblemDetail> conflict() {
        return problem(HttpStatus.CONFLICT, "La revisión de la nota cambió.");
    }

    private static ResponseEntity<ProblemDetail> problem(HttpStatus status, String detail) {
        return ResponseEntity.of(ProblemDetail.forStatusAndDetail(status, detail))
                .cacheControl(CacheControl.noStore())
                .build();
    }

    private static <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    record RevisionRequest(
            @Schema(minimum = "1", requiredMode = Schema.RequiredMode.REQUIRED)
            long expectedRevision) {}

    record PageResponse(List<Item> items, String nextCursor) {}

    record Item(
            UUID id,
            UUID noteId,
            String noteTitle,
            Instant savedAt,
            Instant expiresAt,
            boolean latest,
            String preview) {}

    record DetailResponse(
            UUID id,
            UUID noteId,
            String noteTitle,
            Instant savedAt,
            Instant expiresAt,
            boolean latest,
            String preview,
            long sourceRevision,
            JsonNode document) {}

    record SavedResponse(
            UUID id,
            UUID noteId,
            String noteTitle,
            Instant savedAt,
            Instant expiresAt,
            boolean latest,
            String preview,
            long sourceRevision,
            JsonNode document,
            boolean created) {}

    record RestoredNote(
            UUID id, String title, JsonNode document, long revision, Instant createdAt, Instant updatedAt) {}
}
