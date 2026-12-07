# Stilo Stationery

Stilo is a full-stack stationery e-commerce application. Customers can browse and search products, manage a wishlist and cart, place orders, and track order history. Administrators can manage products, inventory, users, and order status.

## Technology

- Frontend: React 19, TypeScript, Vite, Tailwind CSS   
- Backend: Java 17, Spring Boot, Spring Security, JWT, Spring Data JPA, Maven
- Database: MySQL 8.4
- API documentation: Swagger / OpenAPI
- Deployment: Docker and Docker Compose

## Run with Docker

Requirements: Docker Desktop with Docker Compose.

1. Clone the repository and open its directory.
2. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env`. Set `MYSQL_ROOT_PASSWORD` and `DB_PASSWORD` to the same value. Generate a JWT signing secret in PowerShell:

   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   [Convert]::ToBase64String($bytes)
   $rng.Dispose()
   ```

   Put the generated string in `JWT_SECRET`. Keep `.env` private and do not commit it. `GEMINI_API_KEY` is optional.

4. Build and start the services:

   ```powershell
   docker compose up --build -d
   ```

Open the app at `http://localhost:5173`. The backend runs at `http://localhost:8080`; Swagger UI is at `http://localhost:8080/swagger-ui/index.html`.

To inspect services and logs:

```powershell
docker compose ps
docker compose logs -f backend
```

Stop the services with `docker compose down`. The MySQL data is kept in a Docker volume. `docker compose down -v` also deletes that database volume.

## Local development

Requirements: Java 17, Node.js 20+, and MySQL 8. Set `DB_URL`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` in the environment before starting the backend. Optional configuration includes `GEMINI_API_KEY` and `JWT_EXPIRATION`.

Backend (PowerShell):

```powershell
cd backend
./mvnw.cmd spring-boot:run
```

Frontend, in a separate terminal:

```powershell
cd frontend
npm ci
npm run dev
```

## Main features

- User registration, login, JWT authentication, and role-based admin access
- Product catalog, category filtering, product search, and recommendations
- Cart, wishlist, checkout, stock handling, and order history
- Admin dashboard, inventory, user, and order management
- Paginated product search API and Swagger documentation

## Project layout

```text
frontend/   React and TypeScript application
backend/    Spring Boot REST API and automated tests
docker-compose.yml
DEPLOYMENT.md
```

## API quick reference

- `POST /api/auth/register` and `POST /api/auth/login`
- `GET /api/categories`
- `GET /api/products` and `GET /api/products/search`
- `POST /api/orders` and `GET /api/orders/my`
- Admin endpoints are under `/api/admin/**` and require admin authorization.

For detailed deployment and API notes, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Author

Nguyễn Quốc Duy · [GitHub](https://github.com/QuocDuyNguyen)

This project was developed for educational purposes.
