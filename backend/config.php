<?php
// ═══════════════════════════════════════════════════════════════
//  backend/config.php
//  Configuración de conexión a la base de datos MySQL.
//  Edita SOLO este archivo con tus credenciales del servidor.
// ═══════════════════════════════════════════════════════════════

define('DB_HOST', 'localhost');      // host de tu servidor MySQL
define('DB_NAME', 'juego_piurano_db');
define('DB_USER', 'tu_usuario');     // ← cambia aquí
define('DB_PASS', 'tu_contraseña'); // ← cambia aquí
define('DB_CHARSET', 'utf8mb4');

// ── función que retorna una conexión PDO ──────────────────────
function getDB(): PDO {
    $dsn = "mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHARSET;
    $opts = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];
    return new PDO($dsn, DB_USER, DB_PASS, $opts);
}
