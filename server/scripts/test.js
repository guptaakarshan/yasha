import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { databaseConfig } from '../src/config/env.js';
const dbName = `yasha_test_${randomUUID().replaceAll('-', '')}`;
const env = { ...process.env, NODE_ENV: 'test', TEST_MONGODB_URI: process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', TEST_MONGODB_DB_NAME: dbName, YASHA_TEST_RUNNER: dbName, ACCESS_TOKEN_SECRET: randomUUID().repeat(3), CLIENT_ORIGIN: 'http://localhost:5173,http://localhost:5174', CLIENT_URL: 'http://localhost:5173', COOKIE_SECURE: 'false', COOKIE_SAME_SITE: 'lax', COOKIE_NAME: 'yasha_refresh_token', RESEND_API_KEY: '', GOOGLE_CLIENT_ID: '', MONGODB_URI: '', MONGODB_DB_NAME: '' };
databaseConfig(env);
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...process.argv.slice(2)], { env, stdio: 'inherit' });
process.exit(result.status ?? 1);
