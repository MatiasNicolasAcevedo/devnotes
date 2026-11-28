package com.example.devnotes.freenote.version;

import java.time.Clock;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class NoteVersionRetention {
    static final Duration WINDOW = Duration.ofDays(15);
    private final NoteVersionRepository repository;
    private final Clock clock;

    NoteVersionRetention(NoteVersionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT2M")
    void removeExpiredVersions() {
        repository.deleteExpired(clock.instant().truncatedTo(ChronoUnit.MICROS).minus(WINDOW), null);
    }
}
