# 📘 Workout Tracker

> Вебзастосунок для трекінгу силових тренувань: журналювання підходів у браузері, автоматичний розрахунок і графіки показників навантаження.

![CI](https://github.com/1nputlag/workout-tracker/actions/workflows/ci.yml/badge.svg)

**Розгорнутий застосунок:** <https://workout-tracker-parandii.onrender.com>

---

## 👤 Автор

- **ПІБ**: Парандій Михайло
- **Група**: ФеІ-24
- **Керівник**: Чмихало Олександр Сергійович, асистент кафедри системного проектування
- **Дата виконання**: 13.12.2026

Курсова робота «Розробка web застосунку для трекінгу тренувань (workout tracker)», ЛНУ імені Івана Франка.

---

## 📌 Загальна інформація

- **Тип проєкту**: вебзастосунок (односторінковий клієнт + REST API)
- **Мова програмування**: TypeScript (Node.js 22 + React 18)
- **Фреймворки / Бібліотеки**: Express, Prisma 7, PostgreSQL 16, Zod, JWT, bcrypt, React, Vite, Tailwind CSS 4, TanStack Query, React Router, Recharts
- **Тестування**: Vitest, Supertest, Playwright, axe-core
- **Розгортання**: Docker, GitHub Actions, Render + Neon (хмара) або Docker Compose + Caddy (власний сервер), HTTPS

---

## 🧠 Опис функціоналу

- 🔐 Реєстрація та вхід за електронною поштою й паролем (JWT, bcrypt)
- 🏋️ Журнал тренування: вправа, вага й повторення, нумерація підходів, завершення, скасування й повторне відкриття
- 📋 Тренувальні програми з редактором і запуск тренування за програмою
- 📚 Бібліотека вправ із пошуком, фільтром за групою мʼязів і власними вправами
- 📈 Головна сторінка «Прогрес»: тоннаж, тижневий обсяг підходів за групами мʼязів, графік оцінки одноповторного максимуму (1ПМ) за формулою Епли
- 💡 Підказка щодо збільшення ваги за моделлю прогресії ACSM
- 🗂️ Історія тренувань із фільтрами за періодом, вправою, групою мʼязів і статусом
- ⚖️ Одиниці ваги кг / фунти в профілі
- 📶 Робота без мережі: підходи стають у чергу й надсилаються після відновлення зʼєднання
- 📱 Адаптивний інтерфейс для компʼютера, планшета й смартфона, доступність за WCAG 2.1 AA

---

## 🧱 Опис основних класів / файлів

| Клас / Файл | Призначення |
|---|---|
| `server/src/index.ts` | Точка входу сервера: змінні середовища, вибір сховища, запуск HTTP |
| `server/src/app.ts` | Збирання застосунку Express: маршрути, автентифікація, обробка помилок |
| `server/src/routes/*.ts` | REST API маршрути: автентифікація й профіль, вправи, програми, тренування |
| `server/src/validation/schemas.ts` | Схеми Zod для перевірки вхідних даних |
| `server/src/services/stats.ts` | Розрахунок тоннажу, тижневого обсягу, 1ПМ і підказки прогресії |
| `server/src/domain/workoutState.ts` | Автомат станів тренування (виконується, завершене, скасоване) |
| `server/src/repo/prisma.ts` | Доступ до PostgreSQL через Prisma, транзакції й блокування |
| `server/src/repo/memory.ts` | Сховище в памʼяті для швидких тестів і запуску без бази |
| `server/src/web.ts` | Роздавання клієнта, заголовки безпеки (CSP, HSTS), перенаправлення на HTTPS |
| `server/prisma/schema.prisma` | Схема бази даних (7 сутностей) і міграції |
| `client/src/main.tsx` | Точка входу клієнта |
| `client/src/pages/*.tsx` | Сторінки: вхід, прогрес, тренування, історія, вправи, програми, редактор програми, профіль |
| `client/src/lib/queries.ts` | Запити до API, кешування та черга підходів (TanStack Query) |
| `client/src/lib/online.ts` | Стан мережі й повтор запитів після відновлення зʼєднання |
| `e2e/` | Наскрізні тести Playwright (30 сценаріїв) |
| `perf/load-test.mjs` | Навантажувальний тест часу відгуку |
| `Dockerfile`, `render.yaml`, `docker-compose*.yml` | Образ застосунку та опис розгортання |

---

## ▶️ Як запустити проєкт «з нуля»

### 1. Встановлення інструментів

- Git
- Docker Desktop (Windows, macOS) або Docker Engine + Docker Compose (Linux)
- Node.js 22 + npm — лише для режиму розробки й тестів

### 2. Клонування репозиторію

```bash
git clone https://github.com/1nputlag/workout-tracker.git
cd workout-tracker
```

### 3. Створення `.env` файлу

```bash
cp .env.example .env
```

У файлі `.env` задайте щонайменше:

```
POSTGRES_PASSWORD=довгий-пароль
JWT_SECRET=результат команди openssl rand -hex 32
```

### 4. Запуск у Docker

```bash
docker compose up -d --build
```

Застосунок відкриється за адресою <http://localhost:8080>. Зупинити — `docker compose stop`, запустити знову — `docker compose up -d`. Після `git pull` запускайте з `--build`.

### 5. Режим розробки (за потреби)

```bash
docker compose up -d db                                   # лише PostgreSQL на 127.0.0.1:5433

# термінал 1 — сервер http://localhost:3000
cd server && npm ci && npm run db:deploy && npm run dev

# термінал 2 — клієнт з автоперезавантаженням http://localhost:5173
cd client && npm ci && npm run dev
```

Без `DATABASE_URL` сервер працює зі сховищем у памʼяті (дані зникають після перезапуску). Зміна схеми бази: відредагуйте `server/prisma/schema.prisma` і виконайте `npm run db:migrate -- --name <що_змінено>`.

### 6. Тести

```bash
cd server && npm test             # модульні та API-тести
cd server && npm run test:cov     # з покриттям коду
cd client && npm test             # модульні тести клієнта
cd e2e && npm ci && npx playwright install && npm test   # наскрізні, потрібен запущений застосунок
node perf/load-test.mjs           # навантажувальний тест, потрібен запущений застосунок
```

### 7. Розгортання

- **Хмара (Render + Neon):** створити базу в Neon → Render: New → Blueprint → цей репозиторій → вставити `DATABASE_URL`. Далі кожен `git push` у `develop` після успішного CI розгортається автоматично.
- **Власний сервер:** у `.env` задати `POSTGRES_PASSWORD`, `JWT_SECRET`, `DOMAIN` і виконати `docker compose -f docker-compose.prod.yml up -d --build`; сертифікат HTTPS Caddy отримає сам.
- **Перевірка:** `node scripts/smoke.mjs --base https://workout-tracker-parandii.onrender.com`

Докладно — [docs/deployment.md](docs/deployment.md).

---

## 🔌 API приклади

Базова адреса — `/api`, формат — JSON. Усі маршрути, крім `/api/health` і `/api/auth/*`, потребують заголовка `Authorization: Bearer <токен>`. Повний опис — [docs/api.md](docs/api.md).

### 🔐 Авторизація

**POST /api/auth/register**

```json
{
  "email": "user@example.com",
  "password": "correct-horse-1",
  "displayName": "Михайло"
}
```

**POST /api/auth/login**

```json
{
  "email": "user@example.com",
  "password": "correct-horse-1"
}
```

**Response:**

```json
{
  "token": "jwt_token_here",
  "user": { "id": "…", "email": "user@example.com", "displayName": "Михайло", "weightUnit": "kg" }
}
```

### 🏋️ Тренування

**POST /api/workouts** — почати тренування (тіло `{}` або `{ "programId": "…" }`).

**POST /api/workouts/:id/sets** — записати підхід:

```json
{
  "exerciseId": "…",
  "weightKg": 80,
  "reps": 8
}
```

**POST /api/workouts/:id/finish** — завершити тренування.

**GET /api/workouts?page=1&from=&to=&exerciseId=&muscleGroupId=&status=** — історія з фільтрами.

### 📈 Статистика

**GET /api/stats/progress?from=&to=&tzOffsetMin=120&exerciseId=**

```json
{
  "workouts": 3,
  "sets": 66,
  "weeklyVolume": { "2026-W42|1": 14 },
  "weeklyTonnage": { "2026-W42": 14820 },
  "oneRepMax": { "2026-10-16": 101.33 }
}
```

**GET /api/exercises/:id/hint** — підказка щодо збільшення ваги.

---

## 🖱️ Інструкція для користувача

1. **Вхід** — вкладки «Вхід» і «Реєстрація»: електронна пошта, пароль (не менше 8 символів), імʼя.

2. **Прогрес (головна)**:
   - показники тижня, графік оцінки 1ПМ для обраної вправи, підходи за групами мʼязів
   - кнопка `Нове тренування` → `Швидкий старт` або `За програмою «…»`

3. **Тренування**:
   - оберіть вправу, введіть вагу й повторення, натисніть `Зберегти підхід`
   - наступний підхід заповнюється попередніми значеннями; без мережі підхід стає в чергу
   - `Завершити тренування` переносить його в історію

4. **Інші розділи**:
   - `Історія` — тренування з фільтрами за датами, вправою й групою мʼязів
   - `Вправи` — пошук, фільтр за групою мʼязів, власні вправи
   - `Програми` — створення й редагування програм
   - `Профіль` — імʼя, одиниці ваги (кг / фунти), вихід

Докладно — [docs/user-guide.md](docs/user-guide.md).

---

## 📷 Приклади / скриншоти

- Вхід — ![Вхід](docs/ui_screens/Login.png)
- Головна сторінка «Прогрес» — ![Прогрес](docs/ui_screens/Main.png)
- Журнал тренування — ![Тренування](docs/ui_screens/Workout.png)
- Історія тренувань — ![Історія](docs/ui_screens/History.png)
- Бібліотека вправ — ![Вправи](docs/ui_screens/Exercises.png)
- Тренування на смартфоні — ![Смартфон](docs/ui_screens/WorkoutMobile.png)

Макети UI/UX у Figma: <https://www.figma.com/design/akYq5DlUrpRdkYPWbryUO1> (18 екранів для компʼютера і 9 мобільних).

---

## 🧪 Проблеми і рішення

| Проблема | Рішення |
|---|---|
| Сервер не запускається: «Змінна середовища JWT_SECRET обовʼязкова» | Задати `JWT_SECRET` у `.env` (`openssl rand -hex 32`) |
| Порт 5433 уже зайнятий | Змінити `DB_PORT` і порт у `DATABASE_URL` у файлі `.env` |
| Після `git pull` у Docker стара версія | Запустити `docker compose up -d --build` |
| Перше відкриття сайту на Render триває до хвилини | Безкоштовний сервіс «заснув»; налаштувати моніторинг `/api/health` |
| Помилка P1001: немає зʼєднання з базою | Перевірити `DATABASE_URL` і параметр `sslmode=require` |
| Міграції зависають на Neon | Узяти рядок прямого підключення, а не з пулом зʼєднань |
| Забагато переадресацій у браузері | Проксі не передає `X-Forwarded-Proto`; задати правильне `TRUST_PROXY` |
| Caddy не отримує сертифікат | Спрямувати DNS-запис на сервер і відкрити порти 80 і 443 |

---

## 🧾 Використані джерела / література

- American College of Sports Medicine. Progression models in resistance training for healthy adults (2009)
- Schoenfeld B. J. та ін. Dose-response relationship between weekly resistance training volume and increases in muscle mass (2017)
- Mayhew J. L. та ін. Accuracy of prediction equations for determining one repetition maximum bench press in women before and after resistance training (2008)
- Michie S. та ін. Effective techniques in healthy eating and physical activity interventions (2009)
- Документація Express, Prisma, React, TanStack Query, Playwright
- OWASP. HTTP Security Response Headers Cheat Sheet
- Повний список (47 джерел) — у тексті курсової роботи

---

## 📄 Документація

- [Вимоги та беклог](docs/requirements.md) — 22 вимоги (FR, UI, NFR) і їх виконання
- [Опис REST API](docs/api.md)
- [Інструкція з інсталяції, розгортання та експлуатації](docs/deployment.md)
- [Інструкція користувача](docs/user-guide.md)
- Діаграми: `docs/diagrams` (джерела — `docs/sources`)
