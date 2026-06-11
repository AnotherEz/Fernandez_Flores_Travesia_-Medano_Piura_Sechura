// ═══════════════════════════════════════════════════════════════
//  js/db.js  –  Comunicación asíncrona con el backend MySQL
//
//  Edita API_URL si tu backend está en otro directorio o servidor.
// ═══════════════════════════════════════════════════════════════

const DB_API = (() => {
  // URL del script PHP (relativa al index.html)
  const API_URL = 'backend/records.php';

  // ── Guarda un récord en MySQL ─────────────────────────────────
  // Retorna { ok: true, data: { id } } o { ok: false, data: "mensaje" }
  async function guardarRecord({ nombre, puntaje, tiempo, nivel = 2 }) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_jugador:  nombre.trim().slice(0, 50),
          puntaje_total:   Math.max(0, Math.round(puntaje)),
          tiempo_segundos: Math.max(0, Math.round(tiempo)),
          nivel_alcanzado: nivel,
        }),
      });
      return await res.json();
    } catch (err) {
      console.warn('[DB] Error al guardar récord:', err.message);
      return { ok: false, data: 'Sin conexión al servidor.' };
    }
  }

  // ── Obtiene el top-10 de récords ──────────────────────────────
  async function obtenerTop10() {
    try {
      const res = await fetch(API_URL);
      return await res.json();
    } catch (err) {
      console.warn('[DB] Error al obtener récords:', err.message);
      return { ok: false, data: [] };
    }
  }

  return { guardarRecord, obtenerTop10 };
})();
