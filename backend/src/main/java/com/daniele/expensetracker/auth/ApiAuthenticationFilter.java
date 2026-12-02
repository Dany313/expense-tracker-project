package com.daniele.expensetracker.auth;

import com.daniele.expensetracker.auth.GoogleOidcTokenVerifier.GoogleUserIdentity;
import com.daniele.expensetracker.auth.JwtTokenService.VerifiedPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Protegge tutto il backend tranne login, healthcheck e documentazione API.
 * <ul>
 *   <li>{@code /mcp/**}: richiede la chiave dedicata {@code auth.mcp-token} (per assistenti AI esterni).
 *       Se la chiave non è configurata, il server MCP resta chiuso.</li>
 *   <li>tutto il resto: richiede il JWT emesso dal login (passphrase o Google).</li>
 * </ul>
 */
@Component
public class ApiAuthenticationFilter extends OncePerRequestFilter {

    public static final String AUTHENTICATED_EMAIL_ATTR = "auth.authenticated.email";
    private static final String BEARER_PREFIX = "Bearer ";

    private final boolean authEnabled;
    private final String allowedEmail;
    private final String mcpToken;
    private final JwtTokenService jwtTokenService;
    private final GoogleOidcTokenVerifier googleOidcTokenVerifier;

    public ApiAuthenticationFilter(
            @Value("${auth.enabled:true}") boolean authEnabled,
            @Value("${auth.allowed-email:daniele@example.com}") String allowedEmail,
            @Value("${auth.mcp-token:}") String mcpToken,
            JwtTokenService jwtTokenService,
            GoogleOidcTokenVerifier googleOidcTokenVerifier
    ) {
        this.authEnabled = authEnabled;
        this.allowedEmail = allowedEmail != null ? allowedEmail.trim().toLowerCase() : "";
        this.mcpToken = mcpToken != null ? mcpToken.trim() : "";
        this.jwtTokenService = jwtTokenService;
        this.googleOidcTokenVerifier = googleOidcTokenVerifier;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String path = request.getRequestURI();
        return path.startsWith("/api/v1/auth")
                || path.startsWith("/actuator/health")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/api-docs");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!authEnabled) {
            request.setAttribute(AUTHENTICATED_EMAIL_ATTR, allowedEmail);
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        String rawToken = authHeader != null && authHeader.startsWith(BEARER_PREFIX)
                ? authHeader.substring(BEARER_PREFIX.length()).trim()
                : null;

        if (request.getRequestURI().startsWith("/mcp")) {
            if (mcpToken.isBlank()) {
                writeProblemDetail(response, HttpStatus.FORBIDDEN, "Server MCP disattivato",
                        "Nessuna chiave MCP configurata sul server (MCP_ACCESS_TOKEN)", request.getRequestURI());
                return;
            }
            if (rawToken == null || !MessageDigest.isEqual(
                    rawToken.getBytes(StandardCharsets.UTF_8), mcpToken.getBytes(StandardCharsets.UTF_8))) {
                writeProblemDetail(response, HttpStatus.UNAUTHORIZED, "Chiave MCP non valida",
                        "Invia l'header Authorization: Bearer <chiave MCP>", request.getRequestURI());
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        if (rawToken == null) {
            writeProblemDetail(
                    response,
                    HttpStatus.UNAUTHORIZED,
                    "Autenticazione richiesta",
                    "Effettua il login (Google o passphrase) e invia l'header Authorization: Bearer <token>",
                    request.getRequestURI()
            );
            return;
        }

        // 1. JWT emesso dal nostro login
        Optional<VerifiedPrincipal> jwt = jwtTokenService.verifyToken(rawToken);
        if (jwt.isPresent()) {
            String email = jwt.get().subjectEmail().toLowerCase();
            if (!isEmailAllowed(email)) {
                writeProblemDetail(response, HttpStatus.FORBIDDEN, "Utente non autorizzato",
                        "L'account " + email + " non è autorizzato ad accedere a questo Expense Tracker",
                        request.getRequestURI());
                return;
            }
            request.setAttribute(AUTHENTICATED_EMAIL_ATTR, email);
            filterChain.doFilter(request, response);
            return;
        }

        // 2. In alternativa, un ID Token Google valido per l'email autorizzata
        Optional<GoogleUserIdentity> googleIdentity = googleOidcTokenVerifier.verifyIdToken(rawToken);
        if (googleIdentity.isPresent()) {
            String email = googleIdentity.get().email().toLowerCase();
            if (!isEmailAllowed(email)) {
                writeProblemDetail(response, HttpStatus.FORBIDDEN, "Account Google non in whitelist",
                        "L'account Google " + email + " non corrisponde all'utente autorizzato",
                        request.getRequestURI());
                return;
            }
            request.setAttribute(AUTHENTICATED_EMAIL_ATTR, email);
            filterChain.doFilter(request, response);
            return;
        }

        writeProblemDetail(
                response,
                HttpStatus.UNAUTHORIZED,
                "Token non valido o scaduto",
                "Il token Bearer fornito non è valido o è scaduto. Effettua nuovamente l'accesso.",
                request.getRequestURI()
        );
    }

    public boolean isEmailAllowed(String email) {
        if (allowedEmail.isBlank()) {
            return true;
        }
        return allowedEmail.equalsIgnoreCase(email.trim());
    }

    private void writeProblemDetail(
            HttpServletResponse response,
            HttpStatus status,
            String title,
            String detail,
            String instance
    ) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("""
                {
                  "type": "about:blank",
                  "title": "%s",
                  "status": %d,
                  "detail": "%s",
                  "instance": "%s",
                  "timestamp": "%s"
                }
                """.formatted(title, status.value(), detail, instance, Instant.now()));
    }
}
