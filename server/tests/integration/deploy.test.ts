import request from 'supertest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { createMemoryRepo } from '../../src/repo/memory';
import { SECRET } from './helpers';

// Імітація зібраного клієнта (client/dist)
function fakeClientBuild() {
  const dir = mkdtempSync(path.join(tmpdir(), 'wt-client-'));
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1)');
  writeFileSync(path.join(dir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  return dir;
}
const prodApp = (opts: Partial<Parameters<typeof createApp>[0]> = {}) =>
  createApp({ repo: createMemoryRepo(), jwtSecret: SECRET, bcryptCost: 4, staticDir: fakeClientBuild(), forceHttps: true, ...opts });
// Так запит бачить застосунок за балансувальником, що прийняв його по HTTPS
const viaHttps = { 'X-Forwarded-Proto': 'https' };

describe('Розгортання: клієнт і API з одного сервера (етап 12)', () => {
  it('TC-API-53: головна сторінка й адреси застосунку віддають index.html без кешування', async () => {
    const app = prodApp();
    for (const url of ['/', '/history', '/workouts/123e4567-e89b-12d3-a456-426614174000', '/programs/new']) {
      const res = await request(app).get(url).set(viaHttps);
      expect(res.status, url).toBe(200);
      expect(res.type).toBe('text/html');
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('TC-API-54: файли з хешем кешуються на рік, відсутній файл — 404, невідома адреса API — JSON 404', async () => {
    const app = prodApp();
    const js = await request(app).get('/assets/index-abc123.js').set(viaHttps);
    expect(js.status).toBe(200);
    expect(js.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect((await request(app).get('/favicon.svg').set(viaHttps)).status).toBe(200);
    expect((await request(app).get('/assets/missing.js').set(viaHttps)).status).toBe(404);
    expect((await request(app).get('/logo.png').set(viaHttps)).status).toBe(404);
    const api = await request(app).get('/api/unknown').set(viaHttps);
    expect(api.status).toBe(404);
    expect(api.body).toEqual({ error: 'not_found' });
  });

  it('TC-API-55: без зібраного клієнта сервер не запускається з незрозумілою помилкою, а пояснює причину', () => {
    expect(() => createApp({ repo: createMemoryRepo(), jwtSecret: SECRET, staticDir: tmpdir() })).toThrow(/index\.html/);
  });
});

describe('HTTPS і заголовки безпеки (NFR-02)', () => {
  it('TC-API-56: запит по HTTP перенаправляється на HTTPS зі збереженням адреси й методу (308)', async () => {
    const app = prodApp();
    const page = await request(app).get('/history?page=2').set('Host', 'wt.example.com').set('X-Forwarded-Proto', 'http');
    expect(page.status).toBe(308);
    expect(page.headers.location).toBe('https://wt.example.com/history?page=2');
    const post = await request(app).post('/api/auth/login').set('Host', 'wt.example.com').send({});
    expect(post.status).toBe(308);
    expect(post.headers.location).toBe('https://wt.example.com/api/auth/login');
  });

  it('TC-API-57: перевірка здоровʼя платформою працює по HTTP без перенаправлення', async () => {
    const res = await request(prodApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('TC-API-58: відповіді по HTTPS містять HSTS і заголовки безпеки; API працює як звичайно', async () => {
    const app = prodApp();
    const res = await request(app).post('/api/auth/register').set(viaHttps).send({ email: 'deploy@example.com', password: 'correct-horse-1' });
    expect(res.status).toBe(201);
    expect(res.headers['strict-transport-security']).toBe('max-age=31536000');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('TC-API-59: без балансувальника (локальна розробка) немає ні перенаправлення, ні HSTS, а X-Forwarded-Proto ігнорується', async () => {
    const app = createApp({ repo: createMemoryRepo(), jwtSecret: SECRET });
    const res = await request(app).get('/api/health').set('X-Forwarded-Proto', 'https');
    expect(res.status).toBe(200);
    expect(res.headers['strict-transport-security']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect((await request(app).get('/history')).status).toBe(404); // клієнт роздає Vite або nginx
  });

  it('TC-API-60: журнал запитів містить метод, шлях без параметрів, статус і час; перевірка здоровʼя не журналюється', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const app = prodApp({ logRequests: true });
      await request(app).get('/api/health');
      await request(app).get('/api/workouts?page=1').set(viaHttps);
      await request(app).get('/history').set(viaHttps);
      const lines = log.mock.calls.map((c) => String(c[0]));
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^GET \/api\/workouts 401 \d+ мс$/);
    } finally {
      log.mockRestore();
    }
  });
});
