import {
  bigint,
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

/**
 * Better Auth tables (`user`, `session`, `account`, `verification`) plus the
 * app owned `access_requests` waitlist table, per spec 0002 data model.
 * Field names match what Better Auth expects; see `lib/auth.ts`.
 */

const id = () => text('id').primaryKey()

const timestamps = {
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

export const user = pgTable('user', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  // Set only from SQL; sign up input cannot carry it (`input: false` in lib/auth.ts).
  role: text('role').notNull().default('member'),
  ...timestamps,
})

export const session = pgTable('session', {
  id: id(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  ...timestamps,
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable(
  'account',
  {
    id: id(),
    accountId: text('accountId').notNull(),
    providerId: text('providerId').notNull(),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('accessToken'),
    refreshToken: text('refreshToken'),
    idToken: text('idToken'),
    accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
    refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
    scope: text('scope'),
    password: text('password'),
    ...timestamps,
  },
  (table) => [uniqueIndex('account_provider_account_unique').on(table.providerId, table.accountId)],
)

export const verification = pgTable('verification', {
  id: id(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  ...timestamps,
})

/**
 * Database backed rate limiting storage (spec 0002 decision). Better Auth
 * expects this table whenever `rateLimit.storage` is `database`; without it
 * startup fails with a schema mismatch error.
 */
export const rateLimit = pgTable('rateLimit', {
  id: id(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('lastRequest', { mode: 'number' }).notNull(),
})

export const accessRequests = pgTable(
  'access_requests',
  {
    id: text('id')
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    email: text('email').notNull().unique(),
    status: text('status').notNull().default('pending'),
    // Role granted on sign up, chosen by the approving admin.
    role: text('role').notNull().default('member'),
    decidedBy: text('decided_by').references(() => user.id),
    decidedAt: timestamp('decided_at'),
    userId: text('user_id')
      .unique()
      .references(() => user.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      'access_requests_status_check',
      sql`${table.status} IN ('pending', 'approved', 'rejected', 'used')`,
    ),
    check('access_requests_role_check', sql`${table.role} IN ('member', 'admin')`),
  ],
)
