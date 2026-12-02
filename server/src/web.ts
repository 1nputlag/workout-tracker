// Проміжні обробники для розгорнутого середовища (етап 12, NFR-02):
// заголовки безпеки, перенаправлення на HTTPS, роздача зібраного клієнта та журнал запитів.
import express, { type RequestHandler, type Router } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Політика безпеки вмісту: скрипти, стилі, шрифти й запити до API — лише з власного домену.
// 'unsafe-inline' для стилів потрібен бібліотеці графіків (Recharts задає атрибути style в SVG).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function securityHeaders(): RequestHandler {
  return (req, res, next) => {
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // HSTS має сенс лише у відповіді, отриманій через HTTPS: браузер запам'ятовує, що сайт доступний тільки так
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
  };
}

/**
 * Перенаправляє запити по HTTP на ту саму адресу з HTTPS (308 зберігає метод і тіло запиту).
 * За балансувальником (Render, Caddy) протокол визначається із заголовка X-Forwarded-Proto,
 * тому в застосунку має бути ввімкнено `trust proxy`. Перевірку здоров'я платформа робить по HTTP — її не чіпаємо.
 */
export function httpsRedirect(): RequestHandler {
  return (req, res, next) => {
    if (req.secure || req.path === '/api/health') return next();
    res.redirect(308, `https://${req.hostname}${req.originalUrl}`);
  };
}

/**
 * Роздача зібраного клієнта (client/dist) тим самим сервером, що й API: один сервіс, один домен,
 * без CORS. Файли з хешем в імені (/assets/*) кешуються браузером на рік, index.html — перевіряється щоразу,
 * щоб після оновлення користувач одразу отримав нову версію.
 */
export function clientApp(staticDir: string): Router {
  const root = path.resolve(staticDir);
  const index = path.join(root, 'index.html');
  if (!existsSync(index)) throw new Error(`У каталозі ${root} немає index.html — зберіть клієнт (npm run build у client/)`);
  const router = express.Router();
  router.use('/assets', express.static(path.join(root, 'assets'), { immutable: true, maxAge: '1y' }));
  router.use(express.static(root, { index: false, maxAge: '1d' }));
  // Односторінковий застосунок: будь-яка адреса без розширення файлу (/history, /workouts/…) віддає index.html,
  // а маршрутизацію виконує React Router. Відсутній файл (/logo.png) — це 404, а не сторінка застосунку.
  router.get('*', (req, res, next) => {
    if (path.extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  return router;
}

/** Короткий журнал запитів до API у стандартний вивід (його показує панель хостингу або `docker compose logs`). */
export function requestLog(): RequestHandler {
  return (req, res, next) => {
    if (!req.path.startsWith('/api/') || req.path === '/api/health') return next();
    const t0 = performance.now();
    res.on('finish', () => {
      console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${(performance.now() - t0).toFixed(0)} мс`);
    });
    next();
  };
}
