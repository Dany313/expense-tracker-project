package com.daniele.expensetracker;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.daniele.expensetracker.auth.GoogleOidcTokenVerifier;
import com.daniele.expensetracker.auth.GoogleOidcTokenVerifier.GoogleUserIdentity;
import com.daniele.expensetracker.auth.JwtTokenService;
import com.daniele.expensetracker.auth.LoginAttemptLimiter;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = {
        "auth.enabled=true",
        "auth.jwt-secret=test-only-jwt-signing-secret-at-least-32-chars",
        "auth.allowed-email=daniele@example.com",
        "auth.access-passphrase=my-secret-passphrase",
        "auth.mcp-token=test-mcp-token",
        "auth.login-max-failures=3"
})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AuthIntegrationTest {

    private static final String MCP_INITIALIZE = """
            {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18",
             "capabilities":{},"clientInfo":{"name":"test-client","version":"1.0"}}}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private JwtTokenService jwtTokenService;

    @Autowired
    private LoginAttemptLimiter loginAttemptLimiter;

    @BeforeEach
    void resetLoginLimiter() {
        loginAttemptLimiter.reset();
    }

    @MockitoBean
    private GoogleOidcTokenVerifier googleOidcTokenVerifier;

    @Test
    @DisplayName("Le API e gli endpoint actuator non pubblici richiedono il login; health e login restano pubblici")
    void shouldProtectApiButKeepHealthAndLoginPublic() throws Exception {
        mockMvc.perform(get("/api/v1/expenses"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("Autenticazione richiesta"));
        mockMvc.perform(get("/actuator/metrics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
        // La documentazione Swagger è spenta di default (in produzione non è pubblica)
        mockMvc.perform(get("/api-docs")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/auth/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authRequired").value(true))
                .andExpect(jsonPath("$.authenticated").value(false));
    }

    @Test
    @DisplayName("Login con passphrase: rifiuta quella sbagliata, con quella giusta il JWT apre le API")
    void shouldLoginWithPassphraseAndAccessApi() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"passphrase\": \"wrong\"}"))
                .andExpect(status().isUnauthorized());

        String body = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"passphrase\": \"my-secret-passphrase\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authMethod").value("PASSPHRASE"))
                .andReturn().getResponse().getContentAsString();
        String token = jsonMapper.readTree(body).get("accessToken").asString();

        mockMvc.perform(get("/api/v1/expenses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/expenses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token + "x"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Login Google: solo l'email in whitelist ottiene il token")
    void shouldEnforceEmailWhitelistOnGoogleLogin() throws Exception {
        when(googleOidcTokenVerifier.verifyIdToken("intruder-google-token"))
                .thenReturn(Optional.of(new GoogleUserIdentity("intruder@gmail.com", "Intruder", true)));
        when(googleOidcTokenVerifier.verifyIdToken("daniele-google-token"))
                .thenReturn(Optional.of(new GoogleUserIdentity("daniele@example.com", "Daniele", true)));

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\": \"intruder-google-token\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\": \"daniele-google-token\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userEmail").value("daniele@example.com"));
    }

    @Test
    @DisplayName("Server MCP: accetta solo la chiave dedicata, non il JWT di login")
    void shouldProtectMcpWithDedicatedToken() throws Exception {
        String userJwt = jwtTokenService.issueToken("daniele@example.com", "PASSPHRASE");

        mockMvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON).content(MCP_INITIALIZE))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/mcp")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userJwt)
                        .contentType(MediaType.APPLICATION_JSON).content(MCP_INITIALIZE))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/mcp")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer test-mcp-token")
                        .header(HttpHeaders.ACCEPT, "application/json, text/event-stream")
                        .contentType(MediaType.APPLICATION_JSON).content(MCP_INITIALIZE))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Troppe passphrase sbagliate bloccano il login con 429, anche con la passphrase giusta")
    void shouldBlockLoginAfterTooManyFailures() throws Exception {
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"passphrase\": \"wrong\"}"))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"passphrase\": \"my-secret-passphrase\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
    }
}
