CREATE TABLE "rateLimit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"lastRequest" bigint NOT NULL,
	CONSTRAINT "rateLimit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
-- Applied 2026-12-30 via Supabase MCP as migration `add_rate_limit_table`.
-- Required by Better Auth database backed rate limiting; missing it caused a
-- startup schema mismatch error. RLS enabled for the same reason as 0000.
ALTER TABLE "rateLimit" ENABLE ROW LEVEL SECURITY;
