# Normalizador de Datos

App full stack para subir un exportable (`.xlsx` o `.csv`), visualizarlo como tabla y copiar
cualquier fila como bloques `Columna: Valor` listos para pegar en otra herramienta, sin perder
el contexto de cada columna.

## Capturas

![Vista 1](docs/shot-1.png)
![Vista 2](docs/shot-2.png)

![Vista principal de la app](docs/screenshot.png)

## Stack

- **Frontend:** React + Vite (JavaScript puro, sin dependencias extra de UI)
- **Backend:** FastAPI
- **Base de datos:** PostgreSQL (SQLAlchemy). En desarrollo local sin Postgres, cae automáticamente a SQLite (`backend/dev.db`).
- **Despliegue objetivo:** Railway (un servicio para `backend/`, uno para `frontend/`, un plugin de Postgres)

## Estructura

```
backend/     API FastAPI, parsing de archivos, modelos y rutas
frontend/    SPA React (sidebar redimensionable, tabla, copiar fila)
```

## Backend — desarrollo local

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate       # Windows
pip install -r requirements.txt
copy .env.example .env       # ajusta DATABASE_URL si usas Postgres local
uvicorn app.main:app --reload
```

La API queda en `http://localhost:8000`. Salud: `GET /health`.

> **Importante:** el backend necesita las variables de entorno de autenticación para arrancar en producción, y en desarrollo usa credenciales locales por conveniencia. Copia `backend/.env.example` a `backend/.env` y rellena los placeholders.

Endpoints principales:

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | — | Inicia sesión y emite cookie `access_token` |
| POST | `/api/auth/logout` | ✅ | Cierra sesión (borra cookie) |
| GET | `/api/auth/me` | ✅ | Devuelve el usuario autenticado |
| POST | `/api/sessions/upload` | ✅ | Sube y procesa un `.xlsx`/`.csv`, crea una sesión |
| GET | `/api/sessions` | ✅ | Lista las sesiones (para el sidebar) |
| GET | `/api/sessions/{id}` | ✅ | Metadatos de la sesión (título, columnas, totales) — sin filas |
| GET | `/api/sessions/{id}/rows?offset=&limit=` | ✅ | Página de filas (por defecto 500 a la vez) |
| PATCH | `/api/sessions/{id}` | ✅ | Renombra una sesión |
| DELETE | `/api/sessions/{id}` | ✅ | Elimina una sesión |

### Optimización para archivos pesados

- **Parseo en streaming**: `.xlsx` se lee con `openpyxl` en modo `read_only` y `.csv` con el módulo `csv`, fila por fila — nunca se materializa el archivo completo en memoria (a diferencia de cargarlo entero con pandas).
- **Filas en su propia tabla**: cada fila vive en `upload_rows` (una fila SQL por fila del archivo) en vez de un JSON gigante por sesión, así que la inserción se hace en lotes de 1000 y la lectura se pagina con `LIMIT`/`OFFSET` real en SQL.
- **Carga progresiva en el frontend**: al abrir una sesión, la tabla pide páginas de 500 filas en segundo plano y las va agregando; nunca espera una respuesta con todas las filas de una sola vez.
- **Virtualización de filas**: el frontend solo renderiza las filas visibles en pantalla (`useVirtualRows`), así que un archivo con miles de filas y decenas de columnas no genera miles de nodos DOM de una sola vez.

## Frontend — desarrollo local

```bash
cd frontend
npm install
copy .env.example .env       # VITE_API_URL debe apuntar al backend
npm run dev
```

La SPA queda en `http://localhost:5173`.

## Despliegue en Railway

1. Sube este repo a GitHub.
2. En Railway, crea un proyecto nuevo y agrega:
   - **Plugin PostgreSQL** (Railway genera `DATABASE_URL` automáticamente).
   - **Servicio `backend`**: apunta el root directory a `backend/`. Railway detecta el `Dockerfile` y `railway.toml` (build con Docker, healthcheck en `/health`, reinicio automático ante fallos). Variables de entorno:
     - `DATABASE_URL` → referencia la del plugin de Postgres (`${{Postgres.DATABASE_URL}}`)
     - `CORS_ORIGINS` → URL pública del servicio frontend (ej. `https://tu-frontend.up.railway.app`)
   - **Servicio `frontend`**: apunta el root directory a `frontend/`. Variables de entorno:
     - `VITE_API_URL` → URL pública del servicio backend (ej. `https://tu-backend.up.railway.app`)
3. Despliega ambos servicios. El backend crea las tablas automáticamente al iniciar (con reintentos si Postgres aún no acepta conexiones).
4. Verifica `GET /health` en el backend y abre la URL pública del frontend.

### Notas de resiliencia

- El backend reintenta la creación de tablas hasta 5 veces antes de seguir arrancando, para tolerar que Postgres tarde en estar listo tras un deploy.
- Los archivos con filas/columnas vacías se limpian automáticamente; errores de parseo devuelven un mensaje claro en vez de un 500 genérico.
- Límite de subida configurable vía `MAX_UPLOAD_MB` (por defecto 50 MB).

### Variables de entorno del backend

Copia `backend/.env.example` a `backend/.env` y asigna:

| Variable | Qué es |
|---|---|
| `DATABASE_URL` | URL de PostgreSQL. En local cae a SQLite (`sqlite:///./dev.db`) si no está definida. |
| `CORS_ORIGINS` | Origen exacto del frontend, ej. `http://localhost:5173`. **Nunca `*`** en producción. |
| `MAX_UPLOAD_MB` | Tamaño máximo de archivo (default 50). |
| `ENV` | `development` o `production`. |
| `AUTH_USERNAME` | Usuario permitido para login. |
| `AUTH_PASSWORD_HASH` | Hash bcrypt de la contraseña (no el texto plano). Se genera con `python -c "import bcrypt; print(bcrypt.hashpw(b'TU_PASSWORD', bcrypt.gensalt()).decode())"`. |
| `SECRET_KEY` | Secreto aleatorio para firmar JWT. Genera con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Duración de la sesión (default 480 min = 8 h). |

En `production`, el backend **falla intencionalmente** al arrancar si faltan `AUTH_PASSWORD_HASH` o `SECRET_KEY`, o si `CORS_ORIGINS` es `*`, para evitar desplegar una instancia desprotegida.
