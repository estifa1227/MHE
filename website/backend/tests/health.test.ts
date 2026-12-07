import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

// Provide valid test env vars before importing app
beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    'postgresql://test_user:test_pass@localhost:5432/test_db?schema=public';
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_characters_long';
  process.env.JWT_REFRESH_SECRET =
    'test_refresh_secret_minimum_32_characters_long';
  process.env.BOT_INTERNAL_API_KEY =
    'test_bot_internal_api_key_min_32_characters';
  process.env.BOT_HMAC_SECRET = 'test_bot_hmac_secret_minimum_32_characters';
});

describe('Backend Core App', () => {
  it('returns 200 OK with helmet headers on GET /health and GET /api/health', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    for (const path of ['/health', '/api/health']) {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.service).toBe('saint-stephen-mahbere-backend');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    }
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const res = await request(app).get('/api/non-existent');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
