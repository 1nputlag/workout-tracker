// Точка входу сервера. Усі налаштування — через змінні середовища (див. docs/deployment.md).
import { createApp } from './app.js';
import { createMemoryRepo } from './repo/memory.js';
import type { Repo } from './repo/types.js';

const env = process.env;
const jwtSecret = env.JWT_SECRET;
if (!jwtSecret) {
  console.error('Змінна середовища JWT_SECRET обовʼязкова');
  process.exit(1);
}
if (env.NODE_ENV === 'production' && jwtSecret.length < 32) {
  console.warn('JWT_SECRET коротший за 32 символи — для робочого середовища згенеруйте довший: openssl rand -hex 32');
}

// З DATABASE_URL — PostgreSQL через Prisma; без неї — сховище в пам'яті (лише для швидкої локальної розробки, дані зникають після перезапуску)
async function createRepo(): Promise<{ repo: Repo; close: () => Promise<void> }> {
  const url = env.DATABASE_URL;
  if (!url) {
    console.warn('DATABASE_URL не задано: використовується сховище в пам’яті');
    return { repo: createMemoryRepo(), close: async () => {} };
  }
  const { createPrismaClient, createPrismaRepo } = await import('./repo/prisma.js');
  const { seedDefaults } = await import('./repo/seed.js');
  const db = createPrismaClient(url);
  await seedDefaults(db); // групи мʼязів і загальні вправи
  return { repo: createPrismaRepo(db), close: () => db.$disconnect() };
}

const { repo, close } = await createRepo();
const forceHttps = env.FORCE_HTTPS === 'true';
const app = createApp({
  repo,
  jwtSecret,
  staticDir: env.STATIC_DIR || undefined,
  forceHttps,
  trustProxy: env.TRUST_PROXY ? Number(env.TRUST_PROXY) : forceHttps ? 1 : 0,
  logRequests: env.LOG_REQUESTS ? env.LOG_REQUESTS === 'true' : env.NODE_ENV === 'production',
});

const port = Number(env.PORT ?? 3000);
const server = app.listen(port, () => {
  console.log(`Сервер запущено на порту ${port}${env.STATIC_DIR ? ' (API і клієнт)' : ' (лише API)'}${forceHttps ? ', HTTP → HTTPS' : ''}`);
});

// Коректна зупинка: платформа (Render, Docker) надсилає SIGTERM під час оновлення чи перезапуску.
// Нові з'єднання більше не приймаються, поточні запити завершуються, з'єднання з базою закривається.
let stopping = false;
function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`Отримано ${signal}, зупинка…`);
  setTimeout(() => process.exit(1), 10_000).unref(); // запобіжник, якщо якийсь запит «завис»
  server.close(() => { close().finally(() => process.exit(0)); });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
