package com.example.devnotes.ai;

import java.util.Map;
import java.util.UUID;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("devnotes.ai")
record AiProperties(
        boolean enabled,
        UUID pilotId,
        boolean testProvider,
        boolean noteExcerptsEnabled,
        Map<String, Provider> providers) {
    AiProperties {
        providers = providers == null ? Map.of() : Map.copyOf(providers);
    }

    Provider provider(String id) {
        return providers.getOrDefault(id, new Provider(false, "", ""));
    }

    record Provider(boolean enabled, String key, String accountId) {
        Provider {
            key = key == null ? "" : key;
            accountId = accountId == null ? "" : accountId;
        }

        @Override
        public String toString() {
            return "AiProviderConfiguration";
        }
    }
}
