#!/usr/bin/env node
// Перевірка розгорнутого застосунку після кожного розгортання (етап 12, NFR-02).
// Нічого не змінює в базі: лише читає сторінки й перевіряє заголовки.
//
//   node scripts/smoke.mjs --base https://workout-tracker-parandii.onrender.com
//   node scripts/smoke.mjs --base http://localhost:8080      # локальна збірка (без перевірок HTTPS)
//
// Код виходу 0 — усі перевірки пройдено, 1 — є провалені.
import { appendFileSync } from 'node:fs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const BASE = (args.base ?? process.env.BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const HTTPS = BASE.startsWith('https://');
// Безкоштовний сервіс Render «засинає» без відвідувачів, перший запит може тривати до хвилини
const TIMEOUT_MS = Number(args.timeout ?? 90_000);

const results = [];
async function check(name, fn) {
  try {
    const note = await fn();
    results.push({ name, ok: true, note: note ?? '' });
  } catch (e) {
    results.push({ name, ok: false, note: e.message });
  }
}
const get = (url, init = {}) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
function expect(cond, msg) { if (!cond) throw new Error(msg); }

let indexHtml = '';

await check('Сервер відповідає (/api/health)', async () => {
  const t0 = performance.now();
  const res = await get(`${BASE}/api/health`);
  const body = await res.json();
  expect(res.status === 200 && body.status === 'ok', `статус ${res.status}, ${JSON.stringify(body)}`);
  return `${(performance.now() - t0).toFixed(0)} мс`;
});

await check('Головна сторінка — застосунок React', async () => {
  const res = await get(`${BASE}/`);
  indexHtml = await res.text();
  expect(res.status === 200, `статус ${res.status}`);
  expect(indexHtml.includes('<div id="root">'), 'у відповіді немає <div id="root">');
  return res.headers.get('cache-control') ?? '';
});

await check('Пряме посилання на сторінку (/history) відкривається', async () => {
  const res = await get(`${BASE}/history`);
  expect(res.status === 200 && (await res.text()).includes('<div id="root">'), `статус ${res.status}`);
});

await check('Скрипти клієнта завантажуються й кешуються', async () => {
  const src = indexHtml.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  expect(src, 'в index.html немає посилання на /assets/*.js');
  const res = await get(BASE + src);
  expect(res.status === 200, `${src}: статус ${res.status}`);
  const cc = res.headers.get('cache-control') ?? '';
  expect(cc.includes('immutable'), `${src}: Cache-Control «${cc}»`);
  return src;
});

await check('API захищене: без токена — 401', async () => {
  const res = await get(`${BASE}/api/workouts`);
  expect(res.status === 401, `статус ${res.status}`);
});

await check('Заголовки безпеки (CSP, nosniff, заборона фреймів)', async () => {
  const h = (await get(`${BASE}/`)).headers;
  const missing = ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy'].filter((k) => !h.get(k));
  expect(missing.length === 0, `немає: ${missing.join(', ')}`);
});

if (HTTPS) {
  await check('HTTPS: браузеру наказано завжди використовувати HTTPS (HSTS)', async () => {
    const hsts = (await get(`${BASE}/`)).headers.get('strict-transport-security');
    expect(hsts, 'немає заголовка Strict-Transport-Security');
    return hsts;
  });

  await check('HTTP перенаправляється на HTTPS', async () => {
    const http = BASE.replace(/^https:/, 'http:');
    const res = await get(`${http}/history`, { redirect: 'manual' });
    const loc = res.headers.get('location') ?? '';
    expect([301, 302, 307, 308].includes(res.status), `статус ${res.status}`);
    expect(loc.startsWith('https://'), `Location: ${loc}`);
    return `${res.status} → ${loc}`;
  });
}

const table = [
  '| Перевірка | Результат | Примітка |',
  '|---|:---:|---|',
  ...results.map((r) => `| ${r.name} | ${r.ok ? '✅' : '❌'} | ${r.note.replace(/\|/g, '\\|')} |`),
].join('\n');
console.log(`Адреса: ${BASE}\n\n${table}`);
if (!HTTPS) console.log('\nАдреса без HTTPS: перевірки HSTS і перенаправлення пропущено.');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Перевірка розгортання: ${BASE}\n\n${table}\n`);

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\nПровалено перевірок: ${failed}` : '\nУсі перевірки пройдено.');
process.exit(failed ? 1 : 0);
