import { z } from 'zod';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

function isBareOrigin(value) {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}

const originList = z
  .string()
  .min(1)
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(
        z.url({ protocol: /^https?$/ }).refine(isBareOrigin, {
          message: 'Origins must not have a path or trailing slash',
        }),
      )
      .min(1),
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    CORS_ORIGINS: originList,
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
    DB_MAX_RETRIES: z.coerce.number().int().min(0).max(50).default(5),
    DB_RETRY_BASE_MS: z.coerce.number().int().min(10).max(60_000).default(1000),
    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    COOKIE_SECURE: booleanString.default(true),
    COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    APP_URL: z.url({ protocol: /^https?$/ }).refine(isBareOrigin, {
      message: 'APP_URL must be an origin without a path or trailing slash',
    }),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
    REQUIRE_EMAIL_VERIFICATION: booleanString.default(true),
    MAIL_TRANSPORT: z.enum(['smtp', 'console']).default('smtp'),
    MAIL_FROM: z.string().min(3),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanString.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.BCRYPT_COST < 12 && env.NODE_ENV !== 'test') {
      ctx.addIssue({
        code: 'custom',
        path: ['BCRYPT_COST'],
        message: 'BCRYPT_COST must be at least 12 outside tests',
      });
    }
    if (env.MAIL_TRANSPORT === 'console' && env.NODE_ENV === 'production') {
      ctx.addIssue({
        code: 'custom',
        path: ['MAIL_TRANSPORT'],
        message: 'MAIL_TRANSPORT=console is not allowed in production',
      });
    }
    if (env.MAIL_TRANSPORT === 'smtp' && !env.SMTP_HOST) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST is required when MAIL_TRANSPORT=smtp',
      });
    }
    if (env.COOKIE_SAMESITE === 'none' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SAMESITE'],
        message: 'SameSite=None cookies require COOKIE_SECURE=true',
      });
    }
    if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
  });

/** Validates environment variables and returns a frozen config object. */
export function loadConfig(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  const env = result.data;
  return Object.freeze({
    env: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    port: env.PORT,
    mongoUri: env.MONGODB_URI,
    corsOrigins: Object.freeze(env.CORS_ORIGINS),
    trustProxy: env.TRUST_PROXY,
    logLevel: env.LOG_LEVEL,
    db: Object.freeze({ maxRetries: env.DB_MAX_RETRIES, retryBaseMs: env.DB_RETRY_BASE_MS }),
    rateLimit: Object.freeze({ windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX }),
    cookies: Object.freeze({ secure: env.COOKIE_SECURE, sameSite: env.COOKIE_SAMESITE }),
    appUrl: env.APP_URL,
    auth: Object.freeze({
      jwtSecret: env.JWT_ACCESS_SECRET,
      bcryptCost: env.BCRYPT_COST,
      requireEmailVerification: env.REQUIRE_EMAIL_VERIFICATION,
    }),
    mail: Object.freeze({
      transport: env.MAIL_TRANSPORT,
      from: env.MAIL_FROM,
      smtp: Object.freeze({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      }),
    }),
  });
}
