package com.recetas.backend.modelo;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

/** Una receta. Se guarda en la tabla "receta". */
@Entity
public class Receta {
    @Id
    public Long id;
    public String nombre;
    public String categoria;
    public Integer tiempo; // minutos
    public String dificultad;
    public String emoji;
    public String color;
    @Column(length = 500)
    public String descripcion;
    public String imagen;
    public String posicion;

    /** Se guardan en la tabla "receta_ingredientes", en orden. */
    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn
    public List<String> ingredientes = new ArrayList<>();

    /** Se guardan en la tabla "receta_pasos", en orden. */
    @ElementCollection(fetch = FetchType.EAGER)
    @OrderColumn
    @Column(length = 300)
    public List<String> pasos = new ArrayList<>();
}
