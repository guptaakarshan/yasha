import 'dotenv/config';

export function databaseConfig(env = process.env) {
  const mode = env.NODE_ENV || 'development';
  if (!['development', 'test', 'production'].includes(mode)) throw new Error('Invalid NODE_ENV');
  if (mode === 'test') {
    const uri = env.TEST_MONGODB_URI;
    const dbName = env.TEST_MONGODB_DB_NAME;
    if (!uri || !/^yasha_test_[a-f0-9]{32}$/.test(dbName || '') || env.YASHA_TEST_RUNNER !== dbName) {
      throw new Error('Tests require the isolated test runner');
    }
    const parsed = new URL(uri);
    if (parsed.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || parsed.username || parsed.password || parsed.search || !['', '/'].includes(parsed.pathname)) {
      throw new Error('Test MongoDB must be a local server URI without database, credentials or query parameters');
    }
    return { uri, dbName };
  }
  const uri = env.MONGODB_URI || (mode === 'development' ? 'mongodb://127.0.0.1:27017' : '');
  const dbName = env.MONGODB_DB_NAME || (mode === 'development' ? 'yasha_development' : '');
  if (!/^mongodb(\+srv)?:\/\//.test(uri) || !dbName || /^yasha_test_/.test(dbName)) throw new Error('Configure MONGODB_URI and MONGODB_DB_NAME for this environment');
  return { uri, dbName };
}

export function validateEnvironment(env = process.env) {
  databaseConfig(env);
  const port = Number(env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535');
  if (!env.ACCESS_TOKEN_SECRET || env.ACCESS_TOKEN_SECRET.length < 64 || /your_|replace_/i.test(env.ACCESS_TOKEN_SECRET)) throw new Error('ACCESS_TOKEN_SECRET must contain at least 64 random characters');
  if (!/^[1-9]\d*[smhd]$/.test(env.ACCESS_TOKEN_EXPIRES_IN || '15m')) throw new Error('Invalid ACCESS_TOKEN_EXPIRES_IN');
  if (!['true', 'false'].includes(env.COOKIE_SECURE || 'false')) throw new Error('Invalid COOKIE_SECURE');
  const sameSite = env.COOKIE_SAME_SITE || 'lax';
  if (!['lax', 'strict', 'none'].includes(sameSite)) throw new Error('Invalid COOKIE_SAME_SITE');
  if (sameSite === 'none' && env.NODE_ENV !== 'production' && env.COOKIE_SECURE !== 'true') throw new Error('SameSite none requires secure cookies');
  if (!/^[A-Za-z0-9_-]+$/.test(env.COOKIE_NAME || 'yasha_refresh_token')) throw new Error('Invalid COOKIE_NAME');
  if (env.CLIENT_URL) {
    const url = new URL(env.CLIENT_URL);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('CLIENT_URL must be an HTTP URL without credentials, query or fragment');
  }
  if (env.NODE_ENV === 'production' && (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || /your_|replace_/.test(env.RESEND_API_KEY))) throw new Error('Production requires configured email delivery');
  for (const origin of (env.CLIENT_ORIGIN || 'http://localhost:5173,http://localhost:5174').split(',')) {
    const url = new URL(origin.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin.trim()) throw new Error('CLIENT_ORIGIN must contain exact HTTP origins');
    if (env.NODE_ENV === 'production' && url.protocol !== 'https:') throw new Error('Production origins require HTTPS');
  }
  if (env.NODE_ENV === 'production' && (!env.CLIENT_ORIGIN || !env.CLIENT_URL || new URL(env.CLIENT_URL).protocol !== 'https:')) throw new Error('Production requires HTTPS CLIENT_URL and CLIENT_ORIGIN');
}
