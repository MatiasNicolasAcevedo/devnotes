package com.example.devnotes.freenote.version;

import com.example.devnotes.security.AuthOpenApi;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import java.util.List;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class NoteVersionOpenApi {
    @Bean
    OpenApiCustomizer noteVersionOpenApiCustomizer() {
        return api -> {
            for (String route : List.of(NoteVersionController.SAVE, NoteVersionController.RESTORE)) {
                var item = api.getPaths().get("/api/spaces/{space}" + route);
                if (item != null && item.getPost() != null) {
                    item.getPost()
                            .setSecurity(List.of(new SecurityRequirement()
                                    .addList(AuthOpenApi.SESSION_COOKIE)
                                    .addList(AuthOpenApi.CSRF_HEADER)));
                }
            }
        };
    }
}
