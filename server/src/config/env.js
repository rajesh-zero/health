import 'dotenv/config';

const KNOWN_DEV_SECRETS = new Set([
  'dev-secret-change-me',
  'replace-with-a-random-string-at-least-32-characters-long',
  'secret',
  'changeme',
  'jwt-secret'
]);

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).trim().toLowerCase() === 'true';
}

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const jwtSecret = String(env.JWT_SECRET || '').trim();

  if (isProduction) {
    if (!jwtSecret || jwtSecret.length < 32 || KNOWN_DEV_SECRETS.has(jwtSecret.toLowerCase())) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a strong random string of at least 32 characters in production.'
      );
    }
  }

  const effectiveJwtSecret = jwtSecret || 'healthy-local-dev-only-secret-do-not-use-in-prod';

  return {
    nodeEnv,
    isProduction,
    port: Number(env.PORT) || 8080,
    clientOrigin: env.CLIENT_ORIGIN ? String(env.CLIENT_ORIGIN).trim() : '',
    cookieSecure: parseBoolean(env.COOKIE_SECURE, isProduction),
    allowRegistration: parseBoolean(env.ALLOW_REGISTRATION, true),
    jwtSecret: effectiveJwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN || '30d',
    db: {
      host: env.DB_HOST || '127.0.0.1',
      port: Number(env.DB_PORT) || 3306,
      user: env.DB_USER || 'healthy_user',
      password: env.DB_PASSWORD || '',
      database: env.DB_NAME || 'healthy',
      allowPublicKeyRetrieval: parseBoolean(env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL, false)
    },
    autoInitSchema: parseBoolean(env.AUTO_INIT_SCHEMA, true)
  };
}
