package com.recetas.backend.modelo;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Un usuario registrado. Se guarda en la tabla "usuario". */
@Entity
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 80)
    public String nombre;

    @Column(nullable = false, unique = true, length = 150)
    public String email;

    /** Contraseña cifrada. @JsonIgnore evita enviarla al navegador. */
    @JsonIgnore
    @Column(nullable = false, length = 100)
    public String password;

    public LocalDateTime creado = LocalDateTime.now();
}
