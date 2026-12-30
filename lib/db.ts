import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './auth-schema'

/**
 * Server only Postgres connection for Better Auth (Drizzle adapter).
 * `DATABASE_URL` is the Supabase transaction pooler string; prepared
 * statements stay off for pooler compatibility.
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
})

export const db = drizzle(pool, { schema })
export { pool }
