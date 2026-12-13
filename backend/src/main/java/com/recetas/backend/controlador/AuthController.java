package com.recetas.backend.controlador;

import com.recetas.backend.modelo.Acceso;
import com.recetas.backend.modelo.Usuario;
import com.recetas.backend.repositorio.AccesoRepository;
import com.recetas.backend.repositorio.UsuarioRepository;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

/** Registro e inicio de sesión. */
@RestController
@RequestMapping("/api")
public class AuthController {
    /** Datos que llegan en la petición. */
    public record Datos(String nombre, String email, String password) {}

    private final UsuarioRepository usuarios;
    private final AccesoRepository accesos;
    private final BCryptPasswordEncoder cifrador = new BCryptPasswordEncoder();

    public AuthController(UsuarioRepository usuarios, AccesoRepository accesos) {
        this.usuarios = usuarios;
        this.accesos = accesos;
    }

    /** POST /api/registro : crea un usuario. */
    @PostMapping("/registro")
    public ResponseEntity<?> registro(@RequestBody Datos d) {
        String nombre = limpiar(d.nombre());
        String email = limpiar(d.email()).toLowerCase();
        String clave = d.password() == null ? "" : d.password();

        if (nombre.isEmpty() || nombre.length() > 80) return error(HttpStatus.BAD_REQUEST, "Escribe tu nombre.");
        if (email.length() > 150 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            return error(HttpStatus.BAD_REQUEST, "Correo no válido.");
        if (clave.length() < 8 || clave.length() > 70 || !clave.matches(".*[A-Za-z].*") || !clave.matches(".*\\d.*"))
            return error(HttpStatus.BAD_REQUEST, "La contraseña necesita 8 caracteres o más, con letras y números.");
        if (usuarios.findByEmail(email).isPresent())
            return error(HttpStatus.CONFLICT, "Ese correo ya está registrado.");

        Usuario u = new Usuario();
        u.nombre = nombre;
        u.email = email;
        u.password = cifrador.encode(clave);
        usuarios.save(u);
        accesos.save(new Acceso(u));
        return ResponseEntity.status(HttpStatus.CREATED).body(u);
    }

    /** POST /api/login : comprueba correo y contraseña. */
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Datos d) {
        String email = limpiar(d.email()).toLowerCase();
        Usuario u = usuarios.findByEmail(email).orElse(null);
        if (u == null || d.password() == null || !cifrador.matches(d.password(), u.password))
            return error(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos.");
        accesos.save(new Acceso(u));
        return ResponseEntity.ok(u);
    }

    private static String limpiar(String texto) {
        return texto == null ? "" : texto.trim();
    }

    private static ResponseEntity<?> error(HttpStatus estado, String mensaje) {
        return ResponseEntity.status(estado).body(Map.of("error", mensaje));
    }
}
