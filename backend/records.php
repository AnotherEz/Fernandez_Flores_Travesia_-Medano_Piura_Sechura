<?php
// ═══════════════════════════════════════════════════════════════
//  backend/records.php
//  API REST mínima para guardar y consultar récords.
//
//  POST  → guarda un nuevo récord.
//  GET   → devuelve el top-10.
// ═══════════════════════════════════════════════════════════════
require_once 'config.php';

header('Content-Type: application/json; charset=utf-8');
// Permitir peticiones desde el mismo origen (ajusta si usas otro dominio)
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ── helper de respuesta ──────────────────────────────────────
function resp(bool $ok, $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo = getDB();

    // ── GET: top-10 récords ───────────────────────────────────
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query(
            "SELECT nombre_jugador, puntaje_total, tiempo_segundos,
                    nivel_alcanzado, fecha_registro
             FROM tabla_records
             ORDER BY puntaje_total DESC
             LIMIT 10"
        );
        resp(true, $stmt->fetchAll());
    }

    // ── POST: guardar récord ──────────────────────────────────
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $raw = file_get_contents('php://input');
        $body = json_decode($raw, true);

        // validación básica
        $nombre  = trim($body['nombre_jugador'] ?? '');
        $puntaje = intval($body['puntaje_total']   ?? 0);
        $tiempo  = intval($body['tiempo_segundos'] ?? 0);
        $nivel   = intval($body['nivel_alcanzado'] ?? 2);

        if ($nombre === '' || strlen($nombre) > 50) {
            resp(false, 'Nombre inválido (1-50 caracteres).', 422);
        }
        if ($puntaje < 0 || $puntaje > 999999) {
            resp(false, 'Puntaje fuera de rango.', 422);
        }
        if ($tiempo < 0 || $tiempo > 3600) {
            resp(false, 'Tiempo fuera de rango.', 422);
        }

        // sentencia preparada → protección contra inyección SQL
        $stmt = $pdo->prepare(
            "INSERT INTO tabla_records
                 (nombre_jugador, puntaje_total, tiempo_segundos, nivel_alcanzado)
             VALUES (:nombre, :puntaje, :tiempo, :nivel)"
        );
        $stmt->execute([
            ':nombre'  => $nombre,
            ':puntaje' => $puntaje,
            ':tiempo'  => $tiempo,
            ':nivel'   => $nivel,
        ]);

        resp(true, ['id' => $pdo->lastInsertId()], 201);
    }

    resp(false, 'Método no permitido.', 405);

} catch (PDOException $e) {
    // nunca exponer el mensaje de error real en producción
    error_log($e->getMessage());
    resp(false, 'Error interno del servidor.', 500);
}
