import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { databaseConfig, validateEnvironment } from '../src/config/env.js';
test('test configuration cannot fall back to application databases', () => {
  for (const env of [ { NODE_ENV: 'test', MONGODB_URI: 'mongodb://production/db' }, { NODE_ENV: 'test', TEST_MONGODB_URI: 'mongodb://remote', TEST_MONGODB_DB_NAME: 'production' } ]) assert.throws(() => databaseConfig(env));
  const name = `yasha_test_${'a'.repeat(32)}`;
  assert.throws(() => databaseConfig({ NODE_ENV: 'test', TEST_MONGODB_URI: 'mongodb://remote', TEST_MONGODB_DB_NAME: name, YASHA_TEST_RUNNER: name }));
});
test('startup rejects invalid secrets and production configuration', () => {
  assert.throws(() => validateEnvironment({ NODE_ENV: 'development' }));
  assert.throws(() => validateEnvironment({ NODE_ENV: 'production', ACCESS_TOKEN_SECRET: 'a'.repeat(96) }));
  validateEnvironment({ NODE_ENV: 'development', ACCESS_TOKEN_SECRET: 'a'.repeat(96) });
});
test('health is live, readiness reflects disconnected database', async () => {
  assert.equal((await request(app).get('/api/health')).body.success, true);
  assert.equal((await request(app).get('/api/ready')).status, 503);
});
test('invalid JSON and unknown routes have safe consistent errors', async () => {
  const result = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{');
  assert.equal(result.status, 400); assert.equal(result.body.error, 'InvalidJSON');
  assert.equal((await request(app).get('/api/missing')).status, 404);
});
test('CORS rejects unlisted origins and allows configured development origin', async () => {
  assert.equal((await request(app).get('/api/health').set('Origin', 'https://untrusted.example')).status, 403);
  assert.equal((await request(app).get('/api/health').set('Origin', 'http://localhost:5173')).status, 200);
});

test('invalid auth inputs have a consistent validation envelope', async () => {
  for (const path of ['/api/auth/register', '/api/auth/google', '/api/auth/send-verification-email']) {
    const response = await request(app).post(path).send({ email: 123 });
    assert.equal(response.status, 400); assert.equal(response.body.success, false); assert.ok(response.body.message);
  }
});
test('browser requests without Origin cannot mutate across sites', async () => {
  const response = await request(app).post('/api/auth/logout').set('Sec-Fetch-Site', 'cross-site');
  assert.equal(response.status, 403);
});
test('environment rejects invalid URLs, cookie names and zero expiry', () => {
  for (const extra of [{ CLIENT_URL: 'javascript:alert(1)' }, { COOKIE_NAME: 'bad;cookie' }, { ACCESS_TOKEN_EXPIRES_IN: '0s' }]) {
    assert.throws(() => validateEnvironment({ NODE_ENV: 'development', ACCESS_TOKEN_SECRET: 'a'.repeat(96), ...extra }));
  }
});

test('production email configuration never falls back to token previews', async () => {
  const { sendPasswordResetEmail } = await import('../src/services/emailService.js');
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try { await assert.rejects(sendPasswordResetEmail({ to: 'qa@example.com', name: 'QA', token: 'secret-token' }), /not configured/); }
  finally { process.env.NODE_ENV = previous; }
});
