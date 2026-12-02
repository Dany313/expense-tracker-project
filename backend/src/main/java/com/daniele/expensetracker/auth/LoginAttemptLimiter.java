package com.daniele.expensetracker.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limita i tentativi di login con passphrase sbagliata per impedire di indovinarla a forza di prove.
 * <p>
 * Il conteggio è globale e non per indirizzo IP: dietro Vercel e Traefik l'IP del client arriva
 * in un header che un attaccante può falsificare. Per un'app con un solo utente il limite globale
 * è la protezione più semplice e affidabile. Al massimo blocca il login per qualche minuto, mentre
 * i token già emessi continuano a funzionare.
 */
@Component
public class LoginAttemptLimiter {

    private final int maxFailures;
    private final Duration window;
    private final Clock clock;
    private final Deque<Instant> failures = new ArrayDeque<>();

    @Autowired
    public LoginAttemptLimiter(
            @Value("${auth.login-max-failures:10}") int maxFailures,
            @Value("${auth.login-window-minutes:15}") long windowMinutes
    ) {
        this(maxFailures, Duration.ofMinutes(windowMinutes), Clock.systemUTC());
    }

    LoginAttemptLimiter(int maxFailures, Duration window, Clock clock) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
    }

    /** Se il login è bloccato, restituisce quanto manca allo sblocco. */
    public synchronized Optional<Duration> retryAfter() {
        Instant now = clock.instant();
        prune(now);
        if (failures.size() < maxFailures) {
            return Optional.empty();
        }
        return Optional.of(Duration.between(now, failures.peekFirst().plus(window)));
    }

    public synchronized void recordFailure() {
        Instant now = clock.instant();
        prune(now);
        failures.addLast(now);
    }

    public synchronized void reset() {
        failures.clear();
    }

    private void prune(Instant now) {
        Instant limit = now.minus(window);
        while (!failures.isEmpty() && !failures.peekFirst().isAfter(limit)) {
            failures.removeFirst();
        }
    }
}
