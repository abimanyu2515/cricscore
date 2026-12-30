import { defineConfig } from 'drizzle-kit'

/**
 * Better Auth schema migrations (spec 0002). Migrations are generated here
 * and applied by hand to Supabase through the session pooler; they are
 * never auto applied at boot. Runtime connections use DATABASE_URL from the
 * transaction pooler (see lib/db.ts).
 */
export default defineConfig({
  schema: './lib/auth-schema.ts',
  out: './db/drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
})
