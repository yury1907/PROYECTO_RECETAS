package com.recetas.backend.config;

import com.recetas.backend.modelo.Receta;
import com.recetas.backend.repositorio.RecetaRepository;
import java.io.InputStream;
import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Al arrancar, copia recetas.json a MySQL si la tabla está vacía. */
@Configuration
public class CargaInicial {
    @Bean
    CommandLineRunner cargarRecetas(RecetaRepository repositorio) {
        return args -> {
            if (repositorio.count() > 0) return;
            try (InputStream json = new ClassPathResource("recetas.json").getInputStream()) {
                List<Receta> recetas = JsonMapper.builder().build()
                        .readValue(json, new TypeReference<List<Receta>>() {});
                repositorio.saveAll(recetas);
            }
        };
    }
}
