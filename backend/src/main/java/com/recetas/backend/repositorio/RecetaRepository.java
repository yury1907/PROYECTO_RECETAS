package com.recetas.backend.repositorio;

import com.recetas.backend.modelo.Receta;
import org.springframework.data.jpa.repository.JpaRepository;

/** Consultas a la tabla "receta" (guardar, buscar, borrar) sin escribir SQL. */
public interface RecetaRepository extends JpaRepository<Receta, Long> {
}
