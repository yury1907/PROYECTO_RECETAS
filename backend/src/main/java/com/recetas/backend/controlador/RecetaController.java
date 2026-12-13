package com.recetas.backend.controlador;

import com.recetas.backend.modelo.Receta;
import com.recetas.backend.repositorio.RecetaRepository;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Rutas web de las recetas. */
@RestController
@RequestMapping("/api/recetas")
public class RecetaController {
    private final RecetaRepository repositorio;

    public RecetaController(RecetaRepository repositorio) {
        this.repositorio = repositorio;
    }

    /** GET /api/recetas : todas las recetas. */
    @GetMapping
    public List<Receta> listar() {
        return repositorio.findAll();
    }

    /** GET /api/recetas/{id} : una receta, o error 404. */
    @GetMapping("/{id}")
    public ResponseEntity<Receta> buscar(@PathVariable Long id) {
        return ResponseEntity.of(repositorio.findById(id));
    }
}
