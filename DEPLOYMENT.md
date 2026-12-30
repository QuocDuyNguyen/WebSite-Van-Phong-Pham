# Stilo deployment

## Docker Compose

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.example` to `.env`.
2. Set `MYSQL_ROOT_PASSWORD` and `DB_PASSWORD` in `.env`.
3. Set `CLERK_ISSUER` and `VITE_CLERK_PUBLISHABLE_KEY` from the Clerk development instance configured for Stilo. The publishable key is public and is embedded in the frontend image; never put a Clerk secret key in Vite variables.
4. Clerk handles account creation, email verification, sign-in, and password reset. The backend links verified Clerk email addresses to existing SQL users and keeps their order history and database roles.
5. Start the full stack:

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

## Product image correction

The product image correction is in `data/migrations/20261209_fix_product_images.sql`. After importing an existing database dump, apply the migration once:

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=TCP -h 127.0.0.1 -uroot "$MYSQL_DATABASE"' < data/migrations/20261209_fix_product_images.sql
```

The corrected product photos are served from `frontend/public/images/`.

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

Authentication, email verification, and password reset are handled by Clerk. SQL stores the Clerk user ID alongside existing customer records; no order or review rows are migrated.

## Product image uploads

Admin uploads accept JPEG/PNG images up to 5 MB. Docker Compose stores them in `stilo_uploads`; set `UPLOAD_DIR` to choose a different local directory.

## Swagger authentication

1. Sign in to Stilo in the browser.
2. In that tab's developer console, run `await window.Clerk.session.getToken()` and copy the returned token.
3. Open Swagger UI and choose **Authorize**.
4. Paste the token as a Bearer token. The API validates its Clerk issuer and signature.

# SePay sandbox

Configure `SEPAY_MERCHANT_ID`, `SEPAY_SECRET_KEY` and `SEPAY_ENVIRONMENT=sandbox` in the local `.env` file. Never commit real credentials. Register and enable the sandbox payment gateway in the SePay dashboard first.

Configure its IPN URL to point to `https://<public-backend>/api/payment/sepay/ipn` with the `SECRET_KEY` authentication type. SePay cannot send IPN notifications directly to `localhost`; use a publicly reachable HTTPS endpoint or a suitable test tunnel. A browser redirect alone never marks the order as paid.

Each SePay order stores the USD/VND rate, rate timestamp and rounded VND amount at order creation. If the rate service cannot provide a recent rate, checkout fails rather than substituting a guessed rate. Payment notices must match the saved VND amount, currency, invoice and transaction status. When payment arrives after cancellation, it is recorded as `refund_pending` for manual reconciliation; it does not recreate the reservation or automatically return money.

The existing `stilo_db.sql` and any other database data must be backed up before applying new Liquibase migrations to a database containing orders.
