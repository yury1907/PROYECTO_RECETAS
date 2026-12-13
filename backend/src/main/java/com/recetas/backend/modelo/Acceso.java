package com.recetas.backend.modelo;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Cada vez que un usuario entra a la página. Tabla "acceso". */
@Entity
public class Acceso {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(optional = false)
    public Usuario usuario;

    public LocalDateTime fecha = LocalDateTime.now();

    public Acceso() {}

    public Acceso(Usuario usuario) {
        this.usuario = usuario;
    }
}
