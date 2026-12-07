# Stilo deployment

## Docker Compose

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.example` to `.env`.
2. Replace `MYSQL_ROOT_PASSWORD`, `DB_PASSWORD`, and `JWT_SECRET` in `.env`.
3. Start the full stack:

```bash
docker compose up --build
```

The services are available at:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

Stop the stack with:

```bash
docker compose down
```

Use `docker compose down -v` only when the MySQL data volume should also be deleted.

## Local development

Requirements: Java 17, Node.js 20+, and MySQL 8.

Backend:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Run verification:

```powershell
cd backend
.\mvnw.cmd test

cd ..\frontend
npm run build
```

## Product search API

The existing `GET /api/products` endpoint remains compatible with the frontend and returns an array.

The paginated endpoint is:

```text
GET /api/products/search?search=pen&category=Studio%20Tools&page=0&size=12&sortBy=createdAt&direction=desc
```

Allowed sort fields: `id`, `name`, `price`, `rating`, `stockQuantity`, and `createdAt`. Page size is limited to 100.

## Swagger JWT

1. Call `POST /api/auth/login`.
2. Copy the returned token.
3. Open Swagger UI and choose **Authorize**.
4. Paste the JWT token. Swagger sends it as a Bearer token.
