# Travesía 4x4 – Médanos de Sechura
**Videojuego Web · Tecnología y Desarrollo Web · UNP 2026**

## Estructura de archivos

```
travesia4x4/
├── index.html                ← Estructura del juego (HTML)
├── css/
│   └── estilos.css           ← Estilos (CSS)
├── js/
│   ├── juego.js              ← Lógica del juego (Canvas + Game Loop)
│   ├── sonidos.js            ← Motor de audio (Web Audio API)
│   └── db.js                 ← Comunicación async con MySQL (fetch)
├── backend/
│   ├── config.php            ← 🔑 Credenciales MySQL (editar aquí)
│   ├── setup_db.php          ← Crea la tabla (ejecutar 1 vez)
│   └── records.php           ← API REST: GET top-10 / POST guardar
├── assets/
│   └── sonidos/              ← Carpeta para archivos de audio
│       ├── fondo.mp3         ← (opcional) música de fondo piurana
│       ├── salto.mp3         ← (opcional) sonido de salto
│       ├── choque.mp3        ← (opcional) sonido de choque
│       ├── agua.mp3          ← (opcional) sonido al recoger bidón
│       ├── rampa.mp3         ← (opcional) rampa colocada
│       ├── victoria.mp3      ← (opcional) jingle de victoria
│       └── derrota.mp3       ← (opcional) jingle de derrota
├── bitacora.html
├── diagrama_contexto.html
├── glosario.html
├── mini_manual.html
└── descripcion_juego.txt
```

## Cómo instalar y ejecutar

### 1. Configurar la base de datos
Edita `backend/config.php` con tus credenciales:
```php
define('DB_HOST', 'localhost');
define('DB_NAME', 'juego_piurano_db');
define('DB_USER', 'tu_usuario');
define('DB_PASS', 'tu_contraseña');
```
Luego abre `backend/setup_db.php` en el navegador (una sola vez) para crear la tabla.

### 2. Agregar sonidos opcionales (recomendado)
Los sonidos se generan automáticamente con Web Audio API,
pero puedes reemplazarlos por archivos .mp3 propios.
Coloca los archivos en `assets/sonidos/` y descomenta
el bloque correspondiente en `js/sonidos.js`.

**Sugerencias de sonidos piuranos para `fondo.mp3`:**
- Grabación ambiental del desierto de Sechura (viento, arena)
- Marinera norteña instrumental
- Tonada de tondero piurano

Puedes buscar en: freesound.org, pixabay.com/music, o grabar tú mismo.

### 3. Abrir el juego
- **Localmente con PHP:** `php -S localhost:8080` → abrir http://localhost:8080
- **En servidor web:** sube la carpeta al servidor Apache/Nginx con PHP
- **GitHub Pages:** solo el frontend (sin base de datos); el backend PHP no funciona en Pages

## Esquema de base de datos

```sql
CREATE DATABASE IF NOT EXISTS juego_piurano_db;
USE juego_piurano_db;

CREATE TABLE IF NOT EXISTS tabla_records (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    nombre_jugador  VARCHAR(50)  NOT NULL,
    puntaje_total   INT          NOT NULL,
    tiempo_segundos INT          NOT NULL,
    nivel_alcanzado INT          DEFAULT 2,
    fecha_registro  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## Cómo funciona el guardado de récords

Al completar el Nivel 2, aparece un campo para ingresar el nombre.
Al presionar "Guardar récord", el juego hace:
```
POST backend/records.php
{ "nombre_jugador": "...", "puntaje_total": 540, "tiempo_segundos": 61, "nivel_alcanzado": 2 }
```
El PHP valida los datos con sentencias preparadas (protección SQL injection)
y los inserta en MySQL. Luego muestra el Top 10.

## Mecánica resumida

| Nivel | Cómo ganar | Cómo perder |
|-------|-----------|-------------|
| 1 | Sobrevivir 90 segundos con ≥1 vida | Quedarse sin las 3 vidas (choques + motor fundido) |
| 2 | Completar las 3 fases sin agotar intentos | Agotar los 3 intentos por tiempo en cualquier fase |

## Despliegue en GitHub

```bash
git init
git remote add origin https://github.com/TU_USUARIO/travesia4x4.git
git add .
git commit -m "Feat: Juego Travesía 4x4 Médanos de Sechura con Canvas, MySQL y Web Audio"
git push -u origin main
```
