package com.example.devnotes.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.devnotes.daily.application.CopyPreviousDailyNoteService;
import com.example.devnotes.freenote.version.NoteVersionService;
import com.example.devnotes.identity.IdentityService;
import com.example.devnotes.ocr.OcrExtractionService;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

/** Contrato de rechazo de la base de seguridad: JSON ProblemDetail, nunca HTML ni redirección al login. */
@ActiveProfiles("test")
// The AI pilot (package-private service, own configuration) is outside this slice; its routes stay covered by the
// denyAll/authenticated matrix of the real filter chain and by the AI web tests.
@WebMvcTest(
        excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "com[.]example[.]devnotes[.]ai[.].*"))
@Import(SecurityConfig.class)
class SecurityConfigTest {

    @MockitoBean
    private com.example.devnotes.reference.application.ReferenceItemService referenceItems;

    @MockitoBean
    private com.example.devnotes.daily.application.DailyNoteService dailyNotes;

    @MockitoBean
    private CopyPreviousDailyNoteService copyPreviousDailyNotes;

    @MockitoBean
    private com.example.devnotes.daily.application.DailyVersionService dailyVersions;

    @MockitoBean
    private com.example.devnotes.voice.application.VoiceNoteService voiceNotes;

    @MockitoBean
    private com.example.devnotes.voice.application.VoiceTranscriptionService voiceTranscription;

    @MockitoBean
    private com.example.devnotes.voice.infrastructure.GroqTranscriptionClient groqClient;

    @MockitoBean
    private com.example.devnotes.portability.application.PortabilityExportService portabilityExport;

    @MockitoBean
    private com.example.devnotes.portability.application.PortabilityImportService portabilityImport;

    @MockitoBean
    private com.example.devnotes.serviceactivity.application.ServiceActivityService serviceActivity;

    @MockitoBean
    private IdentityService identityService;

    @MockitoBean
    private OcrExtractionService ocrExtraction;

    @MockitoBean
    private com.example.devnotes.imagetext.application.ImageTextService imageTexts;

    @MockitoBean
    private com.example.devnotes.freenote.application.FreeNoteService freeNotes;

    @MockitoBean
    private NoteVersionService noteVersions;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private PublicOrigin origin;

    @BeforeEach
    void usePublicOrigin() {
        mockMvc = AuthOriginMockMvc.create(context, origin);
    }

