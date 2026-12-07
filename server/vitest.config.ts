import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Fake Supabase config: tests never reach a real project (dotenv won't override these).
    env: { NODE_ENV: 'test', ENABLE_ESPN: 'true', ENABLE_EUROLEAGUE: 'true', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'test-anon-key' },
  },
});
