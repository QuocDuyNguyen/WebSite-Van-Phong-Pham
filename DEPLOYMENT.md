# Stilo deployment

## Docker Compose

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.example` to `.env`.
2. Replace `MYSQL_ROOT_PASSWORD`, `DB_PASSWORD`, and `JWT_SECRET` in `.env`.
3. To enable account verification and password reset email, set `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, and `MAIL_PASSWORD`. Registration is disabled until SMTP is configured. Use an app password for providers such as Gmail.
4. Start the full stack:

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
Product uploads are kept in the `stilo_uploads` Docker volume. Do not remove volumes if uploaded images should be retained.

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

Optional filters: `minPrice`, `maxPrice`, `inStock=true`, and `minRating`. Allowed sort fields: `id`, `name`, `price`, `rating`, `stockQuantity`, `createdAt`, and `category`. Page size is limited to 100.

## Coupons and reports

Admins can create coupons with `POST /api/admin/coupons`; customers can preview them with `POST /api/coupons/validate`. Checkout revalidates the code, locks its usage row, and recalculates all prices on the server.

`GET /api/admin/reports?from=YYYY-MM-DD&to=YYYY-MM-DD` returns sales totals, average order value, daily revenue, and best sellers. Revenue counts `paid`, `shipped`, and `delivered` orders; pending and cancelled orders are excluded.

## Account email

Verification and password reset links expire after 30 minutes. Database rows store token hashes only. Configure SMTP environment variables before enabling registration. Login throttling and account email request limits are per backend instance.

## Product image uploads

Admin uploads accept JPEG/PNG images up to 5 MB. Docker Compose stores them in `stilo_uploads`; set `UPLOAD_DIR` to choose a different local directory.

## Swagger JWT

1. Call `POST /api/auth/login`.
2. Copy the returned token.
3. Open Swagger UI and choose **Authorize**.
4. Paste the JWT token. Swagger sends it as a Bearer token.
