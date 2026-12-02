package com.daniele.expensetracker.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class LoginAttemptLimiterTest {

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-02T10:00:00Z");

        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
    }

    @Test
    @DisplayName("Dopo N errori il login si blocca e si sblocca alla fine della finestra")
    void shouldBlockAfterMaxFailuresAndUnlockAfterWindow() {
        MutableClock clock = new MutableClock();
        LoginAttemptLimiter limiter = new LoginAttemptLimiter(3, Duration.ofMinutes(15), clock);

        limiter.recordFailure();
        clock.advance(Duration.ofMinutes(1));
        limiter.recordFailure();
        assertThat(limiter.retryAfter()).isEmpty();
        limiter.recordFailure();
        assertThat(limiter.retryAfter()).contains(Duration.ofMinutes(14));

        clock.advance(Duration.ofMinutes(14));
        assertThat(limiter.retryAfter()).isEmpty();
    }

    @Test
    @DisplayName("Un login riuscito azzera il conteggio")
    void shouldResetOnSuccess() {
        LoginAttemptLimiter limiter = new LoginAttemptLimiter(2, Duration.ofMinutes(15), new MutableClock());
        limiter.recordFailure();
        limiter.recordFailure();
        assertThat(limiter.retryAfter()).isPresent();
        limiter.reset();
        assertThat(limiter.retryAfter()).isEmpty();
    }
}
