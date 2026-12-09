# Stilo Stationery

Stilo is a full-stack e-commerce website for premium stationery and creative studio supplies. Customers can browse and search the catalog, save products to a wishlist, manage a cart, check out, and review their orders. Administrators can manage products, inventory, users, and orders.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Java 17, Spring Boot, Spring Security, JWT, Spring Data JPA, Maven |
| Database | MySQL 8.4 |
| API docs | Swagger UI / OpenAPI |
| Deployment | Docker, Docker Compose, Nginx |

## Features

- Account registration, email verification, password reset, JWT authentication, and role-based admin access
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

Edit `.env` and set `MYSQL_ROOT_PASSWORD` and `DB_PASSWORD` to the same password. Generate a JWT secret in PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Copy the generated value into `JWT_SECRET`. Keep `.env` private; it is ignored by Git. `GEMINI_API_KEY` is optional.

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

- `data/schema.sql` creates a basic schema and a small sample catalog. It is intended for manual database setup.
- `data/stilo_db.sql` is a full database dump. It contains `DROP TABLE` statements and user/order data. Importing it replaces existing tables in the selected database; back up existing data first. Do not commit personal or production database dumps.

The Docker Compose setup initializes MySQL and Spring JPA automatically. Do not import either SQL file unless you intend to load/replace database contents.

## Local development

Requirements: Java 17, Node.js 20+, and MySQL 8. Configure `DB_URL`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` as environment variables for the backend. `GEMINI_API_KEY` is optional.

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

- `POST /api/auth/register` — register an account
- `POST /api/auth/login` — log in and receive a JWT
- `GET /api/categories` — list product categories
- `GET /api/products` — list and filter products
- `GET /api/products/search` — search products with pagination and sorting
- `GET /api/products/{id}` — get product details
- `POST /api/orders` — place an order
- `GET /api/orders/my` — view the current user's orders
- Admin routes are protected by role-based authorization; see Swagger UI for the current endpoint list.

For deployment notes and Swagger JWT instructions, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Author

Nguyễn Quốc Duy · [GitHub](https://github.com/QuocDuyNguyen)

Created for educational purposes.
