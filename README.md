# Stilo Stationery

Stilo is a full-stack e-commerce website for premium stationery and creative studio supplies. Customers can browse and search the catalog, save products to a wishlist, manage a cart, check out, and review their orders. Administrators can manage products, inventory, users, and orders.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Java 17, Spring Boot, Spring Security, Clerk JWT validation, Spring Data JPA, Maven |
| Database | MySQL 8.4 |
| API docs | Swagger UI / OpenAPI |
| Deployment | Docker, Docker Compose, Nginx |

## Features

- Clerk account registration, email verification, password reset, and role-based admin access
- Product catalog with categories, search, filtering, sorting, pagination, details, and recommendations
- Wishlist, cart, checkout, coupons, and payment methods
- Transactional order and inventory handling, order tracking, and eligible product reviews
- Admin dashboard for inventory, orders, coupons, product combos, category promotions, and reports
- Product image upload and REST API documentation with Swagger UI

## Run with Docker

### Requirements

- Docker Desktop with Docker Compose
- Git

Clone the repository and enter its folder:

```powershell
git clone https://github.com/QuocDuyNguyen/WebSite-Van-Phong-Pham.git
cd WebSite-Van-Phong-Pham
```

Create the local environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set `MYSQL_ROOT_PASSWORD` and `DB_PASSWORD` to the same password. Keep `CLERK_ISSUER` and `VITE_CLERK_PUBLISHABLE_KEY` set to the Stilo Clerk development instance shown in `.env.example`.

Keep `.env` private; it is ignored by Git. `GEMINI_API_KEY` is optional. The Clerk publishable key is intended for frontend use; never add a Clerk secret key to `.env.example` or frontend build arguments.

Build and start all services:

```powershell
docker compose up --build -d
```

Open the application and API tools:

- Storefront: <http://localhost:5173>
- Backend API: <http://localhost:8080>
- Swagger UI: <http://localhost:8080/swagger-ui/index.html>

Check services and logs:

```powershell
docker compose ps
docker compose logs -f backend
```

Stop the services:

```powershell
docker compose down
```

MySQL data is stored in a Docker volume and remains when containers are stopped. `docker compose down -v` deletes that volume and its database contents.

## Database files

- Liquibase runs XML changeSets from `backend/src/main/resources/db/changelog` at backend startup. The initial migration creates the catalog tables and seeds 75 products and 3 categories on a fresh database.
- Add future schema or data changes as a new, ordered XML changeSet under `backend/src/main/resources/db/changelog/changes`; Liquibase records applied changeSets and does not replay them on restart.
- `data/seed_demo_users.sql` is optional and for local development only. It adds five Clerk test customers and one demo admin role mapping. Create matching test identities in Clerk first, then run it manually; never import it in production.
- `data/schema.sql` is a manual SQL setup/seed fallback; the Docker application uses Liquibase instead.
- `data/stilo_db.sql` is a full database dump and may contain user/order data and destructive `DROP TABLE` statements. Do not commit or import it for routine setup.

The Docker Compose setup initializes MySQL, runs Liquibase migrations, and lets Spring JPA update the remaining application tables. It does not create demo user accounts. To add local Clerk role mappings after the containers are running:

```powershell
docker compose cp data/seed_demo_users.sql mysql:/tmp/seed_demo_users.sql
docker compose exec mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < /tmp/seed_demo_users.sql'
```

The demo identities use Clerk's test email pattern and contain no reusable passwords. Their local database roles are linked to Clerk on first sign-in by matching the verified email.

## Local development

Requirements: Java 17, Node.js 20+, and MySQL 8. Configure `DB_URL`, `DB_USER`, `DB_PASSWORD`, and `CLERK_ISSUER` as environment variables for the backend. Set `VITE_CLERK_PUBLISHABLE_KEY` for the frontend build. `GEMINI_API_KEY` is optional.

Start the backend in PowerShell:

```powershell
cd backend
./mvnw.cmd spring-boot:run
```

In a separate terminal, start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

The Vite development server runs at <http://localhost:5173> and proxies `/api` requests to `http://localhost:8080`.

## API quick reference

- `GET /api/auth/me` — return the current Clerk-linked Stilo user profile and database role
- `GET /api/categories` — list product categories
- `GET /api/products` — list and filter products
- `GET /api/products/search` — search products with pagination and sorting
- `GET /api/products/{id}` — get product details
- `POST /api/orders` — place an order
- `GET /api/orders/my` — view the current user's orders
- Admin routes are protected by role-based authorization; see Swagger UI for the current endpoint list.

For deployment notes and Swagger Clerk token instructions, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Author

Nguyễn Quốc Duy · [GitHub](https://github.com/QuocDuyNguyen)

Created for educational purposes.
