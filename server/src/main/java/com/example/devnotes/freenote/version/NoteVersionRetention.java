package com.example.devnotes.freenote.version;

import java.time.Clock;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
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

    @Bean
    static TaskScheduler noteVersionTaskScheduler() {
        var scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("note-version-retention-");
        return scheduler;
    }

    @Scheduled(scheduler = "noteVersionTaskScheduler", fixedDelayString = "PT1H", initialDelayString = "PT2M")
    void removeExpiredVersions() {
        repository.deleteExpired(clock.instant().truncatedTo(ChronoUnit.MICROS).minus(WINDOW), null);
    }
}
