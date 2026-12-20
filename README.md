# Pet Marketplace API (`petShop_v2`)

بک‌اند REST برای مارکت‌پلیس حیوانات خانگی — NestJS + PostgreSQL + Redis + Prisma.

مخزن: [github.com/saman-alayee/petShop_v2](https://github.com/saman-alayee/petShop_v2)

---

## لینک‌های مفید (بعد از اجرا)

| سرویس | آدرس |
| --- | --- |
| API | http://localhost:3000 |
| **Swagger UI** | **http://localhost:3000/docs** |
| OpenAPI JSON | http://localhost:3000/openapi.json |
| Health | http://localhost:3000/health/live |

---

## پیش‌نیازها

- **Node.js 22 LTS** (پیشنهادی) — از [nodejs.org](https://nodejs.org) نصب کن  
  چک: `node -v` باید `v22.x` یا `v24.x` باشد
- **npm 10+** (همراه Node می‌آید)
- PostgreSQL روی `localhost:5432`
- Redis روی `localhost:6379`

> برای نصب پکیج‌ها به Python / Visual Studio Build Tools نیاز نیست  
> (از `@node-rs/argon2` با باینری آماده استفاده می‌شود).

---

## نصب پکیج‌ها (مهم)

```bash
git clone https://github.com/saman-alayee/petShop_v2.git
cd petShop_v2
npm install
```

اگر `npm install` خطا داد، به ترتیب این‌ها را بزن:

```bash
# ۱) پاک‌سازی و نصب تمیز
rm -rf node_modules package-lock.json
npm cache clean --force
npm install

# ۲) اگر هنوز peer dependency گیر داد
npm install --legacy-peer-deps
```

روی Windows PowerShell:

```powershell
Remove-Item -Recurse -Force node_modules, package-lock.json -ErrorAction SilentlyContinue
npm cache clean --force
npm install
```

فایل `.npmrc` داخل ریپو از قبل `legacy-peer-deps=true` دارد تا نصب روان‌تر باشد.  
بعد از `npm install`، اسکریپت `postinstall` خودش `prisma generate` را اجرا می‌کند.

---

## راه‌اندازی کامل API

### ۱) محیط

```bash
cp .env.example .env
```

حداقل این‌ها را در `.env` تنظیم کن:

```env
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/petmarketplace?schema=public
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me-to-a-long-random-secret-at-least-32chars
SWAGGER_ENABLED=true
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

دیتابیس را بساز:

```sql
CREATE DATABASE petmarketplace;
```

یا:

```bash
node scripts/setup-local-db.mjs
```

### ۲) Migration + Seed + اجرا

```bash
npx prisma migrate deploy
npm run seed
npm run start:dev
```

یا یک‌جا (بعد از تنظیم `.env` و آماده بودن Postgres/Redis):

```bash
npm run setup
npm run start:dev
```

سپس Swagger:

👉 **[http://localhost:3000/docs](http://localhost:3000/docs)**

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

```bash
curl -X POST http://localhost:3000/auth/sign-in \
  -H "Content-Type: application/json" \
  -d "{\"identifier\":\"admin@pet.local\",\"password\":\"correct-horse-battery-staple\"}"
```

در Swagger با **Authorize** توکن `accessToken` را به‌صورت Bearer بگذار.

---

## ثبت‌نام و ورود با شماره موبایل

در تنظیمات محیط سرور، `MELIPAYAMAK_API_KEY` را با کلید API و
`MELIPAYAMAK_OTP_BODY_ID` را با شناسهٔ عددی الگوی تأییدشدهٔ دارای یک متغیر
برای کد تنظیم کن. سپس `npx prisma migrate deploy` را اجرا کن.
[راهنمای الگوی ملی‌پیامک](https://www.melipayamak.com/blog/posts/sms-with-pattern-mode/)

برای ارسال از وب‌سرویس پنل اصلی، `MELIPAYAMAK_USERNAME` را با نام کاربری
پنل تنظیم کن. در این حالت بک‌اند کلید API را برای احراز هویت می‌فرستد.
وقتی نام کاربری خالی باشد، بک‌اند از API کنسول استفاده می‌کند.
[مستندات ارسال با الگو از پنل](https://www.melipayamak.com/api/sendbybasenumber2/)

| درخواست | بدنه | نتیجه |
| --- | --- | --- |
| `POST /auth/phone/sign-up/request` | `{ "phoneNumber": "09…", "password": "…" }` | درخواست کد ثبت‌نام. پاسخ `202` شامل `registrationToken` است |
| `POST /auth/phone/sign-up/verify` | `{ "phoneNumber": "09…", "code": "123456", "registrationToken": "…" }` | ایجاد حساب و صدور توکن ورود با پاسخ `201` |
| `POST /auth/phone/sign-in/password` | `{ "phoneNumber": "09…", "password": "…" }` | ورود مستقیم با رمز ثابت |
| `POST /auth/phone/sign-in/request` | `{ "phoneNumber": "09…" }` | درخواست کد ورود برای حساب موجود |
| `POST /auth/phone/sign-in/verify` | `{ "phoneNumber": "09…", "code": "123456" }` | تأیید کد و صدور توکن ورود |
| `PATCH /auth/me` | فیلدهای اختیاری `firstName`، `lastName`، `email` و `address` | تکمیل پروفایل بعد از ورود. نیازمند Bearer |
| `POST /auth/phone/link/request` | `{ "phoneNumber": "09…", "password": "…" }` | ارسال کد برای اتصال شماره. نیازمند Bearer |
| `POST /auth/phone/link/verify` | `{ "phoneNumber": "09…", "code": "123456" }` | ثبت شماره پس از تأیید کد. نیازمند Bearer |

فرانت برای مرحلهٔ تأیید ثبت‌نام، `registrationToken` آخرین درخواست را همراه
کد می‌فرستد. ثبت‌نام موفق و هر دو روش ورود `accessToken` و `refreshToken`
برمی‌گردانند. ایمیل پروفایل برای اطلاعات تماس است.
رمز ثابت جدید در ثبت‌نام یا بازیابی باید ۸ تا ۱۶ کاراکتر باشد.

حساب‌های قبلی بدون شماره همچنان از `POST /auth/sign-in` با ایمیل و رمز
وارد می‌شوند تا یک‌بار شماره را با دو درخواست اتصال تأیید کنند. پس از
اتصال شماره، از مسیرهای ورود با موبایل استفاده می‌کنند.

شمارهٔ ایران با ارقام فارسی و انگلیسی و پیش‌شمارهٔ `+98` پذیرفته می‌شود.
کد شش‌رقمی پنج دقیقه اعتبار دارد، پس از پنج تلاش ناموفق منقضی می‌شود
و فاصلهٔ درخواست پیامک برای هر شماره حداقل ۶۰ ثانیه است.

---

## دستورات مفید

| دستور | کار |
| --- | --- |
| `npm install` | نصب وابستگی‌ها + `prisma generate` |
| `npm run setup` | install + migrate + seed |
| `npm run start:dev` | اجرای توسعه |
| `npm run build` | بیلد پروداکشن |
| `npm run typecheck` | چک تایپ |
| `npm run lint` | ESLint |
| `npm test` | تست واحد |
| `node scripts/smoke-test.mjs` | تست زنده endpointها |

---

## عیب‌یابی نصب

| خطا | راه حل |
| --- | --- |
| `ERESOLVE` / peer dependency | `npm install --legacy-peer-deps` |
| `Cannot find module 'argon2'` | ریپو را `git pull` کن؛ پکیج درست `@node-rs/argon2` است |
| Prisma client پیدا نمی‌شود | `npx prisma generate` |
| Node قدیمی | Node 22 نصب کن و ترمینال را دوباره باز کن |
| قفل خراب | `node_modules` و `package-lock.json` را پاک کن و دوباره `npm install` |

---

## مسیرهای اصلی API

| Prefix | مخاطب |
| --- | --- |
| `/auth/*` | احراز هویت |
| `/products`, `/pets`, `/shelters`, `/blog/*` | ویترین عمومی |
| `/me/*` | پنل ارائه‌دهنده |
| `/admin/*` | پنل ادمین |
| `/health/*` | سلامت سرویس |

## مستندات قرارداد

- [`docs/final-api/README.md`](docs/final-api/README.md)
- Auth: [`docs/final-api/final-auth-system/README.md`](docs/final-api/final-auth-system/README.md)
