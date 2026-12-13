package com.recetas.backend.repositorio;

import com.recetas.backend.modelo.Acceso;
import org.springframework.data.jpa.repository.JpaRepository;

/** Consultas a la tabla "acceso". */
public interface AccesoRepository extends JpaRepository<Acceso, Long> {
}
