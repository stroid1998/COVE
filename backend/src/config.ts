import { z } from 'zod';
import dotenv from 'dotenv';

// Always load environment variables before parsing
dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  CORS_ORIGINS: z.string().optional(),
  ENABLE_FOUNDER_VAULT: z.enum(['true', 'false']).default('false'),
  FOUNDER_SECRET_KEY: z.string().min(16, 'FOUNDER_SECRET_KEY must be at least 16 characters').optional(),
  FOUNDER_JWT_SECRET: z.string().min(32, 'FOUNDER_JWT_SECRET must be at least 32 characters').optional(),
  FOUNDER_TOTP_SECRET: z.string().min(16, 'FOUNDER_TOTP_SECRET must be at least 16 characters').optional(),
  GEMINI_API_KEY: z.string().optional(),
  ENABLE_CLOUD_AI: z.enum(['true', 'false']).default('false'),
  REQUIRE_EMAIL_VERIFICATION: z.enum(['true', 'false']).default('false'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional()
}).superRefine((e, ctx) => {
  if (e.ENABLE_FOUNDER_VAULT === 'true') {
    if (!e.FOUNDER_SECRET_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FOUNDER_SECRET_KEY'],
        message: 'FOUNDER_SECRET_KEY is strictly required when ENABLE_FOUNDER_VAULT is true'
      });
    }
    if (!e.FOUNDER_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FOUNDER_JWT_SECRET'],
        message: 'FOUNDER_JWT_SECRET is strictly required when ENABLE_FOUNDER_VAULT is true'
      });
    }
  }
  if (e.FOUNDER_JWT_SECRET && e.FOUNDER_JWT_SECRET === e.JWT_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FOUNDER_JWT_SECRET'],
      message: 'FOUNDER_JWT_SECRET must be distinct and differ from JWT_SECRET'
    });
  }
  if (e.NODE_ENV === 'production' && !process.env.APP_PUBLIC_URL) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['APP_PUBLIC_URL'],
      message: 'APP_PUBLIC_URL must be set in production environment'
    });
  }
  if (e.NODE_ENV === 'production' && e.REQUIRE_EMAIL_VERIFICATION !== 'true') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['REQUIRE_EMAIL_VERIFICATION'],
      message: 'REQUIRE_EMAIL_VERIFICATION must be set to true in production environment'
    });
  }
});

// Crashes at boot if any critical variable is missing or insecure, with zero fallbacks
export const env = schema.parse(process.env);
