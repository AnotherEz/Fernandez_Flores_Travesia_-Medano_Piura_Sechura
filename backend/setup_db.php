<?php
// ═══════════════════════════════════════════════════════════════
//  backend/setup_db.php
//  Ejecutar UNA SOLA VEZ para crear la base de datos y la tabla.
//  Abre este archivo en el navegador desde tu servidor.
// ═══════════════════════════════════════════════════════════════
require_once 'config.php';

try {
    $pdo = getDB();
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS tabla_records (
            id              INT AUTO_INCREMENT PRIMARY KEY,
            nombre_jugador  VARCHAR(50)  NOT NULL,
            puntaje_total   INT          NOT NULL,
            tiempo_segundos INT          NOT NULL,
            nivel_alcanzado INT          DEFAULT 2,
            fecha_registro  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");
    echo "<p style='color:green;font-family:sans-serif'>✅ Tabla <strong>tabla_records</strong> creada (o ya existía). Base de datos lista.</p>";
} catch (PDOException $e) {
    http_response_code(500);
    echo "<p style='color:red;font-family:sans-serif'>❌ Error: " . htmlspecialchars($e->getMessage()) . "</p>";
}
