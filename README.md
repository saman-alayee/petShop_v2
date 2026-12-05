# Pet Marketplace API (`petShop_v2`)

بک‌اند REST برای مارکت‌پلیس حیوانات خانگی — NestJS + PostgreSQL + Redis + Prisma.

مخزن: [github.com/saman-alayee/petShop_v2](https://github.com/saman-alayee/petShop_v2)

قراردادها از `docs/final-api/` (کسب‌وکار) و `docs/final-api/final-auth-system/` (احراز هویت) پیروی می‌کنند.

---

## لینک‌های مفید (بعد از راه‌اندازی)

| سرویس | آدرس |
| --- | --- |
| API | http://localhost:3000 |
| **Swagger UI** | **http://localhost:3000/docs** |
| OpenAPI JSON | http://localhost:3000/openapi.json |
| Health (live) | http://localhost:3000/health/live |
| Health (ready) | http://localhost:3000/health/ready |

---

## پیش‌نیازها

- Node.js **22+**
- PostgreSQL **16/17** در حال اجرا روی `localhost:5432`
- Redis در حال اجرا روی `localhost:6379`
- npm

> Docker اختیاری است؛ اگر Postgres/Redis محلی داری، نیازی به Docker نیست.

---

## راه‌اندازی

### ۱) کلون و نصب

```bash
git clone https://github.com/saman-alayee/petShop_v2.git
cd petShop_v2
npm install
cp .env.example .env
```

### ۲) تنظیم `.env`

حداقل این مقادیر را درست کن:

```env
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/petmarketplace?schema=public
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me-to-a-long-random-secret-at-least-32chars
SWAGGER_ENABLED=true
CORS_ORIGINS=http://localhost:3000
```

دیتابیس را بساز (یک‌بار):

```sql
CREATE DATABASE petmarketplace;
```

یا با اسکریپت کمکی (اگر یوزر `postgres`/`postgres` محلی داری):

```bash
node scripts/setup-local-db.mjs
```

### ۳) Migration و Seed

```bash
npx prisma migrate deploy
npx prisma generate
npm run seed
```

### ۴) اجرای API

```bash
npm run start:dev
```

سپس Swagger را باز کن:

👉 **Swagger UI:** [http://localhost:3000/docs](http://localhost:3000/docs)

در Swagger با دکمه **Authorize** توکن Bearer بگذار (بعد از `POST /auth/sign-in`).

---

## کاربران Seed (فقط dev)

رمز همه: `correct-horse-battery-staple`

| Email | Role |
| --- | --- |
| admin@pet.local | admin |
| seller@pet.local | seller |
| lister@pet.local | pet_lister |
| shelter@pet.local | shelter_operator |
| customer@pet.local | customer |

نمونه ورود:

```bash
curl -X POST http://localhost:3000/auth/sign-in \
  -H "Content-Type: application/json" \
  -d "{\"identifier\":\"admin@pet.local\",\"password\":\"correct-horse-battery-staple\"}"
```

---

## تست سریع

```bash
# API باید روشن باشد
node scripts/smoke-test.mjs
node scripts/verify-db.mjs
```

---

## Stack

- Node 22, NestJS 11, TypeScript strict
- PostgreSQL + Prisma
- Redis (قفل‌ها / rate limit)
- Argon2id + jose JWT
- `application/problem+json` برای خطاها + هدر `x-request-id`

## مسیرهای اصلی

| Prefix | مخاطب |
| --- | --- |
| `/auth/*` | احراز هویت (قرارداد ثابت) |
| `/products`, `/pets`, `/shelters`, `/blog/*`, `/catalog/*` | ویترین عمومی |
| `/me/*` | پنل ارائه‌دهنده (own) |
| `/admin/*` | پنل ادمین (any + grant صریح) |
| `/health/*` | سلامت سرویس |

## اسکریپت‌ها

| Script | کار |
| --- | --- |
| `npm run start:dev` | توسعه (watch) |
| `npm run build` / `start:prod` | پروداکشن |
| `npm run typecheck` | بررسی تایپ |
| `npm run lint` | ESLint |
| `npm test` | تست واحد |
| `npm run prisma:migrate` | migration توسعه |
| `npm run seed` | داده نمونه |
| `npm run openapi:export` | خروجی OpenAPI |

## معماری

```mermaid
flowchart LR
  Client[Next.js / NextAuth] -->|Bearer access token| API[NestJS API]
  API --> PG[(PostgreSQL)]
  API --> Redis[(Redis)]
  API --> Mail[Mail console/SMTP]
```

## مستندات قرارداد

- کسب‌وکار: [`docs/final-api/README.md`](docs/final-api/README.md)
- Auth: [`docs/final-api/final-auth-system/README.md`](docs/final-api/final-auth-system/README.md)
