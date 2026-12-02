# Workout Tracker

Вебзастосунок для трекінгу тренувань: журналювання підходів, повторень і ваги, автоматичний розрахунок
тоннажу, тижневого обсягу та оцінки одноповторного максимуму, графіки прогресу й підказки щодо збільшення навантаження.

Курсова робота «Розробка web застосунку для трекінгу тренувань (workout tracker)», ЛНУ імені Івана Франка.

**Розгорнутий застосунок:** <https://workout-tracker-parandii.onrender.com> · [інструкція користувача](docs/user-guide.md)

![CI](https://github.com/1nputlag/workout-tracker/actions/workflows/ci.yml/badge.svg)

## Стек

| Частина | Технології |
|---|---|
| Сервер | Node.js, Express, TypeScript, Zod, JWT, bcrypt, Prisma 7 + PostgreSQL |
| Клієнт | React, Vite, TypeScript, Tailwind CSS 4, TanStack Query, React Router, Recharts |
| Тести | Vitest, Supertest (unit + API), Playwright (e2e) |
| Розгортання | Docker, GitHub Actions, Render + Neon (хмара) або Docker Compose + Caddy (власний сервер), HTTPS |

## Структура

```
server/   REST API, алгоритми розрахунків, модульні й інтеграційні тести
client/   React-застосунок
e2e/      наскрізні тести Playwright
perf/     навантажувальний тест часу відгуку (NFR-01)
deploy/   Caddyfile для розгортання на власному сервері
docs/     вимоги, опис API, інструкції, діаграми (етап 4), знімки макетів
scripts/  перевірка розгорнутого застосунку (smoke.mjs), створення issues

Dockerfile               єдиний образ для розгортання: API + клієнт
render.yaml              опис сервісу для Render
docker-compose.yml       розробка й тести: база, сервер, клієнт (nginx)
docker-compose.prod.yml  власний сервер: база, застосунок, Caddy з HTTPS
```

## Запуск

Вимоги: Docker, Node.js 22.

```bash
cp .env.example .env              # задайте JWT_SECRET і POSTGRES_PASSWORD (openssl rand -hex 32)
docker compose up -d --build      # база, сервер і клієнт у фоні: http://localhost:8080
docker compose stop               # зупинити; docker compose up -d — запустити знову
```

Після оновлення коду (`git pull`) запускайте з `--build`, щоб образи перезібралися.

Розробка (база в Docker, сервер і клієнт — локально з автоперезавантаженням):

```bash
cp .env.example .env                      # задайте JWT_SECRET; DATABASE_URL уже вказує на localhost
docker compose up -d db                   # лише PostgreSQL на 127.0.0.1:5433

# термінал 1 — сервер: http://localhost:3000 (довідники заповнюються автоматично)
cd server && npm ci && npm run db:deploy && npm run dev

# термінал 2 — клієнт з автоперезавантаженням: http://localhost:5173
cd client && npm ci && npm run dev
```

Без `DATABASE_URL` сервер працює зі сховищем у пам'яті (дані зникають після перезапуску).

Зміна схеми бази: відредагуйте `server/prisma/schema.prisma`, потім `npm run db:migrate -- --name <що_змінено>`
(створює нову міграцію в `server/prisma/migrations` — її комітять разом зі схемою).

## Розгортання

Коротко (докладно — [docs/deployment.md](docs/deployment.md)):

- **Хмара (Render + Neon):** база в Neon → Render: New → Blueprint → цей репозиторій → вставити `DATABASE_URL`.
  Далі кожен `git push` у `develop` після успішного CI розгортається автоматично.
- **Власний сервер:** у `.env` задати `POSTGRES_PASSWORD`, `JWT_SECRET`, `DOMAIN` →
  `docker compose -f docker-compose.prod.yml up -d --build`. Сертифікат HTTPS Caddy отримає сам.
- **Перевірка:** `node scripts/smoke.mjs --base https://workout-tracker-parandii.onrender.com`

## Тести

```bash
cd server && npm test             # модульні та API-тести (сховище в пам'яті)
cd server && npm run test:cov     # з покриттям (пороги в vitest.config.ts)

# ті самі тести на PostgreSQL (так їх запускає CI); база workout_test очищається перед запуском
docker compose exec db createdb -U app workout_test
cd server && DATABASE_URL=postgresql://app:<пароль>@localhost:5433/workout_test npm run db:deploy
TEST_DATABASE_URL=postgresql://app:<пароль>@localhost:5433/workout_test npm test
cd client && npm test             # модульні тести клієнта (форматування, одиниці, дати)
cd e2e && npm ci && npx playwright install && npm test   # потрібен запущений застосунок (docker compose up)
# або проти режиму розробки: BASE_URL=http://localhost:5173 npx playwright test --project=chromium

# навантажувальний тест часу відгуку (NFR-01), потрібен запущений застосунок; ~1 хв
node perf/load-test.mjs                          # http://localhost:8080
node perf/load-test.mjs --base http://localhost:3000 --users 10
```

## Документація

- [Інструкція з інсталяції, розгортання та експлуатації](docs/deployment.md)
- [Інструкція користувача](docs/user-guide.md)
- [Вимоги та беклог](docs/requirements.md)
- [Опис REST API](docs/api.md)
- [Макети UI/UX у Figma](https://www.figma.com/design/akYq5DlUrpRdkYPWbryUO1) — 18 екранів для комп'ютера і 9 мобільних
- Діаграми етапу 4: `docs/diagrams` (джерела — `docs/sources`), знімки основних екранів: `docs/ui_screens`

## Стан реалізації

| Фаза | Що зроблено |
|---|---|
| Фаза 1 — сервер | Prisma + PostgreSQL, профіль і одиниці ваги, вправи, програми, фільтри історії; 133 тести на PostgreSQL |
| Фаза 2 — клієнт | Вхід і реєстрація, «Прогрес» із графіками, журнал тренування, історія, бібліотека вправ; 18 e2e-сценаріїв |
| Фаза 3 — програми і профіль | Сторінка програм із редактором, тренування за програмою, сторінка профілю (імʼя, одиниці ваги); 25 e2e-сценаріїв |
| Фаза 4 — нефункціональні вимоги | Навантажувальний тест (p95 ≤ 300 мс), робота без мережі з чергою підходів, доступність усіх екранів; 30 e2e-сценаріїв |
| Етап 10 — розгортання | Єдиний образ API + клієнт, HTTPS (Render або Caddy), HSTS і заголовки безпеки, перевірка в CI, інструкції з розгортання й для користувача; виконано 22 з 22 вимог |

Деталі за кожною вимогою — у [docs/requirements.md](docs/requirements.md).
