import 'dotenv/config';
import { z } from 'zod';

const bool = (fallback: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(fallback)
    .transform((v) => v === 'true');

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /**
   * Proxy hops in front of the API, used to find the real client IP for rate
   * limiting: 1 = Render only; 2 = Vercel rewrite + Render.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** Comma-separated list of allowed browser origins. */
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  /* Sports data providers */
  ENABLE_ESPN: bool('true'),
  ENABLE_EUROLEAGUE: bool('true'),
  ENABLE_SPORTSCORE: bool('true'),
  THESPORTSDB_API_KEY: z.string().trim().default('123'),
  BALLDONTLIE_API_KEY: optionalString,
  SPORTSCORE_API_KEY: optionalString,

  /* Supabase (needed from Phase 6) */
  SUPABASE_URL: optionalString.pipe(z.string().url().optional()),
  SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,

  /** Identifies CourtSide to providers. Keep generic — no personal data. */
  HTTP_USER_AGENT: z.string().default('CourtSide/0.1'),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();

export const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