    @Test
    void referenceNeighboursAndUncontractedMethodsRemainDeniedWithSessionAndRealCsrf() throws Exception {
        var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andReturn()
                .getResponse()
                .getCookie("XSRF-TOKEN");
        for (String path : new String[] {
            "/api/v1/reference/private", "/api/v1/reference-items/extra/child", "/api/v1/reference-items/"
        }) {
            mockMvc.perform(get(path).with(authentication(AuthFixtures.localUser("Demo", null, false))))
                    .andExpect(status().isForbidden());
        }
        for (String method : new String[] {"HEAD", "OPTIONS", "PATCH", "PUT", "DELETE"}) {
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                    org.springframework.http.HttpMethod.valueOf(method), "/api/v1/reference-items")
                            .with(authentication(AuthFixtures.localUser("Demo", null, false)))
                            .cookie(token)
                            .header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isForbidden());
        }
        verifyNoInteractions(referenceItems);
    }

    @Test
    void anonymousApiRequestGets401ProblemDetail() throws Exception {
        mockMvc.perform(get("/api/v1/reference-resources").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.detail").value("Se requiere iniciar sesión."));
    }

    @Test
    void stateChangingRequestWithoutCsrfTokenGets403ProblemDetail() throws Exception {
        mockMvc.perform(post("/api/v1/reference-resources")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Recurso Demo\"}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void formLoginAndHttpBasicAreDisabled() throws Exception {
        mockMvc.perform(get("/login")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/reference-resources").header("Authorization", "Basic dXNlcjpwYXNz"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void localSessionDoesNotGrantAccessToCommercialOrNeighbouringRoutes() throws Exception {
        for (String path : new String[] {
            "/api/v1/reference-resources",
            "/api/v1/auth/me/extra",
            "/api/v1/auth/csrf/extra",
            "/oauth2/authorization/other",
            "/login/oauth2/code/other"
        }) {
            mockMvc.perform(get(path).with(authentication(AuthFixtures.localUser("Demo", null, false))))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.status").value(403));
        }
    }

    @Test
    void onlyExactGoogleGetRoutesCanStartOrProcessOidc() throws Exception {
        for (String path : new String[] {
            "/api/v1/auth/me/extra",
            "/api/v1/auth/csrf/extra",
            "/oauth2/authorization/other",
            "/oauth2/authorization/google/extra",
            "/login/oauth2/code/other",
            "/login/oauth2/code/google/extra"
        }) {
            mockMvc.perform(get(path))
                    .andExpect(status().isUnauthorized())
                    .andExpect(header().doesNotExist("Location"));
        }
        for (String path : new String[] {
            "/api/v1/auth/me", "/api/v1/auth/csrf", "/oauth2/authorization/google", "/login/oauth2/code/google"
        }) {
            var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                    .andExpect(status().isNoContent())
                    .andReturn()
                    .getResponse()
                    .getCookie("XSRF-TOKEN");
            mockMvc.perform(post(path).cookie(token).header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isUnauthorized())
                    .andExpect(header().doesNotExist("Location"));
        }
        verifyNoInteractions(identityService);
    }

    @Test
    void authorizationUsesFixedCallbackAndDoesNotCreateLocalIdentity() throws Exception {
        var result = mockMvc.perform(get("/oauth2/authorization/google")
                        .header("Host", "attacker.example")
                        .header("Forwarded", "host=attacker.example;proto=http")
                        .header("X-Forwarded-Host", "attacker.example")
                        .header("X-Forwarded-Proto", "https")
                        .param("redirect_uri", "https://attacker.example/callback")
                        .param("returnTo", "https://attacker.example"))
                .andExpect(status().isFound())
                .andReturn();
        String location = result.getResponse().getHeader("Location");
        assertThat(URI.create(location).getHost()).isEqualTo("host.docker.internal");
        String query = URLDecoder.decode(URI.create(location).getRawQuery(), StandardCharsets.UTF_8);
        assertThat(query)
                .contains(
                        "redirect_uri=http://127.0.0.1:5173/login/oauth2/code/google",
                        "response_type=code",
                        "state=",
                        "nonce=")
                .doesNotContain("attacker.example");
        assertThat(result.getRequest().getSession(false)).isNotNull();
        verifyNoInteractions(identityService);
    }

    @Test
    void orphanCallbackAndProviderCancellationReturnOnlyFixedSafeError() throws Exception {
        mockMvc.perform(get("/login/oauth2/code/google")
                        .param("code", "fictitious-code")
                        .param("state", "uncorrelated-state")
                        .param("next", "https://attacker.example"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", "/login?error=authentication"));
        mockMvc.perform(get("/login/oauth2/code/google")
                        .param("error", "access_denied")
                        .param("error_description", "provider-detail-must-not-be-reflected"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", "/login?error=authentication"));
        mockMvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
        verifyNoInteractions(identityService);
    }

    @Test
    void bearerTokensAreNotAcceptedAndAnonymousFailuresAreNotSavedForRedirects() throws Exception {
        var result = mockMvc.perform(
                        get("/api/v1/reference-resources").header("Authorization", "Bearer fictitious-token"))
                .andExpect(status().isUnauthorized())
                .andReturn();
        var session = result.getRequest().getSession(false);
        assertThat(session == null || session.getAttribute("SPRING_SECURITY_SAVED_REQUEST") == null)
                .isTrue();
    }

    @Test
    void voiceNotesExactMethodsAllowedAndOthersDenied() throws Exception {
        var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andReturn()
                .getResponse()
                .getCookie("XSRF-TOKEN");
        var user = authentication(AuthFixtures.localUser("Demo", null, false));

        // Uncontracted methods denied on collection
        for (String method : new String[] {"HEAD", "OPTIONS", "PATCH"}) {
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                    org.springframework.http.HttpMethod.valueOf(method), "/api/v1/voice-notes")
                            .with(user)
                            .cookie(token)
                            .header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isForbidden());
        }

        // Uncontracted methods denied on item
        for (String method : new String[] {"HEAD", "OPTIONS", "PATCH"}) {
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                    org.springframework.http.HttpMethod.valueOf(method),
                                    "/api/v1/voice-notes/01900000-0000-7000-8000-000000000001")
                            .with(user)
                            .cookie(token)
                            .header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isForbidden());
        }

        // Neighbour routes denied
        for (String path :
                new String[] {"/api/v1/voice-notes/extra/child", "/api/v1/voice-notes/", "/api/v1/voice/private"}) {
            mockMvc.perform(get(path).with(user)).andExpect(status().isForbidden());
        }

        verifyNoInteractions(voiceNotes);
    }

    @Test
    void imageTextsExactMethodsAllowedAndOthersDenied() throws Exception {
        var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andReturn()
                .getResponse()
                .getCookie("XSRF-TOKEN");
        var user = authentication(AuthFixtures.localUser("Demo", null, false));

        // Uncontracted methods denied on collection and item
        for (String path : new String[] {
            "/api/spaces/work/image-texts", "/api/spaces/work/image-texts/01900000-0000-7000-8000-000000000001"
        }) {
            for (String method : new String[] {"PUT", "PATCH", "HEAD", "OPTIONS"}) {
                mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                        org.springframework.http.HttpMethod.valueOf(method), path)
                                .with(user)
                                .cookie(token)
                                .header("X-XSRF-TOKEN", token.getValue()))
                        .andExpect(status().isForbidden());
            }
        }

        // Neighbour routes denied
        for (String path : new String[] {
            "/api/spaces/work/image-texts/01900000-0000-7000-8000-000000000001/child", "/api/spaces/work/image-texts/"
        }) {
            mockMvc.perform(get(path).with(user)).andExpect(status().isForbidden());
        }

        verifyNoInteractions(imageTexts);
    }

    @Test
    void voiceNotesAnonymousGets401() throws Exception {
        mockMvc.perform(get("/api/v1/voice-notes").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/voice-notes/01900000-0000-7000-8000-000000000001")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void portabilityExportAllowsOnlyAuthenticatedGet() throws Exception {
        var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andReturn()
                .getResponse()
                .getCookie("XSRF-TOKEN");
        var user = authentication(AuthFixtures.localUser("Demo", null, false));

        mockMvc.perform(get("/api/v1/portability/export").accept(MediaType.ALL))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(header().doesNotExist("Content-Disposition"));

        for (String method : new String[] {"POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"}) {
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                    org.springframework.http.HttpMethod.valueOf(method), "/api/v1/portability/export")
                            .with(user)
                            .cookie(token)
                            .header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isForbidden());
        }
        for (String path :
                new String[] {"/api/v1/portability", "/api/v1/portability/export/", "/api/v1/portability/export/extra"
                }) {
            mockMvc.perform(get(path).with(user)).andExpect(status().isForbidden());
        }

        verifyNoInteractions(portabilityExport);
    }

    @Test
    void portabilityImportsAllowOnlyAuthenticatedPostWithCsrf() throws Exception {
        var token = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andReturn()
                .getResponse()
                .getCookie("XSRF-TOKEN");
        var user = authentication(AuthFixtures.localUser("Demo", null, false));

        for (String path : new String[] {"/api/v1/portability/import-preview", "/api/v1/portability/imports"}) {
            // No session: 401 with a CSRF token, 403 without it.
            mockMvc.perform(post(path).cookie(token).header("X-XSRF-TOKEN", token.getValue()))
                    .andExpect(status().isUnauthorized())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
            mockMvc.perform(post(path)).andExpect(status().isForbidden());
            // Session without CSRF: 403.
            mockMvc.perform(post(path).with(user)).andExpect(status().isForbidden());

            for (String method : new String[] {"GET", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"}) {
                mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
                                        org.springframework.http.HttpMethod.valueOf(method), path)
                                .with(user)
                                .cookie(token)
                                .header("X-XSRF-TOKEN", token.getValue()))
                        .andExpect(status().isForbidden());
            }
            for (String neighbour : new String[] {path + "/", path + "/extra"}) {
                mockMvc.perform(post(neighbour).with(user).cookie(token).header("X-XSRF-TOKEN", token.getValue()))
                        .andExpect(status().isForbidden());
            }
        }

        verifyNoInteractions(portabilityImport);
    }
}
